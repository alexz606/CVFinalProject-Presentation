/* Old Photo Restorer: the OpenCV worker (owner: webassembly-expert). Classic worker.
 * Contract: docs/contracts/worker-protocol.md. This is the ONLY place `cv` exists.
 * Served with its own CSP (netlify.toml): opencv.js needs 'unsafe-eval' (Embind uses new Function).
 */
/* global cv, RestorePipeline */
'use strict';
const OPENCV_URL = '/vendor/opencv-4.12.0.js';
const MODEL_URL = '/models/fsrcnn-x2-1.0.0.pb';
const MAX_INPUT_SIDE = 4096;   // hard ceiling per side for incoming pixels (the page sends <= 2400; pipeline works at <= 1200)
const SR_PROBE_SIDE = 16;      // start-up self-test: one 16x16 forward through the SR net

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

/** Run one tiny forward pass. Loading a graph is not enough: an unsupported/unpatched layer only fails in forward(). */
function probeSR(api, model) {
  const N = SR_PROBE_SIDE;
  const img = new api.Mat(N, N, api.CV_32FC1, new api.Scalar(0.5));
  let blob = null, out = null;
  try {
    blob = api.blobFromImage(img, 1.0, new api.Size(N, N), new api.Scalar(0), false, false);
    model.setInput(blob);
    out = model.forward();
    const y = out.data32F;
    if (y.length !== 4 * N * N) throw new Error(`SR self-test: expected ${4 * N * N} outputs for a ${N}x${N} input, got ${y.length}`);
    for (let i = 0; i < y.length; i++) if (!Number.isFinite(y[i])) throw new Error('SR self-test: non-finite output');
  } finally {
    img.delete(); if (blob) blob.delete(); if (out) out.delete();
  }
}

/** Keep only the four user-facing params (docs/contracts/pipeline-params.md). Throws RangeError on a bad value. */
const DENOISE_LEVELS = ['off', 'low', 'medium', 'high'];
function sanitizeParams(p) {
  const q = {};
  if (p == null) return q;
  if (typeof p !== 'object') throw new RangeError('params must be an object');
  if (p.scratches !== undefined) {
    if (typeof p.scratches !== 'boolean') throw new RangeError('scratches must be true or false');
    q.scratches = p.scratches;
  }
  if (p.denoise !== undefined) {
    if (!DENOISE_LEVELS.includes(p.denoise)) throw new RangeError('denoise must be off|low|medium|high');
    q.denoise = p.denoise;
  }
  if (p.sharpen !== undefined) {
    // Protocol v1.2: a finite number of type 'number'. No coercion: '0.8', '', null, [1], true are rejected.
    const s = p.sharpen;
    if (typeof s !== 'number' || !Number.isFinite(s)) throw new RangeError('sharpen must be a finite number');
    q.sharpen = Math.min(1.5, Math.max(0, s));
  }
  if (p.enlarge !== undefined) {
    if (p.enlarge !== 1 && p.enlarge !== 2) throw new RangeError('enlarge must be 1 or 2');
    q.enlarge = p.enlarge;
  }
  return q;
}

/** Validate the pixel message before anything touches the Wasm heap. Throws RangeError. */
function checkPixels(width, height, buffer) {
  const okSide = (n) => Number.isInteger(n) && n > 0 && n <= MAX_INPUT_SIDE;
  if (!okSide(width) || !okSide(height)) throw new RangeError(`image size must be 1..${MAX_INPUT_SIDE} px per side (got ${width}x${height})`);
  if (!(buffer instanceof ArrayBuffer)) throw new RangeError('buffer must be an ArrayBuffer');
  if (buffer.byteLength !== width * height * 4) {
    throw new RangeError(`buffer is ${buffer.byteLength} bytes, expected width*height*4 = ${width * height * 4}`);
  }
}

/** Same net, but every forward() (one per SR tile) also calls `beat`. Everything else passes straight through. */
const HEARTBEAT_MS = 1000;
function withHeartbeat(model, beat) {
  return new Proxy(model, {
    get(t, k) {
      if (k === 'forward') return (...a) => { const r = t.forward(...a); beat(); return r; };
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

let net = null;

const init = (async () => {
  const api = await cvReady(cv);
  self.cvApi = api;
  let sr = false, srError;
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`model HTTP ${res.status}`);
    net = RestorePipeline.loadFSRCNN(api, await res.arrayBuffer());
    probeSR(api, net);
    sr = true;
  } catch (e) {
    srError = errText(e);
    if (net) { try { net.delete(); } catch (_) { /* already gone */ } }
    net = null;
  }
  const version = (api.getBuildInformation().match(/Version control:\s+(\S+)/) || [])[1] || 'unknown';
  postMessage({ type: 'ready', version, sr, srError, heapBytes: api.HEAP8.length });
  return api;
})().catch((e) => { postMessage({ type: 'error', id: null, phase: 'init', message: errText(e) }); throw e; });

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (!msg || msg.type !== 'restore') return;
  const { id, width, height, buffer } = msg;
  let api, src = null, result = null;
  try {
    api = await init;
    checkPixels(width, height, buffer);
    const params = sanitizeParams(msg.params);
    src = new api.Mat(height, width, api.CV_8UC4);
    src.data.set(new Uint8Array(buffer));
    let stage = 'detect', fraction = 0, lastPost = performance.now();
    const post = (s, f) => { stage = s; fraction = f; lastPost = performance.now(); postMessage({ type: 'progress', id, stage, fraction }); };
    // Liveness heartbeat: FSRCNN runs one forward() per tile with no stage change for seconds; repeat the
    // current stage/fraction at most once per HEARTBEAT_MS so the supervisor's idle timer sees progress.
    const beat = () => { if (performance.now() - lastPost >= HEARTBEAT_MS) post(stage, fraction); };
    // Never pass opts.tuned: tuned internals are for Node tests/evaluation only (pipeline-params.md).
    result = RestorePipeline.restore(api, src, params, {
      net: net && withHeartbeat(net, beat), now: () => performance.now(),
      onProgress: post,
    });
    const out = new Uint8Array(result.rgba.data);          // copy out of the Wasm heap
    postMessage({
      type: 'result', id, width: result.width, height: result.height, buffer: out.buffer,
      damaged: result.damaged, scratchesPerMP: result.scratchesPerMP, specksPerMP: result.specksPerMP,
      enlargeMethod: result.enlargeMethod, srError: result.srError ?? null, timings: result.timings, heapBytes: api.HEAP8.length,
    }, [out.buffer]);
  } catch (e) {
    postMessage({ type: 'error', id, phase: 'job', message: errText(e), heapBytes: api ? api.HEAP8.length : undefined });
  } finally {
    if (src) src.delete();
    if (result) result.rgba.delete();
  }
};
