// TV mode: the catalog on a television, driven by the remote (arrows, OK, Back).
// On when the address carries ?tv=1 (the Discoteca TV app opens it so) or the browser says it's a TV.
// Arrows move the focus to the nearest item in that direction, OK presses it, a <select> opens as a list the
// arrows can walk, and Back closes the record, goes back to the collection, and from there leaves the app.

import { closeItem, go, parseHash } from './router.js';

const TV_UA = /SMART-TV|Tizen|Web0S|WebOS|NetCast|HbbTV|AFT[A-Z]/i;
const KEY = { left: 37, up: 38, right: 39, down: 40, ok: 13, back: 10009, backLg: 461, esc: 27 };
const FOCUSABLE = 'a[href]:not([hidden]), button:not([disabled]):not([hidden]), select, summary, [tabindex="0"]';

function wanted() {
  const params = new URLSearchParams(location.search);
  if (params.get('tv') === '1') sessionStorage.setItem('tv', '1');
  if (params.get('tv') === '0') sessionStorage.removeItem('tv');
  return sessionStorage.getItem('tv') === '1' || TV_UA.test(navigator.userAgent);
}

export const isTV = wanted();

function visible(el) {
  if (el.closest('[hidden]')) return false;
  // Inside a closed <details> (the record's videos) only its summary shows; newer Chromes still give the rest a box.
  const shut = el.closest('details:not([open])');
  if (shut && !el.matches('summary')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

// Where the focus can go: inside the open record or picker only, else the whole page (text fields left out:
// a TV has no keyboard at hand, and Samsung's opens on focus).
function candidates() {
  const scope = document.querySelector('.tv-picker') || document.querySelector('.modal:not([hidden])') || document;
  return [...scope.querySelectorAll(FOCUSABLE)].filter((el) => !el.matches('input, textarea') && visible(el));
}

function center(r) {
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// The nearest item in the arrow's direction: distance along it, plus twice the sideways offset, so the row or
// column straight ahead wins over a closer one diagonally.
function nearest(from, dir) {
  const a = from.getBoundingClientRect(), ca = center(a);
  let best = null, bestScore = Infinity, close = null;
  for (const el of candidates()) {
    if (el === from) continue;
    // The record's close button stays at the top (sticky): reached only by Up with nothing else above.
    if (el.matches('.modal-close')) { close = el; continue; }
    const b = el.getBoundingClientRect(), cb = center(b);
    let along, side;
    if (dir === 'left') { along = a.left - b.right; side = Math.abs(ca.y - cb.y); if (cb.x >= ca.x - 1) continue; }
    if (dir === 'right') { along = b.left - a.right; side = Math.abs(ca.y - cb.y); if (cb.x <= ca.x + 1) continue; }
    if (dir === 'up') { along = a.top - b.bottom; side = Math.abs(ca.x - cb.x); if (cb.y >= ca.y - 1) continue; }
    if (dir === 'down') { along = b.top - a.bottom; side = Math.abs(ca.x - cb.x); if (cb.y <= ca.y + 1) continue; }
    const score = Math.max(0, along) + side * 2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  return best || (dir === 'up' ? close : null);
}

// The next item is more than a screen away: scroll toward it first, so the text in between can be read. Measured in
// the panel's own scroll px (offsetTop), which the zoom doesn't change, unlike getBoundingClientRect across it.
function farOff(el, panel) {
  let top = 0;
  for (let n = el; n && n !== panel; n = n.offsetParent) top += n.offsetTop;
  const view = panel.clientHeight, from = panel.scrollTop;
  return top > from + view * 1.1 || top + el.offsetHeight < from - view * 0.1;
}

function focus(el) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: el.closest('.grid, .table') ? 'center' : 'nearest', inline: 'nearest', behavior: 'smooth' });
}

/** The first record of the collection, else the first thing that can take the focus. */
function home() {
  const list = candidates();
  return list.find((el) => el.matches('.card, tr[data-id]')) || list.find((el) => !el.closest('.topbar')) || list[0];
}

// MARK: - A <select> as a list on the screen

let picker = null;

function openPicker(select) {
  const box = document.createElement('div');
  box.className = 'tv-picker';
  const label = select.closest('label')?.textContent?.trim() || select.getAttribute('aria-label') || '';
  box.innerHTML = `<div class="tv-picker-box"><div class="tv-picker-title"></div><div class="tv-picker-list"></div></div>`;
  box.querySelector('.tv-picker-title').textContent = label.split('\n')[0];
  const list = box.querySelector('.tv-picker-list');
  [...select.options].forEach((opt, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = opt.textContent;
    if (opt.selected) b.classList.add('on');
    b.addEventListener('click', () => {
      select.selectedIndex = i;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      closePicker(select);
    });
    list.appendChild(b);
  });
  document.body.appendChild(box);
  picker = { box, select };
  focus(list.querySelector('.on') || list.firstChild);
}

function closePicker(back) {
  if (!picker) return;
  picker.box.remove();
  const { select } = picker;
  picker = null;
  // A pick redraws the filters: the focus goes back to the new select of the same filter.
  setTimeout(() => {
    const again = select.isConnected
      ? select
      : (select.dataset.filter && document.querySelector(`select[data-filter="${select.dataset.filter}"]`))
        || (select.id && document.getElementById(select.id));
    focus(back?.isConnected ? back : again || home());
  }, 60);
}

// MARK: - Keys

let touched = false;   // once the remote is used, nothing takes the focus by itself

function onKey(e) {
  touched = true;
  const k = e.keyCode;
  const dir = k === KEY.left ? 'left' : k === KEY.right ? 'right' : k === KEY.up ? 'up' : k === KEY.down ? 'down' : '';
  const active = document.activeElement;

  if (dir) {
    e.preventDefault();
    const from = active && active !== document.body && visible(active) && candidates().includes(active) ? active : null;
    const next = from ? nearest(from, dir) : home();
    // In the record, up/down with nothing more to focus that way scroll the text (tracklist, notes) instead.
    const panel = document.querySelector('.modal:not([hidden]) .modal-panel');
    if (panel && !picker && (dir === 'up' || dir === 'down') && (!next || farOff(next, panel))) {
      const room = dir === 'down' ? panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1 : panel.scrollTop > 0;
      if (room) {
        panel.scrollBy({ top: (dir === 'down' ? 1 : -1) * panel.clientHeight * 0.45, behavior: 'smooth' });
        return;
      }
    }
    focus(next || from);
    return;
  }

  if (k === KEY.ok && active?.matches('select')) {
    e.preventDefault();
    openPicker(active);
    return;
  }

  if (k === KEY.back || k === KEY.backLg || (k === KEY.esc && !picker)) {
    e.preventDefault();
    e.stopPropagation();
    if (picker) { closePicker(); return; }
    if (document.body.classList.contains('modal-open')) { closeItem(); return; }
    if (parseHash().route !== 'collection') { go('collection'); return; }
    // At the collection: leave. The TV app's own page is one step back, and closes the app.
    if (history.length > 1) history.back();
    else window.close();
  }
  if (k === KEY.esc && picker) { e.preventDefault(); closePicker(); }
}

// The screen in page px. The zoom multiplies vh as well, so the CSS sizes what must fit the screen with these.
function measure() {
  const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  document.documentElement.style.setProperty('--tv-w', `${innerWidth / zoom}px`);
  document.documentElement.style.setProperty('--tv-h', `${innerHeight / zoom}px`);
}

if (isTV) {
  document.documentElement.classList.add('tv');
  measure();
  addEventListener('resize', measure);
  // Capture: before the page's own Escape handlers, so Back does one thing at a time.
  document.addEventListener('keydown', onKey, true);
  // The first record takes the focus as soon as the collection draws it, so the remote works at once.
  const settle = setInterval(() => {
    const first = document.querySelector('.card, tr[data-id]');
    if (touched) { clearInterval(settle); return; }
    if (first && (document.activeElement === document.body || !document.activeElement)) {
      focus(first);
      clearInterval(settle);
    }
  }, 300);
  setTimeout(() => clearInterval(settle), 20000);
}
