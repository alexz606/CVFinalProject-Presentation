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
let toastTimer;
function toast(text) {
  const t = $('toast'); t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
}
function showError(text) { $('error').textContent = text; $('error').hidden = !text; }

// ---------- engine state (loading OpenCV / ready / error) ----------
function setEngineState({ state, version, sr, message }) {
  document.body.dataset.engine = state;
  const text = $('engine-text');
  $('engine-retry').hidden = state !== 'error';
  if (state === 'loading' || state === 'restarting') text.textContent = 'Loading OpenCV… (about 11 MB the first time, then cached)';
  else if (state === 'ready') text.textContent = `Ready · OpenCV ${version} · ${sr ? 'FSRCNN super resolution loaded' : 'super-resolution model unavailable, Lanczos enlargement'}`;
  else if (state === 'error') text.textContent = `The restoration engine couldn't start. ${message || ''} Check your connection, then try again.`;
  updateRestoreButton();
}
engine.addEventListener('state', (e) => setEngineState(e.detail));
$('engine-retry').addEventListener('click', () => engine.start().catch(() => {}));

function updateRestoreButton() {
  const busy = document.body.dataset.view === 'working';
  $('restore').disabled = !current || busy;
  $('restore').textContent = document.body.dataset.engine === 'ready' || busy ? 'Restore' : 'Restore (waits for OpenCV)';
}

function setView(view) {
  document.body.dataset.view = view;           // empty | camera | ready | working | done
  $('dropzone').hidden = view !== 'empty';
  $('camera').hidden = view !== 'camera';
  $('stage').hidden = !['ready', 'working', 'done'].includes(view);
  $('controls').hidden = !['ready', 'working', 'done'].includes(view);
  $('progress-wrap').hidden = view !== 'working';
  $('result-info').hidden = view !== 'done';
  $('download').hidden = view !== 'done';
  $('compare-range').disabled = view !== 'done';
  for (const el of $('controls').querySelectorAll('input, select')) el.disabled = view === 'working';
  updateRestoreButton();
}

function revokeUrls() { objectUrls.forEach((u) => URL.revokeObjectURL(u)); objectUrls = []; }
const urlFor = (blob) => { const u = URL.createObjectURL(blob); objectUrls.push(u); return u; };

// ---------- input: file, drop, sample, camera ----------
async function loadPhoto(blob, name) {
  showError('');
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    showError("This file can't be opened. Try a JPEG, PNG or WebP photo.");
    return;
  }
  revokeUrls();
  current = { name, blob, bitmap };
  $('img-before').src = urlFor(blob);
  $('img-after').removeAttribute('src');
  $('after-clip').hidden = true;
  $('photo-name').textContent = name;
  setView('ready');
  $('restore').focus();
}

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
    const res = await fetch(b.dataset.src);                // same-origin sample photo
    loadPhoto(await res.blob(), b.dataset.src.split('/').pop());
  });
}
$('choose-other').addEventListener('click', () => { current = null; revokeUrls(); setView('empty'); });

let stream = null;
function stopCamera() { stream?.getTracks().forEach((t) => t.stop()); stream = null; $('camera-video').srcObject = null; }
$('camera-open').addEventListener('click', async () => {
  $('camera-error').hidden = true;
  setView('camera');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false });
    $('camera-video').srcObject = stream;
    await $('camera-video').play();
  } catch (e) {
    $('camera-error').textContent = e.name === 'NotAllowedError'
      ? 'Camera access is off for this site. Allow it in the browser settings, or choose a photo instead.'
      : "The camera couldn't start. Choose a photo instead.";
    $('camera-error').hidden = false;
  }
});
$('camera-cancel').addEventListener('click', () => { stopCamera(); setView('empty'); });
$('camera-capture').addEventListener('click', async () => {
  const v = $('camera-video');
  if (!v.videoWidth) return;
  const c = new OffscreenCanvas(v.videoWidth, v.videoHeight);
  c.getContext('2d').drawImage(v, 0, 0);
  stopCamera();                                            // stop tracks right after capture
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  loadPhoto(blob, `Camera ${new Date().toLocaleString()}.jpg`);
});

// ---------- restore ----------
function params() {
  return {
    scratches: $('opt-scratches').checked,
    denoise: $('opt-denoise').value,
    sharpen: Number($('opt-sharpen').value),
    enlarge: $('opt-enlarge').checked ? 2 : 1,
  };
}
$('opt-sharpen').addEventListener('input', (e) => { $('opt-sharpen-out').value = e.target.value; });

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

$('controls').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  showError('');
  setView('working');
  $('progress').value = 0;
  $('progress-text').textContent = document.body.dataset.engine === 'ready' ? 'Starting…' : 'Loading OpenCV…';
  const t0 = performance.now();
  try {
    const p = params();
    const img = imageDataFrom(current.bitmap, PAGE_MAX_SIDE);
    const res = await engine.restore(img, p, {
      onProgress: (stage, fraction) => { $('progress').value = fraction; $('progress-text').textContent = `${STAGES[stage] || stage}…`; },
    });
    $('progress').value = 1; $('progress-text').textContent = 'Saving…';
    // All encoding happens BEFORE the IndexedDB transaction opens.
    const restored = await encode(res.buffer, res.width, res.height, 'image/png');
    const thumb = await encode(res.buffer, res.width, res.height, 'image/jpeg', 0.8, 320);
    $('img-after').src = urlFor(restored);
    $('after-clip').hidden = false;
    $('download').href = $('img-after').src;
    $('download').download = current.name.replace(/\.[^.]+$/, '') + '-restored.png';
    showResultInfo(res, performance.now() - t0);
    setView('done');
    setCompare(50);
    const scan = {
      id: crypto.randomUUID(), name: current.name, createdAt: Date.now(), params: p,
      width: res.width, height: res.height, damaged: res.damaged, enlargeMethod: res.enlargeMethod, thumb,
    };
    await save(scan, { original: current.blob, restored });
  } catch (err) {
    if (err.name === 'AbortError') { setView('ready'); toast('Restore cancelled.'); return; }
    setView('ready');
    showError(`Restoring stopped: ${err.message} Try again, or turn off "Enlarge 2×" for very large photos.`);
  }
});
$('cancel').addEventListener('click', () => engine.cancel());

function showResultInfo(res, ms) {
  $('info-damage').textContent = res.damaged
    ? `Likely damaged (${res.scratchesPerMP.toFixed(1)} scratch marks per megapixel) — repaired by inpainting`
    : `No clear scratch damage found (${res.scratchesPerMP.toFixed(1)} per megapixel); dust specks still cleaned`;
  $('info-enlarge').textContent = {
    'fsrcnn-x2': '2× super resolution (FSRCNN neural network via OpenCV DNN)',
    'lanczos-x2': '2× Lanczos interpolation (not super resolution: the model was unavailable)',
    none: 'Off',
  }[res.enlargeMethod];
  $('info-size').textContent = `${res.width} × ${res.height} px`;
  $('info-time').textContent = `${(ms / 1000).toFixed(1)} s`;
}

function setCompare(v) {
  $('compare-range').value = v;
  $('after-clip').style.clipPath = `inset(0 0 0 ${v}%)`;
}
$('compare-range').addEventListener('input', (e) => setCompare(Number(e.target.value)));

// ---------- library ----------
async function save(scan, blobs) {
  try {
    await store.saveScan(db, scan, blobs);
    toast('Saved to Library');
    await renderLibrary();
  } catch (e) {
    showError(e.name === 'QuotaExceededError'
      ? 'Not enough storage to save this photo. Delete some photos from the Library, then try again.'
      : "Couldn't save to the Library. Close other tabs of this app and try again.");
  }
}

async function renderLibrary() {
  if (!db) return;
  const scans = await store.listScans(db);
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
    del.addEventListener('click', async () => { await store.deleteScan(db, s.id); toast('Deleted'); renderLibrary(); });
    li.append(open, meta, del);
    return li;
  }));
  $('library-count').textContent = scans.length ? `(${scans.length})` : '';
  $('library-empty').hidden = scans.length > 0;
  const est = await store.estimate();
  $('storage-usage').textContent = est ? `Using ${(est.usage / 1e6).toFixed(1)} MB of this browser's storage` : '';
}

async function openScan(s) {
  const [original, restored] = await Promise.all([store.getImage(db, s.id, 'original'), store.getImage(db, s.id, 'restored')]);
  if (!original || !restored) { showError('This photo is incomplete. Delete it and restore it again.'); return; }
  await loadPhoto(original, s.name);
  $('img-after').src = urlFor(restored);
  $('after-clip').hidden = false;
  $('download').href = $('img-after').src;
  $('download').download = s.name.replace(/\.[^.]+$/, '') + '-restored.png';
  $('info-damage').textContent = s.damaged ? 'Likely damaged — repaired by inpainting' : 'No clear scratch damage found';
  $('info-enlarge').textContent = s.enlargeMethod === 'fsrcnn-x2' ? '2× super resolution (FSRCNN)' : s.enlargeMethod === 'lanczos-x2' ? '2× Lanczos interpolation' : 'Off';
  $('info-size').textContent = `${s.width} × ${s.height} px`;
  $('info-time').textContent = new Date(s.createdAt).toLocaleString();
  setView('done');
  setCompare(50);
  $('stage').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

// ---------- reset app data ----------
$('reset').addEventListener('click', () => $('reset-dialog').showModal());
$('reset-dialog').addEventListener('close', async () => {
  if ($('reset-dialog').returnValue !== 'reset') return;
  banner('Deleting all app data…');
  try {
    await store.resetAppData({
      db,
      onBlocked: () => banner('Close the other tabs of Old Photo Restorer to finish resetting. This tab will reload by itself.'),
    });
    db = null;
    location.reload();
  } catch (e) {
    banner(`Couldn't reset: ${e.message}. Use your browser's "Clear site data" as a last resort.`);
  }
});

// ---------- start-up ----------
async function connect() {
  try {
    db = await store.openDB({
      onBlocked: () => banner('Close the other tabs of Old Photo Restorer to finish updating the library. This tab continues by itself.'),
      onVersionChange: () => {
        db = null;
        banner('The library was updated or reset in another tab. Reload this tab to keep using it.', { action: { label: 'Reload', run: () => location.reload() } });
      },
    });
    banner('');
    await renderLibrary();
  } catch (e) {
    banner(e.name === 'VersionError'
      ? 'This tab is older than the saved library. Reload to update the app.'
      : `The library couldn't be opened (${e.name}). If this keeps happening, use Reset app data.`,
    { action: { label: 'Reload', run: () => location.reload() } });
  }
}

setView('empty');
setEngineState({ state: 'loading' });
engine.start().catch(() => {});
connect();
window.__app = { engine };                                  // for tests and DevTools only (no data)
