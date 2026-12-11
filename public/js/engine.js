// Worker supervisor (owner: webassembly-expert). Contract: docs/contracts/worker-protocol.md.
// Starts the OpenCV worker once, waits for `ready` with a timeout, runs one job at a time, and on Cancel /
// timeout / crash / job error / heap bloat terminates the worker and starts a fresh one.
// Settle-once rule: every start and every job settles exactly once, through ONE function each
// (terminate() can still deliver a late `error` event; a timeout can race a late `result`).

const MiB = 1024 * 1024;

function namedError(name, message) { const e = new Error(message); e.name = name; return e; }

export class Engine extends EventTarget {
  /**
   * @param {object} [opts]
   * @param {string} [opts.workerUrl]
   * @param {number} [opts.readyTimeoutMs]   OpenCV + model load budget (default 60 s).
   * @param {number} [opts.jobTimeoutMs]     Liveness budget: max time WITHOUT any message from the worker during a job.
   *                                         Re-armed on every `progress` (default 120 s).
   * @param {number} [opts.jobMaxMs]         Hard cap for one job even while it is still reporting progress (default 10 min).
   * @param {number} [opts.heapLimitBytes]   Recycle the worker after a job whose reported Wasm heap exceeds this (default 768 MiB).
   */
  constructor({ workerUrl = '/js/cv-worker.js', readyTimeoutMs = 60_000, jobTimeoutMs = 120_000, jobMaxMs = 600_000, heapLimitBytes = 768 * MiB } = {}) {
    super();
    Object.assign(this, { workerUrl, readyTimeoutMs, jobTimeoutMs, jobMaxMs, heapLimitBytes });
    this.worker = null; this.readyPromise = null; this.info = null; this.job = null; this.nextId = 1;
    this.restarts = 0;   // diagnostics/tests: how many times the worker was recycled
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  /** Start (or reuse) the worker. Resolves with { version, sr, srError } or rejects once. */
  start() {
    if (this.readyPromise) return this.readyPromise;
    this.emit('state', { state: 'loading' });
    const w = new Worker(this.workerUrl);
    this.worker = w;
    this.readyPromise = new Promise((resolve, reject) => {
      let settled = false;
      const settle = (ok, value) => {
        if (settled) return; settled = true; clearTimeout(timer);
        if (this.worker !== w) { if (!ok) reject(new Error(value)); return; }   // superseded generation: stay silent
        if (ok) { this.info = value; this.emit('state', { state: 'ready', ...value }); resolve(value); }
        else { this.teardown(); this.emit('state', { state: 'error', message: value }); reject(new Error(value)); }
      };
      const timer = setTimeout(() => settle(false, 'The restoration engine took too long to start.'), this.readyTimeoutMs);
      w.onerror = (e) => {
        e.preventDefault();
        const message = e.message || 'The restoration engine could not be loaded.';
        if (!settled) settle(false, message); else this.crash(message);
      };
      w.onmessageerror = () => { if (settled) this.crash('A message from the restoration engine could not be read.'); };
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
    if (this.worker) {
      const w = this.worker;
      w.onmessage = null; w.onerror = null; w.onmessageerror = null; w.terminate();
    }
    this.worker = null; this.readyPromise = null; this.info = null;
  }

  /** Replace the worker: terminate (gives the Wasm heap back) and load a fresh one in the background. */
  recycle() {
    this.teardown();
    this.restarts++;
    this.emit('state', { state: 'restarting' });
    this.start().catch(() => {});
  }

  /**
   * Restore one image. `image` is an ImageData-like { width, height, data: Uint8ClampedArray }.
   * The job slot is taken synchronously, so Cancel works while OpenCV is still loading and a second
   * call (even in the same tick) rejects with a `BusyError`.
   */
  restore(image, params, { onProgress } = {}) {
    if (this.job) return Promise.reject(namedError('BusyError', 'A restore is already running.'));
    return new Promise((resolve, reject) => {
      const job = { id: this.nextId++, resolve, reject, onProgress, posted: false, idleTimer: null, maxTimer: null };
      this.job = job;
      let buffer;
      try {
        const d = image.data;
        buffer = d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength);   // own copy: the caller's image stays usable
      } catch (e) { this.settleJob(job, false, e); return; }
      this.start().then(() => {
        if (this.job !== job) return;                        // cancelled while loading
        if (!this.worker) { this.settleJob(job, false, new Error('The restoration engine restarted. Please try again.')); return; }
        try {
          this.worker.postMessage({ type: 'restore', id: job.id, width: image.width, height: image.height, buffer, params }, [buffer]);
        } catch (e) { this.settleJob(job, false, e); return; }  // e.g. DataCloneError: nothing reached the worker
        job.posted = true;
        this.armIdle(job);
        job.maxTimer = setTimeout(() => this.failRunning(job, namedError('TimeoutError', 'Restoring took too long and was stopped.')), this.jobMaxMs);
      }, (err) => this.settleJob(job, false, err));
    });
  }

  /** (Re)arm the liveness timer; called when the job is posted and on every progress message. */
  armIdle(job) {
    clearTimeout(job.idleTimer);
    job.idleTimer = setTimeout(() => this.failRunning(job, namedError('TimeoutError', 'Restoring stopped responding and was stopped.')), this.jobTimeoutMs);
  }

  /** The ONE place a job settles. Ignores everything after the first call. Returns true if it settled now. */
  settleJob(job, ok, value) {
    if (!job || this.job !== job) return false;
    this.job = null;
    clearTimeout(job.idleTimer); clearTimeout(job.maxTimer);
    if (ok) job.resolve(value); else job.reject(value);
    return true;
  }

  /** Fail a job that is (or may be) running in the worker, then replace the worker. */
  failRunning(job, err) {
    const wasPosted = job.posted;
    if (this.settleJob(job, false, err) && wasPosted) this.recycle();
  }

  onJobMessage(m) {
    const job = this.job;
    if (!job || !job.posted || m.id !== job.id) return;
    if (m.type === 'progress') { this.armIdle(job); job.onProgress?.(m.stage, m.fraction); }
    else if (m.type === 'result') {
      this.settleJob(job, true, m);
      if (m.heapBytes > this.heapLimitBytes) this.recycle();    // the heap never shrinks: reclaim it now
    } else if (m.type === 'error') {
      this.settleJob(job, false, new Error(m.message));
      this.recycle();                                           // a failed job may have left the heap bloated/corrupt
    }
  }

  /** Worker-level failure after ready (uncaught error, unreadable message). */
  crash(message) {
    const job = this.job;
    if (job && job.posted) this.settleJob(job, false, new Error(message));
    this.recycle();
  }

  cancel() {
    const job = this.job;
    if (!job) return;
    // Not posted yet (OpenCV still loading): just drop the job and let the load finish.
    // Posted: synchronous Wasm cannot be interrupted, so terminate + respawn.
    this.failRunning(job, namedError('AbortError', 'cancelled'));
  }
}
