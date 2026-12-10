import net from 'node:net';

const queues = new Map();

// Requests to one Pro process run one at a time. A client may cancel a call while it waits
// behind a slow one (geoprocessing can take 120 s); such a call must never reach Pro later.
// Cancellation only applies before the request is written: once Pro has it, the change may
// already be running, so the call waits for Pro's answer instead of reporting a false undo.
export function bridge(processId, request, { signal } = {}) {
  const previous = queues.get(processId) ?? Promise.resolve();
  const current = previous.catch(() => {}).then(() => connectWithRetry(processId, request, signal));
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

async function connectWithRetry(processId, request, signal) {
  // The add-in recreates its single pipe listener after each response.
  // Retry only failures before connection; never replay a sent mutation.
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw cancelledBeforeSend();
    try { return await bridgeOnce(processId, request, signal); }
    catch (error) {
      if (attempt >= 20 || !['ENOENT', 'EBUSY'].includes(error.code)) throw error;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
}

function bridgeOnce(processId, request, signal) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(`\\\\.\\pipe\\CodexArcGISPro-${processId}`);
    let buffer = '';
    const timeout = request.action === 'run_geoprocessing' ? 120000 : ['export_map', 'export_layout', 'save_edits', 'save_project'].includes(request.action) ? 60000 : 15000;
    const timer = setTimeout(() => socket.destroy(new Error('Pro connector timed out; check whether Pro is busy. A timed-out change may still complete; read current state before retrying.')), timeout);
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
      if (buffer.length > 8 * 1024 * 1024) return socket.destroy(new Error('Response too large'));
      const end = buffer.indexOf('\n');
      if (end >= 0) {
        try {
          const value = JSON.parse(buffer.slice(0, end));
          if (value.error) reject(new Error(value.error)); else resolve(value);
        } catch (error) { reject(error); }
        socket.destroy();
      }
    });
    socket.once('error', error => {
      const failure = new Error(`Cannot connect to Pro ${processId}: ${error.message}. Check that ArcGIS Pro is open and the add-in is loaded.`);
      if (!connected) failure.code = error.code;
      reject(failure);
    });
    socket.once('close', () => { clearTimeout(timer); reject(new Error('Pro connection closed before a complete response')); });
  });
}
