/* Old Photo Restorer: the OpenCV worker (owner: webassembly-expert). Classic worker.
 * Contract: docs/contracts/worker-protocol.md. This is the ONLY place `cv` exists.
 * Served with its own CSP (netlify.toml): opencv.js needs 'unsafe-eval' (Embind uses new Function).
 */
/* global cv, RestorePipeline */
'use strict';
const OPENCV_URL = '/vendor/opencv-4.12.0.js';
const MODEL_URL = '/models/fsrcnn-x2-1.0.0.pb';

importScripts(OPENCV_URL, '/js/pipeline.js');

// Hang-safe readiness: never await the cv object directly (the 4.12 Module is a thenable that never settles under await).
function cvReady(m) {
  return new Promise((resolve, reject) => {
    const done = (x) => {
      if (typeof x.then === 'function') delete x.then;
      if (typeof x.Mat?.prototype.mat_clone === 'function') x.Mat.prototype.clone = x.Mat.prototype.mat_clone; // deep clone
      resolve(x);
    };
    if (m instanceof Promise) return m.then(done, reject);
    if (typeof m.Mat === 'function') return done(m);
    const previous = m.onRuntimeInitialized;
    m.onRuntimeInitialized = () => { if (previous) previous(); done(m); };
  });
}

const errText = (e) => (typeof e === 'number' && self.cvApi?.exceptionFromPtr) ? self.cvApi.exceptionFromPtr(e).msg : String(e && e.message || e);
let net = null;

const init = (async () => {
  const api = await cvReady(cv);
  self.cvApi = api;
  let sr = false, srError;
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`model HTTP ${res.status}`);
    net = RestorePipeline.loadFSRCNN(api, await res.arrayBuffer());
    sr = true;
  } catch (e) { srError = errText(e); net = null; }
  const version = (api.getBuildInformation().match(/Version control:\s+(\S+)/) || [])[1] || 'unknown';
  postMessage({ type: 'ready', version, sr, srError });
  return api;
})().catch((e) => { postMessage({ type: 'error', id: null, phase: 'init', message: errText(e) }); throw e; });

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (!msg || msg.type !== 'restore') return;
  const { id, width, height, buffer, params } = msg;
  let api, src = null, result = null;
  try {
    api = await init;
    src = new api.Mat(height, width, api.CV_8UC4);
    src.data.set(new Uint8Array(buffer));
    result = RestorePipeline.restore(api, src, params, {
      net, now: () => performance.now(),
      onProgress: (stage, fraction) => postMessage({ type: 'progress', id, stage, fraction }),
    });
    const out = new Uint8Array(result.rgba.data);          // copy out of the Wasm heap
    postMessage({
      type: 'result', id, width: result.width, height: result.height, buffer: out.buffer,
      damaged: result.damaged, scratchesPerMP: result.scratchesPerMP, specksPerMP: result.specksPerMP,
      enlargeMethod: result.enlargeMethod, timings: result.timings, heapBytes: api.HEAP8.length,
    }, [out.buffer]);
  } catch (e) {
    postMessage({ type: 'error', id, phase: 'job', message: errText(e) });
  } finally {
    if (src) src.delete();
    if (result) result.rgba.delete();
  }
};
