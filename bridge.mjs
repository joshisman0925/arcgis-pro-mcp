import net from 'node:net';

const queues = new Map();

// Requests to one Pro process run one at a time. A client may cancel a call while it waits
// behind a slow one (geoprocessing can take 120 s); such a call must never reach Pro later.
// Cancellation only applies before the request is written: once Pro has it, the change may
// already be running, so the call waits for Pro's answer instead of reporting a false undo.
export function bridge(processId, request, { signal, timeoutMs } = {}) {
  const previous = queues.get(processId) ?? Promise.resolve();
  const current = previous.catch(() => {}).then(() => connectWithRetry(processId, request, signal, timeoutMs));
  queues.set(processId, current);
  const cleanup = () => { if (queues.get(processId) === current) queues.delete(processId); };
  current.then(cleanup, cleanup);
  return current;
}

export function cancelledBeforeSend() {
  const error = new Error('Request was cancelled before it was sent to Pro; nothing was changed.');
  error.code = 'ECANCELLED';
  return error;
}

// After the request is written, a lost answer says nothing about whether Pro applied it.
// Never describe that as a connection failure: the caller would retry and could repeat a change.
function unconfirmedResult(processId, action, reason) {
  const error = new Error(`No confirmed result from Pro ${processId}: ${reason}. The ${action} request was already sent, so any change it makes may be done or still running. Read the current state or check the output before retrying.`);
  error.code = 'EUNCONFIRMED';
  return error;
}

async function connectWithRetry(processId, request, signal, timeoutMs) {
  // The add-in recreates its single pipe listener after each response.
  // Retry only failures before connection; never replay a sent mutation.
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw cancelledBeforeSend();
    try { return await bridgeOnce(processId, request, signal, timeoutMs); }
    catch (error) {
      if (attempt >= 20 || !['ENOENT', 'EBUSY'].includes(error.code)) throw error;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
}

function bridgeOnce(processId, request, signal, timeoutMs) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(`\\\\.\\pipe\\CodexArcGISPro-${processId}`);
    let buffer = '';
    const timeout = timeoutMs ?? (request.action === 'run_geoprocessing' ? 120000 : ['export_map', 'export_layout', 'save_edits', 'save_project'].includes(request.action) ? 60000 : 15000);
    const timer = setTimeout(() => socket.destroy(new Error(`no answer within ${timeout / 1000} seconds; Pro may be busy`)), timeout);
    socket.setEncoding('utf8');
    let connected = false;
    socket.once('connect', () => {
      // Last check before Pro can see the request; the add-in discards an empty connection.
      if (signal?.aborted) { reject(cancelledBeforeSend()); return socket.destroy(); }
      connected = true;
      socket.write(JSON.stringify(request) + '\n');
    });
    socket.on('data', chunk => {
      buffer += chunk;
      if (buffer.length > 8 * 1024 * 1024) return socket.destroy(new Error('the response was too large'));
      const end = buffer.indexOf('\n');
      if (end >= 0) {
        let value;
        try { value = JSON.parse(buffer.slice(0, end)); } catch { /* handled below */ }
        if (!value || typeof value !== 'object') reject(unconfirmedResult(processId, request.action, 'the response was not valid JSON'));
        else if (value.error) reject(new Error(value.error));
        else resolve(value);
        socket.destroy();
      }
    });
    socket.once('error', error => {
      if (connected) return reject(unconfirmedResult(processId, request.action, error.message));
      const failure = new Error(`Cannot connect to Pro ${processId}: ${error.message}. Check that ArcGIS Pro is open and the add-in is loaded.`);
      failure.code = error.code;
      reject(failure);
    });
    socket.once('close', () => { clearTimeout(timer); reject(unconfirmedResult(processId, request.action, 'the connection closed before a complete response')); });
  });
}
