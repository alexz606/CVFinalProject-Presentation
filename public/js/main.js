// App shell (owner: frontend-engineer). Flow and states: docs/ux-flow.md. Contracts: docs/contracts/*.
// No OpenCV here: every cv call runs in the worker (engine.js -> cv-worker.js).
import { Engine } from './engine.js';
import * as store from './storage.js';

const $ = (id) => document.getElementById(id);
const PAGE_MAX_SIDE = 2400;          // decode bigger photos at most this large (the worker shrinks to 1200 anyway)
const STAGES = { detect: 'Finding scratches', scratches: 'Removing scratches', denoise: 'Reducing noise', sharpen: 'Sharpening', enlarge: 'Enlarging' };

const engine = new Engine();
let db = null;
let current = null;                   // { name, blob (original), bitmap, restoredUrl, beforeUrl }
let objectUrls = [];

// ---------- banners, toasts, errors ----------
function banner(text, { action } = {}) {
  $('banner-text').textContent = text;
  const btn = $('banner-action');
  btn.hidden = !action;
  if (action) { btn.textContent = action.label; btn.onclick = action.run; }
  $('banner').hidden = !text;
}
const reloadBanner = (text) => banner(text, { action: { label: 'Reload', run: () => location.reload() } });
let toastTimer; let toastHeld = false; let toastMs = 4000;
const toastHide = () => { $('toast').hidden = true; toastHeld = false; };
const toastArm = () => { clearTimeout(toastTimer); toastTimer = setTimeout(toastHide, toastMs); };
{
  const t = $('toast');
  // Pause auto-dismiss while hovered or while focus is inside; resume on leave/blur.
  t.addEventListener('mouseenter', () => { toastHeld = true; clearTimeout(toastTimer); });
  t.addEventListener('mouseleave', () => { if (!t.matches(':focus-within')) { toastHeld = false; toastArm(); } });
  t.addEventListener('focusin', () => { toastHeld = true; clearTimeout(toastTimer); });
  t.addEventListener('focusout', (e) => { if (!t.contains(e.relatedTarget) && !t.matches(':hover')) { toastHeld = false; toastArm(); } });
}
function toast(text, { link, now = false } = {}) {
  const t = $('toast');
  announce(text, { now });   // the single live region (#live) speaks it; #toast is visual only (not a live region)
  t.replaceChildren(document.createTextNode(text));
  if (link) {
    const a = document.createElement('a');
    a.href = '#library'; a.textContent = link;
    t.append(' ', a);
  }
  t.hidden = false;
  toastHeld = false; toastMs = link ? 6000 : 4000; toastArm();
}
function showError(text) { $('error').textContent = text; $('error').hidden = !text; if (text) announceQueue.length = 0; }
// One live region (#live). Messages are queued and each stays ~1.2 s so a quick follow-up (e.g. "Saved to Library") never overwrites the one before it.
// { now: true } drops everything queued/pending first, so terminal messages (stopped, error, restored) are spoken promptly.
const announceQueue = []; let announcing = false; let announceTimers = [];
function announce(text, { now = false } = {}) {
  if (now) { announceQueue.length = 0; announceTimers.forEach(clearTimeout); announceTimers = []; announcing = false; }
  announceQueue.push(text); if (!announcing) drainAnnounce();
}
function drainAnnounce() {
  const text = announceQueue.shift();
  if (text === undefined) { announcing = false; return; }
  announcing = true;
  $('live').textContent = '';
  announceTimers = [setTimeout(() => { $('live').textContent = text; announceTimers = [setTimeout(drainAnnounce, 1200)]; }, 30)];
}

// ---------- storage guard: every library call goes through here ----------
const RELOAD_TEXT = 'The Library is no longer available in this tab. Reload this tab to keep using it.';
const STORAGE_FULL = 'Not enough storage to save. Download this photo now, or delete some photos from the Library.';
function lostDb() { const e = new Error('Library closed'); e.name = 'InvalidStateError'; return e; }
/** Run a storage call. Rejects with a named error; flips to the reload banner when the connection is gone. */
async function dbCall(fn) {
  if (!db || (typeof store.isOpen === 'function' && !store.isOpen(db))) { db = null; reloadBanner(RELOAD_TEXT); throw lostDb(); }
  try {
    return await fn(db);
  } catch (e) {
    if (e?.name === 'InvalidStateError' || e?.name === 'VersionError') { db = null; reloadBanner(RELOAD_TEXT); }
    throw e;
  }
}
function storeErrorText(e, doing) {
  switch (e?.name) {
    case 'QuotaExceededError': return STORAGE_FULL;
    case 'AbortError': return `${doing} was interrupted. Please try again.`;
    case 'InvalidStateError': case 'VersionError': return RELOAD_TEXT;
    default: return `${doing} didn't work. Please try again, or reload this tab.`;
  }
}

// ---------- status text (plain words; technical details live in <details class="engine-details">) ----------
let resultStatus = 'Restored';
function updateStatusText() {
  const state = document.body.dataset.engine, view = document.body.dataset.view;
  let t;
  if (state === 'error') t = "The photo engine couldn't start. Check your connection, then try again.";
  else if (view === 'working') t = 'Restoring…';
  else if (view === 'done') t = resultStatus;
  else if (state === 'ready') t = 'Ready';
  else t = 'Preparing the photo engine…';
  $('engine-text').textContent = t;
}
function setEngineState({ state, version, sr, message }) {
  document.body.dataset.engine = state;
  $('engine-retry').hidden = state !== 'error';
  const d = $('engine-details-text');
  if (state === 'loading' || state === 'restarting') d.textContent = 'Loading OpenCV (about 11 MB the first time, then cached)…';
  else if (state === 'ready') d.textContent = `OpenCV ${version} · ${sr ? 'FSRCNN super resolution loaded' : 'super-resolution model unavailable, using Lanczos enlargement'}`;
  else if (state === 'error') d.textContent = message || 'The engine did not start.';
  updateStatusText();
  updateRestoreButton();
}
engine.addEventListener('state', (e) => setEngineState(e.detail));
$('engine-retry').addEventListener('click', () => engine.start().catch(() => {}));

function updateRestoreButton() {
  const busy = document.body.dataset.view === 'working';
  $('restore').disabled = !current || busy;
  $('restore').textContent = document.body.dataset.engine === 'ready' || busy ? 'Restore' : 'Restore (waits for the photo engine)';
}

function setView(view) {
  document.body.dataset.view = view;           // empty | camera | ready | working | done
  const hasPhoto = ['ready', 'working', 'done'].includes(view);
  $('dropzone').hidden = view !== 'empty';
  $('camera').hidden = view !== 'camera';
  $('stage').hidden = !hasPhoto;
  $('compare').hidden = view !== 'done';       // the viewer only exists once there is a result
  $('img-preview').hidden = view === 'done';   // before that, a plain preview of the chosen photo
  $('controls').hidden = !hasPhoto;
  $('progress-wrap').hidden = view !== 'working';
  $('result-info').hidden = view !== 'done';
  $('download').hidden = view !== 'done';
  for (const el of $('controls').querySelectorAll('input, select')) el.disabled = view === 'working';
  updateStatusText();
  updateRestoreButton();
}

function revokeUrls() { objectUrls.forEach((u) => URL.revokeObjectURL(u)); objectUrls = []; }
const urlFor = (blob) => { const u = URL.createObjectURL(blob); objectUrls.push(u); return u; };

// ---------- input: file, drop, sample, camera ----------
async function loadPhoto(blob, name, { focus = true } = {}) {
  showError('');
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    showError("This file isn't a photo we can open. Try a JPEG or PNG.");
    (document.body.dataset.view === 'empty' ? $('choose-photo') : $('choose-other')).focus();
    return false;
  }
  current?.bitmap?.close?.();
  revokeUrls();
  current = { name, blob, bitmap };
  const before = urlFor(blob);
  $('img-before').src = before;
  $('img-preview').src = before;
  $('img-after').removeAttribute('src');
  $('after-clip').hidden = true;
  $('photo-name').textContent = name;
  setView('ready');
  announce('Photo added');
  if (focus) $('restore').focus();
  return true;
}

$('choose-photo').addEventListener('click', () => $('file-input').click());
$('file-input').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (f) loadPhoto(f, f.name);
  e.target.value = '';
});
const dz = $('dropzone');
dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('over'));
dz.addEventListener('drop', (e) => {
  e.preventDefault(); dz.classList.remove('over');
  const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
  if (f) loadPhoto(f, f.name); else showError('Drop an image file (JPEG, PNG or WebP).');
});
for (const b of document.querySelectorAll('.sample')) {
  b.addEventListener('click', async () => {
    try {
      const res = await fetch(b.dataset.src);                // same-origin sample photo
      if (!res.ok) throw new Error('bad status');
      await loadPhoto(await res.blob(), b.dataset.src.split('/').pop());
    } catch { showError("The sample photo couldn't be loaded. Choose a photo instead."); }
  });
}
$('choose-other').addEventListener('click', () => {
  current?.bitmap?.close?.(); current = null; revokeUrls(); showError(''); setView('empty'); $('choose-photo').focus();
});

let stream = null;
let camSession = 0;                                          // bumped on cancel/pagehide so a late getUserMedia result is discarded
const stopStream = (s) => s?.getTracks().forEach((t) => t.stop());
function stopCamera() { stopStream(stream); stream = null; $('camera-video').srcObject = null; }
$('camera-open').addEventListener('click', async () => {
  $('camera-error').hidden = true; $('camera-choose').hidden = true;
  $('camera-video').hidden = false; $('camera-capture').hidden = false;
  const mine = ++camSession;
  setView('camera');
  let s = null;
  try {
    s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false });
    if (mine !== camSession || document.body.dataset.view !== 'camera') { stopStream(s); return; }   // cancelled while the prompt was open
    stream = s;
    $('camera-video').srcObject = s;
    await $('camera-video').play();
    $('camera-capture').focus();
  } catch (e) {
    if (s && s !== stream) stopStream(s);
    if (mine !== camSession) return;
    stopCamera();
    $('camera-error').textContent = e.name === 'NotAllowedError'
      ? "Camera access is off. Allow it in your browser's site settings, or choose a photo instead."
      : 'No camera found, or another app is using it. Choose a photo instead.';
    $('camera-video').hidden = true; $('camera-capture').hidden = true;   // no black preview or dead Capture button
    $('camera-error').hidden = false;
    $('camera-choose').hidden = false;
    $('camera-choose').focus();
  }
});
$('camera-cancel').addEventListener('click', () => { camSession++; stopCamera(); setView('empty'); $('camera-open').focus(); });
$('camera-choose').addEventListener('click', () => { camSession++; stopCamera(); setView('empty'); $('choose-photo').focus(); });
$('camera-capture').addEventListener('click', async () => {
  const v = $('camera-video');
  if (!v.videoWidth) return;
  const c = new OffscreenCanvas(v.videoWidth, v.videoHeight);
  c.getContext('2d').drawImage(v, 0, 0);
  camSession++;
  stopCamera();                                            // stop tracks right after capture
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  loadPhoto(blob, `Camera ${new Date().toLocaleString()}.jpg`);
});
// Leaving the page (close, navigate, bfcache) must switch the camera off.
window.addEventListener('pagehide', () => {
  camSession++;
  stopCamera();
  if (document.body.dataset.view === 'camera') setView('empty');
});

// ---------- restore ----------
const sharpWord = (v) => (v < 0.5 ? 'Soft' : v <= 1 ? 'Medium' : 'Strong');
function params() {
  return {
    scratches: $('opt-scratches').checked,
    denoise: $('opt-denoise').value,
    sharpen: Number($('opt-sharpen').value),
    enlarge: $('opt-enlarge').checked ? 2 : 1,
  };
}
$('opt-sharpen').addEventListener('input', (e) => {
  const w = sharpWord(Number(e.target.value));
  $('opt-sharpen-out').value = w;
  e.target.setAttribute('aria-valuetext', w);
});

function imageDataFrom(bitmap, maxSide) {
  const s = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * s), h = Math.round(bitmap.height * s);
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}
async function encode(rgba, width, height, type, quality, maxSide) {
  const c = new OffscreenCanvas(width, height);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  if (!maxSide) return c.convertToBlob({ type, quality });
  const s = Math.min(1, maxSide / Math.max(width, height));
  const t = new OffscreenCanvas(Math.round(width * s), Math.round(height * s));
  t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  return t.convertToBlob({ type, quality });
}

function setDownload(name) {
  $('download').href = $('img-after').src;
  $('download').download = name.replace(/\.[^.]+$/, '') + '-restored.png';
}
function showRestored(restoredUrl, name) {
  $('img-after').src = restoredUrl;
  $('img-after').alt = `Restored photo: ${name}`;
  $('after-clip').hidden = false;
  setDownload(name);
}

$('controls').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  showError('');
  setView('working');
  $('cancel').focus();
  $('progress').value = 0;
  $('progress-text').textContent = document.body.dataset.engine === 'ready' ? 'Starting…' : 'Preparing the photo engine…';
  announce('Restoring');
  const t0 = performance.now();
  let lastStage = null;
  try {
    const p = params();
    const img = imageDataFrom(current.bitmap, PAGE_MAX_SIDE);
    const res = await engine.restore(img, p, {
      onProgress: (stage, fraction) => {
        const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
        const label = `${STAGES[stage] || stage}…`;
        $('progress').value = fraction;
        $('progress-text').textContent = `${label} ${pct}%`;
        if (stage !== lastStage) { lastStage = stage; announce(`${label} ${pct}%`); }   // live region: once per stage
      },
    });
    $('progress').value = 1; $('progress-text').textContent = 'Saving…';
    // All encoding happens BEFORE the IndexedDB transaction opens.
    const restored = await encode(res.buffer, res.width, res.height, 'image/png');
    const thumb = await encode(res.buffer, res.width, res.height, 'image/jpeg', 0.8, 320);
    showRestored(urlFor(restored), current.name);
    showResultInfo(res, performance.now() - t0);
    resultStatus = res.damaged && p.scratches ? 'Scratches repaired' : 'Restored';
    setView('done');
    setCompare(50);
    $('download').focus();
    announce('Restored. Drag the photo to compare.', { now: true });
    const scan = {
      id: crypto.randomUUID(), name: current.name, createdAt: Date.now(), params: p,
      width: res.width, height: res.height, damaged: res.damaged, enlargeMethod: res.enlargeMethod, thumb,
    };
    await save(scan, { original: current.blob, restored });
  } catch (err) {
    if (err.name === 'BusyError') { $('cancel').focus(); return; }   // a restore is already running: leave its working state alone
    setView('ready');
    $('restore').focus();
    if (err.name === 'TimeoutError') { showError('The photo engine stopped responding. Try again.'); return; }
    if (err.name === 'AbortError') { toast('Stopped. Your original photo is untouched.', { now: true }); return; }
    showError(`Restoring stopped: ${err.message} Try again, or turn off "Enlarge 2×" for very large photos.`);
  }
});
$('cancel').addEventListener('click', () => engine.cancel());

function showResultInfo(res, ms) {
  $('info-damage').textContent = res.damaged
    ? 'Scratches found and repaired'
    : 'No clear scratches found; dust specks still cleaned';
  $('info-enlarge').textContent = {
    'fsrcnn-x2': 'Enlarged 2× with an AI model',
    'lanczos-x2': 'Enlarged 2× with standard smoothing (the AI model was unavailable)',
    none: 'Off',
  }[res.enlargeMethod];
  $('info-size').textContent = `${res.width} × ${res.height} px`;
  $('info-time').textContent = `${(ms / 1000).toFixed(1)} s`;
  const m = { 'fsrcnn-x2': 'FSRCNN super resolution', 'lanczos-x2': 'Lanczos enlargement', none: 'no enlargement' }[res.enlargeMethod];
  const eng = $('engine-details-text').textContent.split(' · Last')[0];
  $('engine-details-text').textContent = `${eng} · Last photo: ${m}, ${res.scratchesPerMP.toFixed(1)} scratch marks per megapixel`;
}

// ---------- compare slider (the .compare element itself is the slider) ----------
// Value = handle position from the left, 0..100. Before is left of the handle, After right of it,
// so aria-valuetext reports the restored share, 100 - value.
const compare = $('compare');
let comparePos = 50;
function setCompare(v) {
  comparePos = Math.round(Math.min(100, Math.max(0, v)));
  compare.style.setProperty('--pos', String(comparePos));
  compare.setAttribute('aria-valuenow', String(comparePos));
  compare.setAttribute('aria-valuetext', `${100 - comparePos}% restored`);
}
compare.style.touchAction = 'none';
const posFromEvent = (e) => {
  const r = compare.getBoundingClientRect();
  return r.width ? ((e.clientX - r.left) / r.width) * 100 : comparePos;
};
compare.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  compare.setPointerCapture(e.pointerId);
  compare.focus({ preventScroll: true });
  setCompare(posFromEvent(e));
  e.preventDefault();
});
compare.addEventListener('pointermove', (e) => { if (compare.hasPointerCapture(e.pointerId)) setCompare(posFromEvent(e)); });
const endDrag = (e) => { if (compare.hasPointerCapture(e.pointerId)) compare.releasePointerCapture(e.pointerId); };
compare.addEventListener('pointerup', endDrag);
compare.addEventListener('pointercancel', endDrag);
compare.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageUp: 25, PageDown: -25 }[e.key];
  if (step !== undefined) setCompare(comparePos + step);
  else if (e.key === 'Home') setCompare(0);
  else if (e.key === 'End') setCompare(100);
  else return;
  e.preventDefault();
});

// ---------- library ----------
async function save(scan, blobs) {
  try {
    await dbCall((d) => store.saveScan(d, scan, blobs));
    toast('Saved to Library', { link: 'View' });
    renderLibrary();
    store.persist?.().catch?.(() => {});
  } catch (e) {
    showError(e?.name === 'InvalidStateError' || e?.name === 'VersionError'
      ? "This photo wasn't saved because the Library is closed. Download it now, then reload this tab."
      : storeErrorText(e, 'Saving'));
    $('download').focus();
  }
}

async function renderLibrary() {
  let scans;
  try { scans = await dbCall((d) => store.listScans(d)); } catch { return; }
  const grid = $('library-grid');
  for (const img of grid.querySelectorAll('img')) URL.revokeObjectURL(img.src);
  grid.replaceChildren(...scans.map((s) => {
    const li = document.createElement('li');
    li.className = 'tile';
    li.dataset.id = s.id;
    const open = document.createElement('button');
    open.className = 'tile-open'; open.type = 'button';
    open.setAttribute('aria-label', `Open ${s.name}`);
    const img = document.createElement('img');
    img.src = URL.createObjectURL(s.thumb); img.alt = '';
    open.append(img);
    const meta = document.createElement('div');
    meta.className = 'tile-meta';
    const name = document.createElement('span'); name.className = 'tile-name'; name.textContent = s.name;
    const date = document.createElement('time'); date.dateTime = new Date(s.createdAt).toISOString();
    date.textContent = new Date(s.createdAt).toLocaleString();
    meta.append(name, date);
    const del = document.createElement('button');
    del.className = 'btn btn-icon'; del.type = 'button'; del.setAttribute('aria-label', `Delete ${s.name}`);
    del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
    open.addEventListener('click', () => openScan(s));
    del.addEventListener('click', () => askDelete(s));
    li.append(open, meta, del);
    return li;
  }));
  $('library-count').textContent = scans.length ? `(${scans.length})` : '';
  $('library-empty').hidden = scans.length > 0;
  const est = await store.estimate();
  $('storage-usage').textContent = est ? `Using ${(est.usage / 1e6).toFixed(1)} MB of this browser's storage` : '';
}

async function openScan(s) {
  let original, restored;
  try {
    [original, restored] = await dbCall((d) => Promise.all([store.getImage(d, s.id, 'original'), store.getImage(d, s.id, 'restored')]));
  } catch (e) { showError(storeErrorText(e, 'Opening this photo')); return; }
  if (!original || !restored) { showError('This photo is incomplete. Delete it and restore it again.'); return; }
  if (!await loadPhoto(original, s.name, { focus: false })) return;
  showRestored(urlFor(restored), s.name);
  $('info-damage').textContent = s.damaged ? 'Scratches found and repaired' : 'No clear scratches found';
  $('info-enlarge').textContent = s.enlargeMethod === 'fsrcnn-x2' ? 'Enlarged 2× with an AI model' : s.enlargeMethod === 'lanczos-x2' ? 'Enlarged 2× with standard smoothing' : 'Off';
  $('info-size').textContent = `${s.width} × ${s.height} px`;
  $('info-time').textContent = new Date(s.createdAt).toLocaleString();
  resultStatus = s.damaged ? 'Scratches repaired' : 'Restored';
  setView('done');
  setCompare(50);
  compare.focus({ preventScroll: true });
  $('stage').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

// ---------- delete (with confirmation) ----------
let pendingDelete = null;
function askDelete(s) {
  pendingDelete = s;
  $('delete-dialog').returnValue = '';
  $('delete-dialog').showModal();
}
$('delete-dialog').addEventListener('close', async () => {
  const s = pendingDelete; pendingDelete = null;
  if (!s || $('delete-dialog').returnValue !== 'delete') return;
  const ids = [...$('library-grid').children].map((li) => li.dataset.id);
  const at = ids.indexOf(s.id);
  try {
    await dbCall((d) => store.deleteScan(d, s.id));
  } catch (e) {
    showError(storeErrorText(e, 'Deleting'));
    return;
  }
  await renderLibrary();
  announce('Photo deleted');
  const tiles = [...$('library-grid').children];
  const target = tiles[Math.min(at, tiles.length - 1)];
  (target ? target.querySelector('.tile-open') : $(document.body.dataset.view === 'empty' ? 'choose-photo' : 'choose-other')).focus();
});

// ---------- reset app data ----------
let resetAbort = null;
$('reset').addEventListener('click', () => { $('reset-dialog').returnValue = ''; $('reset-dialog').showModal(); });
$('reset-dialog').addEventListener('close', async () => {
  if ($('reset-dialog').returnValue !== 'reset') return;
  banner('Deleting all app data…');
  resetAbort = new AbortController();
  const ctl = resetAbort;
  const target = db;
  db = null;                                              // resetAppData closes it; never reuse this connection
  try {
    await store.resetAppData({
      db: target,
      signal: ctl.signal,
      onBlocked: () => {
        banner('Close the other tabs of Old Photo Restorer to finish resetting.', { action: { label: 'Cancel reset', run: () => ctl.abort() } });
        $('banner-action').focus();
      },
    });
    location.reload();
  } catch (e) {
    reloadBanner(e?.name === 'AbortError'
      ? 'Reset cancelled. Reload the page to keep using the Library. Some data may already have been deleted.'
      : "Couldn't reset the app data. Reload the page and try again, or use your browser's \"Clear site data\" as a last resort.");
  } finally { resetAbort = null; }
});

// ---------- start-up ----------
async function connect() {
  try {
    db = await store.openDB({
      onBlocked: () => banner('Close the other tabs of Old Photo Restorer to finish updating the library. This tab continues by itself.'),
      onVersionChange: () => { db = null; reloadBanner('The library changed in another tab. Reload this tab.'); },
      onClose: () => { db = null; reloadBanner('The browser closed the photo library (for example, site data was cleared). Reload this tab.'); },
    });
    banner('');
    await renderLibrary();
  } catch (e) {
    reloadBanner(e?.name === 'VersionError'
      ? 'This tab is older than the saved library. Reload to update the app.'
      : `The library couldn't be opened (${e?.name}). If this keeps happening, use Reset app data.`);
  }
}

setView('empty');
setEngineState({ state: 'loading' });
engine.start().catch(() => {});
connect();
window.__app = { engine };                                  // for tests and DevTools only (no data)
