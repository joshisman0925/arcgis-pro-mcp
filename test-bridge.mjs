import assert from 'node:assert/strict';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { bridge } from './bridge.mjs';

// Cancellation safety: a call cancelled while it waits for Pro must never be sent to Pro,
// and a call already sent is not reported as undone or as a failed connection. Uses a fake pipe; no ArcGIS Pro needed.
const pid = process.pid;
let received = [];
let connections = 0;
let dropPing = false;
const holdMs = { slow: 400 };
const pipe = net.createServer(socket => {
  connections++;
  socket.setEncoding('utf8');
  let input = '';
  socket.on('error', () => {});
  socket.on('data', chunk => {
    input += chunk;
    if (!input.includes('\n')) return;
    const request = JSON.parse(input);
    received.push(request.action);
    if (request.layerUri === 'hang') return; // never answers; the client's timeout closes the socket
    if (request.layerUri === 'drop' || (dropPing && request.action === 'ping')) return socket.end();
    if (request.layerUri === 'partial') return socket.end('{"action":"rename');
    if (request.layerUri === 'garbage') return socket.end('not json\n');
    if (request.layerUri === 'refused') return socket.end(JSON.stringify({ error: 'Layer not found' }) + '\n');
    const delay = request.action === 'set_visibility' ? holdMs.slow : 0;
    setTimeout(() => socket.end(JSON.stringify({ action: request.action, visible: request.visible ?? null }) + '\n'), delay);
  });
});
await new Promise((resolve, reject) => {
  pipe.once('error', reject);
  pipe.listen(`\\\\.\\pipe\\CodexArcGISPro-${pid}`, resolve);
});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const arrived = async action => { for (let i = 0; i < 200 && !received.includes(action); i++) await wait(25); assert.ok(received.includes(action), `${action} did not reach the pipe`); };
const reset = () => { received = []; connections = 0; };

try {
  // 1. Already cancelled: no connection is opened at all.
  reset();
  const pre = new AbortController();
  pre.abort();
  await assert.rejects(bridge(pid, { action: 'rename_layer', name: 'x' }, { signal: pre.signal }), { code: 'ECANCELLED', message: /nothing was changed/ });
  assert.equal(connections, 0);

  // 2. Cancelled while queued behind a slow call: the slow call finishes, the queued one is never sent,
  //    and the queue keeps working for later calls.
  reset();
  const queued = new AbortController();
  const slow = bridge(pid, { action: 'set_visibility', visible: true });
  const cancelled = bridge(pid, { action: 'rename_layer', name: 'should-not-arrive' }, { signal: queued.signal });
  await wait(50);
  queued.abort();
  assert.deepEqual(await slow, { action: 'set_visibility', visible: true });
  await assert.rejects(cancelled, { code: 'ECANCELLED' });
  assert.deepEqual(await bridge(pid, { action: 'get_map' }), { action: 'get_map', visible: null });
  assert.deepEqual(received, ['set_visibility', 'get_map']);

  // 3. Cancelled after Pro received it: the change may already run, so the caller still gets Pro's answer.
  reset();
  const late = new AbortController();
  const sent = bridge(pid, { action: 'set_visibility', visible: false }, { signal: late.signal });
  await arrived('set_visibility');
  late.abort();
  assert.deepEqual(await sent, { action: 'set_visibility', visible: false });

  // 4. Sent but no usable answer: the change may have been applied, so the error must say so,
  //    must not claim a connection failure, and the request must not be replayed.
  for (const [layerUri, reason] of [['drop', /closed before a complete response/], ['partial', /closed before a complete response/], ['garbage', /not valid JSON/]]) {
    reset();
    await assert.rejects(bridge(pid, { action: 'rename_layer', layerUri }), error => {
      assert.equal(error.code, 'EUNCONFIRMED');
      assert.match(error.message, reason);
      assert.match(error.message, /rename_layer request was already sent.*before retrying/);
      assert.doesNotMatch(error.message, /Cannot connect/);
      return true;
    });
    assert.deepEqual(received, ['rename_layer'], `${layerUri}: a sent request must not be replayed`);
  }
  reset();
  await assert.rejects(bridge(pid, { action: 'rename_layer', layerUri: 'hang' }, { timeoutMs: 1000 }), error => {
    assert.equal(error.code, 'EUNCONFIRMED');
    assert.match(error.message, /no answer within 1 seconds/);
    assert.doesNotMatch(error.message, /Cannot connect/);
    return true;
  });
  assert.deepEqual(received, ['rename_layer']);
  // The queue keeps working after an unconfirmed result.
  assert.deepEqual(await bridge(pid, { action: 'get_map' }), { action: 'get_map', visible: null });
  // Pro's own refusal passes through unchanged; a missing Pro is still a plain connection failure.
  await assert.rejects(bridge(pid, { action: 'rename_layer', layerUri: 'refused' }), { message: 'Layer not found' });
  await assert.rejects(bridge(4294967295, { action: 'ping' }), { code: 'ENOENT', message: /^Cannot connect to Pro/ });

  // 5. End to end over MCP: the client's cancellation reaches the server and the queued call is dropped.
  for (const mode of ['legacy', 'auto']) {
    reset();
    const transport = new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('./server.mjs', import.meta.url))], stderr: 'pipe' });
    let stderr = '';
    transport.stderr.on('data', chunk => stderr += chunk);
    const client = new Client({ name: 'cancel-before-send-test', version: '0.3.0' }, { versionNegotiation: { mode } });
    try {
      await client.connect(transport);
      const controller = new AbortController();
      const first = client.callTool({ name: 'set_visibility', arguments: { processId: pid, layerUri: 'test-layer', visible: true } });
      const second = client.callTool({ name: 'rename_layer', arguments: { processId: pid, layerUri: 'test-layer', name: 'should-not-arrive' } }, { signal: controller.signal });
      await wait(100);
      controller.abort();
      await assert.rejects(second);
      const firstResult = await first;
      assert.ok(!firstResult.isError, JSON.stringify(firstResult));
      const after = await client.callTool({ name: 'get_map', arguments: { processId: pid } });
      assert.ok(!after.isError, JSON.stringify(after));
      await wait(100);
      assert.deepEqual(received, ['set_visibility', 'get_map'], `${mode}: cancelled rename_layer must not reach Pro`);
      // An unanswered version check means the requested change was never sent; say exactly that.
      reset();
      dropPing = true;
      const unchecked = await client.callTool({ name: 'create_group', arguments: { processId: pid, name: 'should-not-arrive' } });
      dropPing = false;
      assert.ok(unchecked.isError);
      assert.match(unchecked.content[0].text, /create_group was not sent and nothing was changed/);
      assert.deepEqual(received, ['ping']);
      const lost = await client.callTool({ name: 'rename_layer', arguments: { processId: pid, layerUri: 'drop', name: 'x' } });
      assert.ok(lost.isError);
      assert.match(lost.content[0].text, /^No confirmed result from Pro/);
    } catch (error) {
      if (stderr) error.message += `\nServer stderr: ${stderr}`;
      throw error;
    } finally {
      await client.close();
    }
  }
  console.log('Bridge cancellation and unconfirmed-result tests passed');
} finally {
  await new Promise(resolve => pipe.close(resolve));
}
