// "Do I have this one?": read a record's barcode with the phone camera (or type it) and check
// the collection. Uses the browser's BarcodeDetector where available (Chrome/Edge on Android,
// macOS and ChromeOS); everywhere else the digits can be typed.
import { store } from './store.js';
import { esc } from './util.js';
import { t } from './i18n.js';
import { openItem } from './router.js';

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

// EAN-13 and UPC-A differ by a leading zero; compare without it.
const canon = (code) => String(code || '').replace(/\D/g, '').replace(/^0+/, '');

export function findByBarcode(code) {
  const want = canon(code);
  if (want.length < 6) return [];
  return store.items.filter((it) => it.barcodes.split(' ').some((b) => b && canon(b) === want));
}

let overlay = null;
let stream = null;
let timer = null;

function stopCamera() {
  clearTimeout(timer);
  timer = null;
  for (const track of stream?.getTracks() || []) track.stop();
  stream = null;
}

export function closeScanner() {
  stopCamera();
  overlay?.remove();
  overlay = null;
  document.removeEventListener('keydown', onKey);
}

function onKey(e) {
  if (e.key === 'Escape') closeScanner();
}

function showResult(code) {
  stopCamera();
  const found = findByBarcode(code);
  if (found.length === 1) {
    closeScanner();
    openItem(found[0].id);
    return;
  }
  const box = overlay.querySelector('.scan-result');
  const search = `https://www.discogs.com/search/?q=${encodeURIComponent(code)}&type=release`;
  box.innerHTML = found.length
    ? `<p><strong>${t('scan.many', { n: found.length })}</strong></p>
       <ul class="scan-list">${found.map((it) => `<li><button type="button" data-open="${it.id}">${esc(it.artist)} — ${esc(it.title)}</button></li>`).join('')}</ul>`
    : `<p><strong>${t('scan.notFound')}</strong></p>
       <p class="muted small">${t('scan.notFoundHint', { code: esc(code) })}</p>
       <a class="btn" href="${search}" target="_blank" rel="noopener noreferrer">${t('scan.searchDiscogs')}</a>`;
  box.hidden = false;
  overlay.querySelector('[data-again]').hidden = !('BarcodeDetector' in window);
}

async function startCamera() {
  const video = overlay.querySelector('video');
  const note = overlay.querySelector('.scan-note');
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
    note.textContent = t('scan.noCamera');
    overlay.querySelector('.scan-camera').hidden = true;
    overlay.querySelector('input').focus();
    return;
  }
  let detector;
  try {
    const supported = await window.BarcodeDetector.getSupportedFormats();
    detector = new window.BarcodeDetector({ formats: FORMATS.filter((f) => supported.includes(f)) });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    note.textContent = t('scan.cameraDenied');
    overlay.querySelector('.scan-camera').hidden = true;
    return;
  }
  if (!overlay) return stopCamera();
  overlay.querySelector('.scan-camera').hidden = false;
  overlay.querySelector('.scan-result').hidden = true;
  video.srcObject = stream;
  await video.play().catch(() => {});
  note.textContent = t('scan.pointCamera');
  const tick = async () => {
    if (!stream) return;
    try {
      const [hit] = await detector.detect(video);
      if (hit?.rawValue) {
        navigator.vibrate?.(60);
        showResult(hit.rawValue);
        return;
      }
    } catch {
      /* frame not ready yet */
    }
    timer = setTimeout(tick, 250);
  };
  tick();
}

export function openScanner() {
  if (overlay) return;
  overlay = document.createElement('div');
  overlay.className = 'scan';
  overlay.innerHTML = `
    <div class="scan-box" role="dialog" aria-modal="true" aria-label="${esc(t('scan.title'))}">
      <div class="section-head">
        <h3>${t('scan.title')}</h3>
        <span class="spacer"></span>
        <button type="button" class="modal-close" data-close aria-label="${esc(t('detail.close'))}">×</button>
      </div>
      <div class="scan-camera" hidden><video playsinline muted></video><span class="scan-frame"></span></div>
      <p class="scan-note muted small"></p>
      <form class="scan-manual">
        <input class="input" inputmode="numeric" autocomplete="off" placeholder="${esc(t('scan.typePlaceholder'))}" aria-label="${esc(t('scan.typeLabel'))}">
        <button class="btn" type="submit">${t('scan.check')}</button>
      </form>
      <div class="scan-result" hidden></div>
      <button type="button" class="btn ghost" data-again hidden>${t('scan.again')}</button>
    </div>`;
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('[data-close]')) closeScanner();
    const open = e.target.closest('[data-open]');
    if (open) {
      closeScanner();
      openItem(Number(open.dataset.open));
    }
    if (e.target.closest('[data-again]')) startCamera();
  });
  overlay.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = e.target.querySelector('input').value;
    if (code.replace(/\D/g, '').length >= 6) showResult(code.replace(/\D/g, ''));
  });
  startCamera();
}
