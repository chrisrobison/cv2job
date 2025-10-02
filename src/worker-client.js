const worker = new Worker(new URL('./worker/index.js', import.meta.url), { type: 'module' });

let seq = 0;
const pending = new Map();
const progressListeners = new Map();

worker.onmessage = (ev) => {
  const msg = ev.data;
  if (!msg || !msg.type) return;
  if (msg.type === 'PROGRESS') {
    const cb = progressListeners.get(msg.opId);
    if (cb) cb(msg.payload);
    return;
  }
  const p = pending.get(msg.opId);
  if (!p) return;
  if (msg.type === 'RESULT') {
    pending.delete(msg.opId);
    progressListeners.delete(msg.opId);
    p.resolve(msg.data);
  } else if (msg.type === 'ERROR') {
    pending.delete(msg.opId);
    progressListeners.delete(msg.opId);
    p.reject(new Error(msg.message || 'Worker error'));
  }
};

export function send(type, payload = {}, { onProgress: onProgCb } = {}) {
  const opId = `op_${Date.now()}_${++seq}`;
  if (onProgCb) progressListeners.set(opId, onProgCb);
  const promise = new Promise((resolve, reject) => {
    pending.set(opId, { resolve, reject });
  });
  worker.postMessage({ opId, type, payload });
  return { opId, promise };
}

export function onProgress(opId, cb) {
  progressListeners.set(opId, cb);
}

