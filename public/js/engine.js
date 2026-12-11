// Worker supervisor (owner: webassembly-expert). Contract: docs/contracts/worker-protocol.md.
// Starts the OpenCV worker once, waits for `ready` with a timeout, runs one job at a time with a timeout,
// and on Cancel / timeout / crash terminates the worker and starts a fresh one. Every start settles ONCE
// (terminate() can still deliver a late `error` event).

export class Engine extends EventTarget {
  constructor({ workerUrl = '/js/cv-worker.js', readyTimeoutMs = 60_000, jobTimeoutMs = 120_000 } = {}) {
    super();
    Object.assign(this, { workerUrl, readyTimeoutMs, jobTimeoutMs });
    this.worker = null; this.readyPromise = null; this.info = null; this.job = null; this.nextId = 1;
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  /** Start (or reuse) the worker. Resolves with { version, sr } or rejects once. */
  start() {
    if (this.readyPromise) return this.readyPromise;
    this.emit('state', { state: 'loading' });
    const w = new Worker(this.workerUrl);
    this.worker = w;
    this.readyPromise = new Promise((resolve, reject) => {
      let settled = false;
      const settle = (ok, value) => {
        if (settled) return; settled = true; clearTimeout(timer);
        if (ok) { this.info = value; this.emit('state', { state: 'ready', ...value }); resolve(value); }
        else { this.teardown(); this.emit('state', { state: 'error', message: value }); reject(new Error(value)); }
      };
      const timer = setTimeout(() => settle(false, 'The restoration engine took too long to start.'), this.readyTimeoutMs);
      w.onerror = (e) => {
        e.preventDefault();
        const message = e.message || 'The restoration engine could not be loaded.';
        if (!settled) settle(false, message); else this.failJob(message);
      };
      w.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'ready') settle(true, { version: m.version, sr: m.sr, srError: m.srError });
        else if (m.type === 'error' && m.phase === 'init') settle(false, m.message);
        else this.onJobMessage(m);
      };
    });
    return this.readyPromise;
  }

  teardown() {
    if (this.worker) { this.worker.onmessage = null; this.worker.onerror = null; this.worker.terminate(); }
    this.worker = null; this.readyPromise = null; this.info = null;
  }

  /** Restore one image. `image` is an ImageData-like { width, height, data: Uint8ClampedArray }. */
  async restore(image, params, { onProgress } = {}) {
    if (this.job) throw new Error('A restore is already running.');
    await this.start();
    const id = this.nextId++;
    const buffer = image.data.buffer.slice(image.data.byteOffset, image.data.byteOffset + image.data.byteLength);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.failJob('Restoring took too long and was stopped.', true), this.jobTimeoutMs);
      this.job = { id, resolve, reject, timer, onProgress };
      this.worker.postMessage({ type: 'restore', id, width: image.width, height: image.height, buffer, params }, [buffer]);
    });
  }

  onJobMessage(m) {
    const job = this.job;
    if (!job || m.id !== job.id) return;
    if (m.type === 'progress') job.onProgress?.(m.stage, m.fraction);
    else if (m.type === 'result') { this.finishJob(); job.resolve(m); }
    else if (m.type === 'error') { this.finishJob(); job.reject(new Error(m.message)); }
  }

  finishJob() { if (this.job) clearTimeout(this.job.timer); this.job = null; }

  /** Fail the running job; with restart=true the worker is replaced (used by timeout and Cancel). */
  failJob(message, restart = true) {
    const job = this.job;
    this.finishJob();
    if (restart) { this.teardown(); this.emit('state', { state: 'restarting' }); this.start().catch(() => {}); }
    if (job) { const err = new Error(message); err.name = message === 'cancelled' ? 'AbortError' : 'Error'; job.reject(err); }
  }

  cancel() { if (this.job) this.failJob('cancelled', true); }
}
