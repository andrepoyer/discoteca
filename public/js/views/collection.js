import { store, onItems, onStatus, folderName, startSync, isAdmin } from '../store.js';
import { esc, norm, num, debounce, pref, setPref, decadeLabel, searchIcon } from '../util.js';
import { t, locale } from '../i18n.js';
import { replaceParams, openItem, setBrowseList } from '../router.js';
import { openScanner } from '../scanner.js';

const cameraIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M16 8v8"/></svg>`;

const cmp = (a, b) => (a || '').localeCompare(b || '', locale(), { numeric: true, sensitivity: 'base' });
const byArtist = (a, b) => cmp(a.artistSort, b.artistSort) || (a.year || 9999) - (b.year || 9999) || cmp(a.title, b.title);
const isoDesc = (a, b) => (a < b ? 1 : a > b ? -1 : 0);

export const SORTS = {
  recent: { fn: (a, b) => isoDesc(a.added || '', b.added || '') },
  artist: { fn: byArtist },
  title: { fn: (a, b) => cmp(a.title, b.title) || byArtist(a, b) },
  oldest: { fn: (a, b) => (a.year || 9999) - (b.year || 9999) || byArtist(a, b) },
  newest: { fn: (a, b) => (b.year || 0) - (a.year || 0) || byArtist(a, b) },
  played: { fn: (a, b) => b.plays - a.plays || isoDesc(a.lastPlayed || '', b.lastPlayed || '') },
  forgotten: { fn: (a, b) => -isoDesc(a.lastPlayed || '', b.lastPlayed || '') || byArtist(a, b) },
  shelf: {
    fn: (a, b) => {
      if (!a.shelf !== !b.shelf) return a.shelf ? -1 : 1;
      return cmp(a.shelf, b.shelf) || cmp(a.position, b.position) || byArtist(a, b);
    },
  },
  rating: { fn: (a, b) => b.rating - a.rating || byArtist(a, b) },
};

// Filters live in the URL (#/collection?genre=Jazz), so every view can link to a filtered list.
export const FILTERS = [
  { key: 'genre', values: (it) => it.genres },
  { key: 'style', values: (it) => it.styles },
  { key: 'decade', values: (it) => (it.decade ? [String(it.decade)] : []), display: decadeLabel, byValue: true },
  { key: 'format', values: (it) => it.formatTags },
  { key: 'shelf', values: (it) => (it.shelf ? [it.shelf] : []), byValue: true },
  { key: 'tag', values: (it) => it.tags },
  { key: 'country', values: (it) => (it.country ? [it.country] : []) },
  { key: 'folder', values: (it) => (it.folderId != null ? [String(it.folderId)] : []), display: folderName },
];

const TOGGLES = [
  { key: 'favorites', test: (it) => it.favorite },
  { key: 'unplayed', test: (it) => !it.plays },
  { key: 'noshelf', test: (it) => !it.shelf },
  { key: 'queued', test: (it) => it.queuedAt, admin: true },
];

// Toggles a visitor can use (the queue belongs to the owners).
const visibleToggles = () => TOGGLES.filter((tg) => !tg.admin || isAdmin());

// When the search matched a track (not the artist or title), the card says which one.
function trackMatch(it, words) {
  if (!words.length || !it.searchText) return '';
  const head = norm(`${it.artist} ${it.title}`);
  if (words.every((w) => head.includes(w))) return '';
  return it.searchText.split(' · ').find((track) => {
    const n = norm(track);
    return words.every((w) => n.includes(w) || head.includes(w));
  }) || '';
}

export function optionsFor(filter, items = store.items) {
  const counts = new Map();
  for (const it of items) for (const v of filter.values(it)) counts.set(v, (counts.get(v) || 0) + 1);
  const entries = [...counts];
  entries.sort(filter.byValue ? (a, b) => cmp(a[0], b[0]) : (a, b) => b[1] - a[1] || cmp(a[0], b[0]));
  return entries;
}

let root = null;
let state = null;
let lastParams = '';
let unsubscribe = null;
let dirty = false;

function fromParams(params) {
  const sort = params.get('sort');
  const savedSort = pref('sort', 'recent');
  const savedMode = pref('mode', 'grid');
  return {
    q: params.get('q') || '',
    sort: SORTS[sort] ? sort : SORTS[savedSort] ? savedSort : 'recent',
    filters: Object.fromEntries(FILTERS.map((f) => [f.key, params.get(f.key) || ''])),
    toggles: new Set(TOGGLES.filter((tg) => params.get(tg.key) === '1').map((tg) => tg.key)),
    mode: savedMode === 'list' ? 'list' : 'grid',
  };
}

function toParams() {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  for (const f of FILTERS) if (state.filters[f.key]) p.set(f.key, state.filters[f.key]);
  for (const tg of TOGGLES) if (state.toggles.has(tg.key)) p.set(tg.key, '1');
  if (state.sort !== 'recent') p.set('sort', state.sort);
  return p;
}

function commit() {
  const p = toParams();
  lastParams = p.toString();
  replaceParams(p);
  renderFilters();
  renderResults();
}

function filtered() {
  const words = norm(state.q).split(/\s+/).filter(Boolean);
  const list = store.items.filter((it) => {
    for (const f of FILTERS) {
      const v = state.filters[f.key];
      if (v && !f.values(it).includes(v)) return false;
    }
    for (const tg of visibleToggles()) if (state.toggles.has(tg.key) && !tg.test(it)) return false;
    return words.every((w) => it._search.includes(w));
  });
  return list.sort(SORTS[state.sort].fn);
}

function shell() {
  return `
  <section class="collection">
    <div class="toolbar">
      <label class="search">
        <span class="sr-only">${t('col.searchLabel')}</span>
        ${searchIcon}
        <input id="q" class="input" type="search" autocomplete="off" placeholder="${esc(t('col.searchPlaceholder'))}" value="${esc(state.q)}">
      </label>
      <button type="button" class="btn scan-btn" data-scan title="${esc(t('scan.title'))}" aria-label="${esc(t('scan.title'))}">${cameraIcon}<span>${t('scan.button')}</span></button>
      <select id="sort" class="input" aria-label="${esc(t('col.sortLabel'))}">
        ${Object.keys(SORTS).map((k) => `<option value="${k}" ${k === state.sort ? 'selected' : ''}>${esc(t(`sort.${k}`))}</option>`).join('')}
      </select>
      <div class="seg" role="group" aria-label="${esc(t('col.viewLabel'))}">
        <button type="button" data-mode="grid" aria-pressed="${state.mode === 'grid'}">${t('col.grid')}</button>
        <button type="button" data-mode="list" aria-pressed="${state.mode === 'list'}">${t('col.list')}</button>
      </div>
    </div>
    <div id="filters" class="filters"></div>
    <div id="count" class="result-meta"></div>
    <div id="results"></div>
  </section>`;
}

function renderFilters() {
  const el = root.querySelector('#filters');
  if (!store.items.length) {
    el.innerHTML = '';
    return;
  }
  const selects = FILTERS.map((f) => {
    const current = state.filters[f.key];
    const opts = optionsFor(f);
    if (current && !opts.some(([v]) => v === current)) opts.unshift([current, 0]);
    if (opts.length < 2 && !current) return '';
    const show = f.display || ((v) => v);
    return `
      <label class="filter ${current ? 'active' : ''}">
        <span>${t(`filter.${f.key}`)}</span>
        <select data-filter="${f.key}">
          <option value="">${t('filter.all')}</option>
          ${opts.map(([v, c]) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(show(v))} (${c})</option>`).join('')}
        </select>
      </label>`;
  }).join('');
  const toggles = visibleToggles().map(
    (tg) =>
      `<button type="button" class="toggle" data-toggle="${tg.key}" aria-pressed="${state.toggles.has(tg.key)}">${t(`toggle.${tg.key}`)}</button>`,
  ).join('');
  const active = state.q || state.toggles.size || Object.values(state.filters).some(Boolean);
  el.innerHTML = selects + toggles + (active ? `<button type="button" class="clear-filters" data-clear>${t('col.clearFilters')}</button>` : '');
}

function emptyCollection() {
  const status = store.status;
  if (!isAdmin()) {
    return `
      <div class="empty">
        <div class="empty-disc"></div>
        <h2>${t('col.emptyPublic')}</h2>
      </div>`;
  }
  if (!status?.configured) {
    return `
      <div class="empty">
        <div class="empty-disc"></div>
        <h2>${t('col.setupTitle')}</h2>
        <p>${t('col.setupText')}</p>
        <a class="btn primary big" href="#/sync">${t('col.setupButton')}</a>
      </div>`;
  }
  const running = status.sync?.running;
  return `
    <div class="empty">
      <div class="empty-disc ${running ? 'big-disc spinning' : ''}" style="${running ? 'width:120px;height:120px' : ''}"></div>
      <h2>${running ? t('col.importing') : t('col.emptyTitle')}</h2>
      <p>${running ? esc(syncMessage(status.sync)) : status.username ? t('col.emptyTextUser', { user: `<strong>${esc(status.username)}</strong>` }) : t('col.emptyText')}</p>
      ${running ? '' : `<button type="button" class="btn primary big" data-start-sync>${t('col.importButton')}</button>`}
    </div>`;
}

// The sync step message, built here so it follows the app language.
export function syncMessage(s) {
  switch (s?.phase) {
    case 'account':
      return t('sync.msg.account');
    case 'folders':
      return t('sync.msg.folders');
    case 'collection':
      return s.pages ? t('sync.msg.page', { page: (s.page || 0) + 1, pages: s.pages }) : t('sync.msg.collection');
    case 'value':
      return t('sync.msg.value');
    case 'details':
      return t('sync.msg.details', { done: s.detailsDone || 0, total: s.detailsTotal || 0 });
    case 'done':
      return t('sync.msg.done');
    default:
      return '';
  }
}

function cardHtml(it, words = []) {
  const track = trackMatch(it, words);
  const meta = [];
  if (it.favorite) meta.push(`<span class="fav" title="${esc(t('card.favorite'))}">★</span>`);
  if (it.year) meta.push(`<span>${it.year}</span>`);
  if (it.plays) meta.push(`<span title="${esc(t('card.plays'))}">▶ ${it.plays}</span>`);
  if (it.shelf) meta.push(`<span class="loc" title="${esc(t('card.shelf'))}">${esc(it.shelf)}${it.position ? ` · ${esc(it.position)}` : ''}</span>`);
  return `
    <button class="card" type="button" data-id="${it.id}">
      <span class="cover-wrap"><img src="${it.cover}" alt="" loading="lazy" decoding="async"></span>
      <span class="card-text">
        <span class="card-title">${esc(it.title)}</span>
        <span class="card-artist">${esc(it.artist)}</span>
        ${track ? `<span class="card-track">♪ ${esc(track)}</span>` : ''}
        <span class="card-meta">${meta.join('')}</span>
      </span>
    </button>`;
}

function rowHtml(it, words = []) {
  const track = trackMatch(it, words);
  return `
    <tr data-id="${it.id}" tabindex="0">
      <td><img class="thumb" src="${it.cover}" alt="" loading="lazy" decoding="async"></td>
      <td>${esc(it.artist)}</td>
      <td class="t-title">${it.favorite ? '<span style="color:var(--accent)">★</span> ' : ''}${esc(it.title)}${track ? `<span class="card-track">♪ ${esc(track)}</span>` : ''}</td>
      <td class="num">${it.year || ''}</td>
      <td class="hide-sm">${esc(it.label || '')}${it.catno ? ` <span class="muted">· ${esc(it.catno)}</span>` : ''}</td>
      <td class="hide-sm">${esc(it.shelf || '')}${it.position ? ` <span class="muted">· ${esc(it.position)}</span>` : ''}</td>
      <td class="num hide-sm">${it.plays || ''}</td>
    </tr>`;
}

function renderResults() {
  if (document.body.classList.contains('modal-open')) {
    dirty = true;
    return;
  }
  dirty = false;
  const results = root.querySelector('#results');
  const count = root.querySelector('#count');

  if (!store.loaded) {
    count.textContent = '';
    results.innerHTML = '<div class="empty"><div class="empty-disc big-disc spinning" style="width:90px;height:90px"></div></div>';
    return;
  }
  if (!store.items.length) {
    count.textContent = '';
    results.innerHTML = emptyCollection();
    return;
  }

  const list = filtered();
  const words = norm(state.q).split(/s+/).filter(Boolean);
  // Arrows in the record detail walk this same list, in this order.
  setBrowseList(list.map((it) => it.id));
  const total = store.items.length;
  count.textContent =
    list.length === total ? t('count.records', { n: total }) : t('count.recordsOf', { n: list.length, total: num(total) });

  if (!list.length) {
    results.innerHTML = `
      <div class="empty">
        <h2>${t('col.noMatchTitle')}</h2>
        <p>${t('col.noMatchText')}</p>
        <button type="button" class="btn" data-clear>${t('col.clearFilters')}</button>
      </div>`;
    return;
  }

  results.innerHTML =
    state.mode === 'list'
      ? `<table class="table">
          <thead><tr><th></th><th>${t('col.th.artist')}</th><th>${t('col.th.title')}</th><th class="num">${t('col.th.year')}</th><th class="hide-sm">${t('col.th.label')}</th><th class="hide-sm">${t('col.th.shelf')}</th><th class="num hide-sm">${t('col.th.plays')}</th></tr></thead>
          <tbody>${list.map((it) => rowHtml(it, words)).join('')}</tbody>
        </table>`
      : `<div class="grid">${list.map((it) => cardHtml(it, words)).join('')}</div>`;
}

function clearAll() {
  state.q = '';
  state.toggles.clear();
  for (const k of Object.keys(state.filters)) state.filters[k] = '';
  root.querySelector('#q').value = '';
  commit();
}

function bind() {
  const onSearch = debounce(() => commit(), 140);
  root.querySelector('#q').addEventListener('input', (e) => {
    state.q = e.target.value;
    onSearch();
  });

  root.querySelector('#sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    setPref('sort', state.sort);
    commit();
  });

  root.querySelector('.seg').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    state.mode = btn.dataset.mode;
    setPref('mode', state.mode);
    root.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    renderResults();
  });

  root.querySelector('#filters').addEventListener('change', (e) => {
    const key = e.target.dataset.filter;
    if (!key) return;
    state.filters[key] = e.target.value;
    commit();
  });

  root.addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-toggle]');
    if (toggle) {
      const key = toggle.dataset.toggle;
      if (state.toggles.has(key)) state.toggles.delete(key);
      else state.toggles.add(key);
      commit();
      return;
    }
    if (e.target.closest('[data-clear]')) {
      clearAll();
      return;
    }
    if (e.target.closest('[data-scan]')) {
      openScanner();
      return;
    }
    if (e.target.closest('[data-start-sync]')) {
      startSync().catch((err) => alert(err.message));
      return;
    }
    const item = e.target.closest('[data-id]');
    if (item) openItem(Number(item.dataset.id));
  });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('tr[data-id]')) openItem(Number(e.target.dataset.id));
  });
}

function onDetailClosed() {
  if (dirty) {
    renderFilters();
    renderResults();
  }
}

export const collectionView = {
  mount(el, params) {
    root = el;
    state = fromParams(params);
    lastParams = toParams().toString();
    el.innerHTML = shell();
    bind();
    renderFilters();
    renderResults();
    const offItems = onItems(() => {
      renderFilters();
      renderResults();
    });
    // While the collection is empty, the screen shows the import progress.
    const offStatus = onStatus(() => {
      if (!store.items.length) renderResults();
    });
    unsubscribe = () => {
      offItems();
      offStatus();
    };
    window.addEventListener('detail-closed', onDetailClosed);
  },
  update(params) {
    // Compare the normalized state to ignore URL changes that change nothing.
    const prev = state;
    state = fromParams(params);
    const key = toParams().toString();
    if (key === lastParams) {
      state = prev;
      return;
    }
    lastParams = key;
    root.querySelector('#q').value = state.q;
    root.querySelector('#sort').value = state.sort;
    renderFilters();
    renderResults();
    window.scrollTo(0, 0);
  },
  destroy() {
    unsubscribe?.();
    window.removeEventListener('detail-closed', onDetailClosed);
    root = null;
  },
};
