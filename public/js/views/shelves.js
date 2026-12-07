// Shelves: each shelf (your own, or the Discogs folder) as a row of covers, in position order,
// to find a record in the furniture. The record detail's arrows walk the same order.
import { store, onItems } from '../store.js';
import { esc, num } from '../util.js';
import { t, locale } from '../i18n.js';
import { openItem, setBrowseList } from '../router.js';

let root = null;
let unsubscribe = null;

const cmp = (a, b) => (a || '').localeCompare(b || '', locale(), { numeric: true, sensitivity: 'base' });

// Records with a position first, in position order; then by artist and year.
function byPlace(a, b) {
  if (!a.position !== !b.position) return a.position ? -1 : 1;
  return cmp(a.position, b.position) || cmp(a.artistSort, b.artistSort) || (a.year || 0) - (b.year || 0) || cmp(a.title, b.title);
}

function groups() {
  const map = new Map();
  for (const it of store.items) {
    const key = it.shelf || '';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(it);
  }
  // Shelves in natural order (Shelf 2 before Shelf 10); records without a shelf at the end.
  return [...map]
    .map(([name, items]) => [name, items.sort(byPlace)])
    .sort((a, b) => Number(!a[0]) - Number(!b[0]) || cmp(a[0], b[0]));
}

function recordHtml(it) {
  return `
    <button type="button" class="shelf-record" data-id="${it.id}" title="${esc(`${it.artist} — ${it.title}`)}">
      <span class="shelf-cover"><img src="${it.thumb}" alt="" loading="lazy" decoding="async">${it.position ? `<span class="shelf-pos">${esc(it.position)}</span>` : ''}</span>
      <span class="shelf-title">${esc(it.title)}</span>
      <span class="shelf-artist">${esc(it.artist)}</span>
    </button>`;
}

function render() {
  if (!root) return;
  if (!store.loaded) {
    root.innerHTML = '<div class="empty"><div class="empty-disc big-disc spinning" style="width:90px;height:90px"></div></div>';
    return;
  }
  if (!store.items.length) {
    root.innerHTML = `<div class="empty"><div class="empty-disc"></div><h2>${t('col.emptyPublic')}</h2></div>`;
    return;
  }
  const list = groups();
  setBrowseList(list.flatMap(([, items]) => items.map((it) => it.id)));
  const label = (name) => (name ? esc(name) : t('shelves.none'));
  root.innerHTML = `
    <header class="page-head">
      <h1>${t('shelves.title')}</h1>
      <p>${t('shelves.intro')}</p>
    </header>
    <nav class="shelf-jump" aria-label="${esc(t('shelves.jump'))}">
      ${list.map(([name, items], i) => `<button type="button" class="toggle" data-jump="${i}">${label(name)} <span class="muted">${num(items.length)}</span></button>`).join('')}
    </nav>
    ${list
      .map(
        ([name, items], i) => `
      <section class="shelf" id="shelf-${i}">
        <div class="shelf-head">
          <h2>${label(name)}</h2>
          <span class="muted small">${t('count.records', { n: items.length })}</span>
        </div>
        <div class="shelf-row">${items.map(recordHtml).join('')}</div>
      </section>`,
      )
      .join('')}`;
}

export const shelvesView = {
  mount(el) {
    root = el;
    render();
    el.addEventListener('click', (e) => {
      const jump = e.target.closest('[data-jump]');
      if (jump) {
        root.querySelector(`#shelf-${jump.dataset.jump}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const rec = e.target.closest('[data-id]');
      if (rec) openItem(Number(rec.dataset.id));
    });
    unsubscribe = onItems(() => {
      if (!document.body.classList.contains('modal-open')) render();
    });
    window.addEventListener('detail-closed', render);
  },
  destroy() {
    unsubscribe?.();
    window.removeEventListener('detail-closed', render);
    root = null;
  },
};
