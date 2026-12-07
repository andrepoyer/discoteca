import { store, replaceItem, folderName, folderShelf, fieldName, isAdmin, whenItemsLoaded } from '../store.js';
import { api, esc, num, fmtDate, relTime, toast, debounce, todayISO, artistNames } from '../util.js';
import { t, locale, currency } from '../i18n.js';
import { closeItem, replaceRoute, neighbors, swapItem, recordLink } from '../router.js';
import { isTV } from '../tv.js';
import { fetchItemDetail } from '../discogs.js';

let modal = null;
let openId = null;
let seq = 0;
let data = null;
let tags = [];
let save = null;
let returnFocus = null;

// While the record is open, the page behind it is inert: Tab and screen readers stay inside the dialog.
function setBackgroundInert(on) {
  for (const el of [document.querySelector('.topbar'), document.getElementById('view')]) {
    if (el) el.inert = on;
  }
}

function ensureModal() {
  if (modal) return;
  returnFocus = document.activeElement;
  modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-label="${esc(t('detail.dialogLabel'))}">
      <button type="button" class="modal-close" aria-label="${esc(t('detail.close'))}">×</button>
      <div class="detail-nav">
        <button type="button" class="round-btn" data-prev aria-label="${esc(t('detail.prev'))}" title="${esc(t('detail.prev'))}">‹</button>
        <button type="button" class="round-btn" data-next aria-label="${esc(t('detail.next'))}" title="${esc(t('detail.next'))}">›</button>
      </div>
      <div class="modal-body"></div>
    </div>`;
  document.body.appendChild(modal);
  document.body.classList.add('modal-open');
  setBackgroundInert(true);
  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-prev]')) return step(-1);
    if (e.target.closest('[data-next]')) return step(1);
    if (e.target === modal || e.target.closest('.modal-close')) closeItem();
  });
  // Swipe sideways on a phone to go to the next or previous record.
  let touch = null;
  modal.addEventListener('touchstart', (e) => {
    touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  modal.addEventListener('touchend', (e) => {
    if (!touch || e.target.closest('input, textarea, select, .tag-editor')) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) step(dx < 0 ? 1 : -1);
  });
  modal.querySelector('.modal-close').focus();
}

// Next or previous record in the list the detail was opened from (collection order, shelf...).
function step(dir) {
  if (!openId) return;
  const { prev, next } = neighbors(openId);
  const target = dir < 0 ? prev : next;
  if (target) swapItem(target);
}

function updateNav() {
  if (!modal) return;
  const { prev, next } = neighbors(openId);
  modal.querySelector('[data-prev]').disabled = !prev;
  modal.querySelector('[data-next]').disabled = !next;
  modal.querySelector('.detail-nav').hidden = !prev && !next;
}

function onKey(e) {
  const typing = e.target instanceof Element && e.target.matches('input, textarea, select');
  if (modal && !typing && !isTV && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (e.key === 'Escape' && modal && !typing) closeItem();
  if (e.key === 'Escape' && modal && typing) e.target.blur();
}
document.addEventListener('keydown', onKey);

export function showDetail(id) {
  if (openId === id && modal) return;
  save?.flush();
  openId = id;
  const mySeq = ++seq;
  ensureModal();
  const quick = store.byId.get(id);
  modal.querySelector('.modal-body').innerHTML = quick ? skeleton(quick) : '<div class="detail"><div class="skeleton"></div></div>';
  modal.querySelector('.modal-panel').scrollTop = 0;
  updateNav();
  // A shared link can open a record before the list (and its folders, used as shelves) has loaded.
  Promise.all([api(`/api/items/${id}`), whenItemsLoaded()])
    .then(async ([full]) => {
      // No tracks or credits yet: the browser fetches them from Discogs right now.
      if (full.detailMissing && isAdmin()) {
        try {
          full = await fetchItemDetail(id, full.releaseId);
        } catch (err) {
          full.detailError = err.message;
        }
      }
      if (mySeq !== seq || !modal) return;
      data = full;
      tags = [...full.tags];
      render();
    })
    .catch((err) => {
      if (mySeq !== seq || !modal) return;
      modal.querySelector('.modal-body').innerHTML = `<div class="detail"><div></div><div class="notice error">${esc(t('detail.openError', { msg: err.message }))}</div></div>`;
    });
}

export function hideDetail() {
  if (!modal) return;
  save?.flush();
  save = null;
  modal.remove();
  modal = null;
  setBackgroundInert(false);
  openId = null;
  data = null;
  document.body.classList.remove('modal-open');
  window.dispatchEvent(new Event('detail-closed'));
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}

function heroHtml(it) {
  return `<div class="hero"><img src="${it.cover}" alt="${esc(t('detail.coverAlt', { title: it.title }))}"></div>`;
}

function skeleton(it) {
  return `
    <div class="detail">
      <div class="detail-art"><div class="detail-art-sticky">${heroHtml(it)}</div></div>
      <div class="detail-info">
        <p class="eyebrow">${esc(it.artist)}</p>
        <h2 class="detail-title">${esc(it.title)}</h2>
        <p class="detail-sub">${esc([it.year, it.label].filter(Boolean).join(' · '))}</p>
        <div class="skeleton" style="width:60%;margin-top:24px"></div>
        <div class="skeleton" style="width:40%"></div>
        <div class="skeleton" style="width:75%"></div>
      </div>
    </div>`;
}

const filterLink = (key, value, cls = '') =>
  `<a class="chip ${cls}" href="#/collection?${key}=${encodeURIComponent(value)}" data-filter-link>${esc(value)}</a>`;

function stars(n) {
  if (!n) return `<span class="muted">${t('detail.noRating')}</span>`;
  return `<span style="color:var(--accent);letter-spacing:2px">${'★'.repeat(n)}</span><span class="muted" style="letter-spacing:2px">${'★'.repeat(5 - n)}</span>`;
}

const queueLabel = (it) => (it.queuedAt ? t('queue.inQueue') : t('queue.add'));

// Phone: the system share sheet. Elsewhere: copy the record's link.
async function shareRecord(it) {
  const url = recordLink(it.id);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: `${it.artist} — ${it.title}`, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast(t('detail.linkCopied'));
  } catch (err) {
    if (err?.name !== 'AbortError') toast(url);
  }
}

function playSummary(it) {
  if (!it.plays) return t('detail.neverPlayed');
  return t('detail.playedSummary', { n: it.plays, when: relTime(it.lastPlayed) });
}

function sideOf(position) {
  const m = String(position || '').match(/^([A-Z]{1,2})(?=\d|$|[.\-])/i);
  return m ? m[1].toUpperCase() : '';
}

function tracksHtml(tracklist = []) {
  if (!tracklist.length) return `<p class="muted">${t('detail.noTracks')}</p>`;
  const out = [];
  let lastSide = null;
  const hasSides = tracklist.some((tr) => sideOf(tr.position));
  const trackLine = (tr, cls = '') => {
    const by = tr.artists?.length ? ` <span class="muted">— ${esc(artistNames(tr.artists))}</span>` : '';
    const credits = tr.extraartists?.length
      ? `<span class="credit">${esc(tr.extraartists.map((a) => `${a.role}: ${a.anv || a.name}`).join(' · '))}</span>`
      : '';
    return `<li class="${cls}"><span class="pos">${esc(tr.position)}</span><span>${esc(tr.title)}${by}${credits}</span><span class="dur">${esc(tr.duration)}</span></li>`;
  };
  for (const tr of tracklist) {
    if (tr.type_ === 'heading') {
      out.push(`<li class="heading">${esc(tr.title)}</li>`);
      continue;
    }
    const side = hasSides ? sideOf(tr.position) : '';
    if (side && side !== lastSide) {
      out.push(`<li class="side">${esc(t('detail.side', { side }))}</li>`);
      lastSide = side;
    }
    out.push(trackLine(tr));
    for (const sub of tr.sub_tracks || []) out.push(trackLine(sub, 'sub'));
  }
  return `<ol class="tracks">${out.join('')}</ol>`;
}

function creditsHtml(list = []) {
  const byRole = new Map();
  for (const a of list) {
    const name = a.anv || a.name;
    const label = a.tracks ? `${esc(name)} <span class="muted">(${esc(a.tracks)})</span>` : esc(name);
    const role = a.role || t('detail.otherRole');
    if (!byRole.has(role)) byRole.set(role, []);
    byRole.get(role).push(label);
  }
  return `<dl class="kv">${[...byRole].map(([role, names]) => `<dt>${esc(role)}</dt><dd>${names.join(', ')}</dd>`).join('')}</dl>`;
}

function identifierName(type) {
  const key = `ident.${type}`;
  const name = t(key);
  return name === key ? type : name;
}

function identifiersHtml(list = []) {
  return `<dl class="kv">${list
    .map(
      (i) =>
        `<dt>${esc(identifierName(i.type))}${i.description ? ` <span class="muted">(${esc(i.description)})</span>` : ''}</dt><dd>${esc(i.value)}</dd>`,
    )
    .join('')}</dl>`;
}

function companiesHtml(list = []) {
  return `<dl class="kv">${list
    .map((c) => `<dt>${esc(c.role || t('detail.company'))}</dt><dd>${esc(c.name)}${c.catno ? ` <span class="muted">· ${esc(c.catno)}</span>` : ''}</dd>`)
    .join('')}</dl>`;
}

function videosHtml(list = []) {
  const dur = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');
  return `<ul class="videos">${list
    .map((v) => `<li><a href="${esc(v.uri)}" target="_blank" rel="noopener noreferrer">▶ ${esc(v.title)}<span class="dur">${dur(v.duration)}</span></a></li>`)
    .join('')}</ul>`;
}

function playsHtml(plays, canEdit = isAdmin()) {
  if (!plays.length) return `<p class="muted small" style="margin:0">${t('detail.noPlays')}</p>`;
  return `<ul class="plays">${plays
    .map(
      (p) => `
      <li>
        <span class="when">${fmtDate(p.playedAt, true)}</span>
        <span class="muted small">${relTime(p.playedAt)}</span>
        ${canEdit ? `<button type="button" class="icon-btn" data-del-play="${p.id}" aria-label="${esc(t('detail.deletePlay'))}" title="${esc(t('detail.delete'))}">×</button>` : ''}
      </li>`,
    )
    .join('')}</ul>`;
}

function distinct(getter) {
  return [...new Set(store.items.map(getter).filter(Boolean))].sort((a, b) => a.localeCompare(b, locale()));
}

function tagEditorHtml() {
  return `
    ${tags.map((tag) => `<span class="tag">${esc(tag)}<button type="button" data-remove-tag="${esc(tag)}" aria-label="${esc(t('mine.removeTag', { tag }))}">×</button></span>`).join('')}
    <input id="tag-input" list="tag-suggestions" placeholder="${esc(tags.length ? t('mine.tagMore') : t('mine.tagPlaceholder'))}" autocomplete="off" aria-label="${esc(t('mine.addTag'))}">`;
}

// The price shows the local way (12.50 or 12,50); the server understands both.
const priceValue = (p) =>
  p == null ? '' : Number(p).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

function mineHtml(it) {
  const options = (list) => list.map((v) => `<option value="${esc(v)}"></option>`).join('');
  const fromFolder = folderShelf(it.folderId);
  return `
    <section class="section mine" id="mine">
      <div class="section-head">
        <h3>${t('mine.title')}</h3>
        <span class="save-state" id="save-state"></span>
        <span class="spacer"></span>
        <button type="button" class="fav-btn" id="fav" aria-pressed="${it.favorite}">${it.favorite ? t('mine.favOn') : t('mine.favOff')}</button>
      </div>
      <form class="form-grid" id="mine-form" autocomplete="off">
        <div class="field">
          <label for="f-location">${t('mine.shelf')}</label>
          <input class="input" id="f-location" name="location" list="dl-locations" value="${esc(it.location || '')}" placeholder="${esc(fromFolder ? t('mine.shelfFromFolder', { folder: fromFolder }) : t('mine.shelfPlaceholder'))}">
        </div>
        <div class="field">
          <label for="f-position">${t('mine.position')}</label>
          <input class="input" id="f-position" name="position" value="${esc(it.position || '')}" placeholder="${esc(t('mine.positionPlaceholder'))}">
        </div>
        <div class="field">
          <label for="f-price">${t('mine.price', { currency: currency() })}</label>
          <input class="input" id="f-price" name="price" inputmode="decimal" value="${esc(priceValue(it.price))}" placeholder="${esc(priceValue(0))}">
        </div>
        <div class="field">
          <label for="f-purchasedAt">${t('mine.purchasedAt')}</label>
          <input class="input" id="f-purchasedAt" name="purchasedAt" type="date" value="${esc(it.purchasedAt || '')}">
        </div>
        <div class="field">
          <label for="f-purchasedWhere">${t('mine.purchasedWhere')}</label>
          <input class="input" id="f-purchasedWhere" name="purchasedWhere" list="dl-where" value="${esc(it.purchasedWhere || '')}" placeholder="${esc(t('mine.purchasedWherePlaceholder'))}">
        </div>
        <div class="field">
          <label for="f-cleanedAt">${t('mine.cleanedAt')}</label>
          <div class="inline">
            <input class="input" id="f-cleanedAt" name="cleanedAt" type="date" value="${esc(it.cleanedAt || '')}">
            <button type="button" class="btn" id="cleaned-today">${t('mine.today')}</button>
          </div>
        </div>
        <div class="field full">
          <span class="label">${t('mine.tags')}</span>
          <div class="tag-editor" id="tag-editor">${tagEditorHtml()}</div>
          <datalist id="tag-suggestions">${options([...new Set(store.items.flatMap((i) => i.tags))].sort((a, b) => a.localeCompare(b, locale())))}</datalist>
        </div>
        <div class="field full">
          <label for="f-notes">${t('mine.notes')}</label>
          <textarea class="input" id="f-notes" name="notes" placeholder="${esc(t('mine.notesPlaceholder'))}">${esc(it.myNotes || '')}</textarea>
        </div>
        <datalist id="dl-locations">${options(distinct((i) => i.shelf))}</datalist>
        <datalist id="dl-where">${options(distinct((i) => i.purchasedWhere))}</datalist>
      </form>
    </section>`;
}

function copyInfoHtml(it) {
  const shelf = it.location || folderShelf(it.folderId);
  const rows = [
    shelf && [t('mine.shelf'), esc(shelf)],
    it.position && [t('mine.position'), esc(it.position)],
    it.tags.length && [t('mine.tags'), `<span class="tags-row">${it.tags.map((tag) => filterLink('tag', tag)).join('')}</span>`],
    it.cleanedAt && [t('mine.cleanedAt'), fmtDate(it.cleanedAt)],
  ].filter(Boolean);
  if (!rows.length && !it.favorite) return '';
  return `
    <section class="section copy-info">
      <div class="section-head">
        <h3>${t('copy.title')}</h3>
        <span class="spacer"></span>
        ${it.favorite ? `<span class="fav-btn" aria-pressed="true">${t('mine.favOn')}</span>` : ''}
      </div>
      ${rows.length ? `<dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}
    </section>`;
}

function render() {
  const admin = isAdmin();
  const it = data;
  const d = it.detail || {};
  const sub = [it.year, d.country, it.label && `${it.label}${it.catno ? ` — ${it.catno}` : ''}`].filter(Boolean);
  const discogsUrl = d.uri || `https://www.discogs.com/release/${it.releaseId}`;
  const notes = Object.entries(it.notes || {});
  const comm = d.community;

  const facts = [
    [t('fact.format'), esc(it.format)],
    d.released && [t('fact.released'), esc(d.released)],
    it.added && [t('fact.added'), fmtDate(it.added)],
    store.folders.length > 2 && it.folderId != null && [t('fact.folder'), esc(folderName(it.folderId))],
    [t('fact.rating'), stars(it.rating)],
    ...notes.map(([fid, value]) => [esc(fieldName(fid)), esc(value)]),
    d.series?.length && [t('fact.series'), esc(d.series.map((s) => s.name + (s.catno ? ` (${s.catno})` : '')).join(', '))],
  ].filter(Boolean);

  modal.querySelector('.modal-body').innerHTML = `
    <div class="detail">
      <div class="detail-art">
        <div class="detail-art-sticky">
          ${heroHtml(it)}
          <div class="play-box">
            ${admin ? `<button type="button" class="btn primary big" data-play>${t('detail.playNow')}</button>` : ''}
            <p class="muted small" id="play-summary" style="margin:0;text-align:center">${playSummary(it)}</p>
            ${admin ? `<button type="button" class="btn" data-queue aria-pressed="${!!it.queuedAt}">${queueLabel(it)}</button>` : ''}
          </div>
          <div class="detail-links">
            <a class="btn ghost" href="${esc(discogsUrl)}" target="_blank" rel="noopener noreferrer">${t('detail.openDiscogs')}</a>
            <button type="button" class="btn ghost" data-share>${t('detail.share')}</button>
          </div>
        </div>
      </div>
      <div class="detail-info">
        <p class="eyebrow"><a href="#/collection?q=${encodeURIComponent(it.artist)}" data-filter-link>${esc(it.artist)}</a></p>
        <h2 class="detail-title">${esc(it.title)}</h2>
        <p class="detail-sub">${esc(sub.join(' · '))}</p>
        <div class="chips">
          ${it.genres.map((g) => filterLink('genre', g)).join('')}
          ${it.styles.map((s) => filterLink('style', s, 'style')).join('')}
        </div>
        <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>

        ${admin ? mineHtml(it) : copyInfoHtml(it)}

        ${it.detailError ? `<div class="notice error section">${esc(t('detail.tracksError', { msg: it.detailError }))}</div>` : ''}

        <section class="section">
          <div class="section-head"><h3>${t('detail.tracks')}</h3></div>
          ${it.detail ? tracksHtml(d.tracklist) : it.detailError ? '' : `<p class="muted">${t(admin ? 'detail.noDetails' : 'detail.notSynced')}</p>`}
        </section>

        <section class="section">
          <div class="section-head"><h3>${t('detail.plays')}</h3></div>
          <div id="plays">${playsHtml(it.playsList)}</div>
          ${admin ? `<div class="past-play">
            <input class="input" type="datetime-local" id="past-play-at" aria-label="${esc(t('detail.pastPlayLabel'))}">
            <button type="button" class="btn" data-past-play>${t('detail.pastPlayButton')}</button>
          </div>` : ''}
        </section>

        <div class="section">
          ${d.extraartists?.length ? `<details class="more"><summary>${t('detail.credits')}</summary><div class="more-body">${creditsHtml(d.extraartists)}</div></details>` : ''}
          ${d.identifiers?.length ? `<details class="more"><summary>${t('detail.identifiers')}</summary><div class="more-body">${identifiersHtml(d.identifiers)}</div></details>` : ''}
          ${d.companies?.length ? `<details class="more"><summary>${t('detail.companies')}</summary><div class="more-body">${companiesHtml(d.companies)}</div></details>` : ''}
          ${d.notes ? `<details class="more"><summary>${t('detail.releaseNotes')}</summary><div class="more-body"><p class="release-notes">${esc(d.notes)}</p></div></details>` : ''}
          ${d.videos?.length ? `<details class="more"><summary>${t('detail.videos', { n: d.videos.length })}</summary><div class="more-body">${videosHtml(d.videos)}</div></details>` : ''}
        </div>

        ${
          comm || d.num_for_sale
            ? `<section class="section">
                <div class="section-head"><h3>${t('detail.onDiscogs')}</h3></div>
                <div class="community">
                  ${comm ? `<span>${t('detail.have', { n: `<strong>${num(comm.have)}</strong>` })}</span>` : ''}
                  ${comm ? `<span>${t('detail.want', { n: `<strong>${num(comm.want)}</strong>` })}</span>` : ''}
                  ${comm?.rating?.count ? `<span>${t('detail.avgRating', { avg: `<strong>${comm.rating.average.toLocaleString(locale())}</strong>`, count: comm.rating.count })}</span>` : ''}
                  ${d.num_for_sale ? `<a href="https://www.discogs.com/sell/release/${it.releaseId}" target="_blank" rel="noopener noreferrer">${t('detail.forSale', { n: `<strong>${d.num_for_sale}</strong>` })}</a>` : ''}
                </div>
              </section>`
            : ''
        }
      </div>
    </div>`;

  if (admin) bindDetail();
  else bindLinks();
}

function followFilterLink(e) {
  const link = e.target.closest('[data-filter-link]');
  if (!link) return false;
  // The link swaps the collection filters and closes the modal in place of the current history entry.
  e.preventDefault();
  const [, query] = link.getAttribute('href').split('?');
  replaceRoute('collection', new URLSearchParams(query));
  return true;
}

function bindLinks() {
  modal.querySelector('.modal-body').addEventListener('click', (e) => {
    if (e.target.closest('[data-share]')) {
      shareRecord(data);
      return;
    }
    followFilterLink(e);
  });
}

function collect() {
  const f = modal.querySelector('#mine-form');
  const val = (name) => f.elements[name].value;
  return {
    location: val('location'),
    position: val('position'),
    price: val('price'),
    purchasedAt: val('purchasedAt'),
    purchasedWhere: val('purchasedWhere'),
    cleanedAt: val('cleanedAt'),
    notes: val('notes'),
    favorite: modal.querySelector('#fav').getAttribute('aria-pressed') === 'true',
    tags,
  };
}

function setSaveState(kind, msg = '') {
  const el = modal?.querySelector('#save-state');
  if (!el) return;
  el.className = `save-state ${kind}`;
  el.textContent = kind ? t(`save.${kind}`, { msg }) : '';
}

function bindDetail() {
  const id = openId;
  save = debounce(async () => {
    const payload = collect();
    setSaveState('saving');
    try {
      const item = await api(`/api/items/${id}`, { method: 'PUT', body: payload });
      replaceItem(item);
      if (openId === id) setSaveState('saved');
    } catch (err) {
      if (openId === id) setSaveState('error', err.message);
      else toast(t('save.errorToast', { msg: err.message }));
    }
  }, 600);

  const form = modal.querySelector('#mine-form');
  // Enter in a field must not submit (and reload) the page; everything saves as you type.
  form.addEventListener('submit', (e) => e.preventDefault());
  const changed = () => {
    setSaveState('pending');
    save();
  };
  form.addEventListener('input', (e) => {
    if (e.target.id !== 'tag-input') changed();
  });

  modal.querySelector('#fav').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    e.currentTarget.textContent = on ? t('mine.favOn') : t('mine.favOff');
    changed();
  });

  modal.querySelector('#cleaned-today').addEventListener('click', () => {
    form.elements.cleanedAt.value = todayISO();
    changed();
  });

  const editor = modal.querySelector('#tag-editor');
  const redrawTags = () => {
    editor.innerHTML = tagEditorHtml();
    bindTagInput();
    editor.querySelector('#tag-input').focus();
  };
  const addTag = (raw) => {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    let added = false;
    for (const tag of parts) {
      if (!tags.some((x) => x.toLowerCase() === tag.toLowerCase())) {
        tags.push(tag.slice(0, 40));
        added = true;
      }
    }
    if (added) changed();
    redrawTags();
  };
  const bindTagInput = () => {
    const input = editor.querySelector('#tag-input');
    input.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ',') && input.value.trim()) {
        e.preventDefault();
        addTag(input.value);
      } else if (e.key === 'Backspace' && !input.value && tags.length) {
        tags.pop();
        changed();
        redrawTags();
      }
    });
    input.addEventListener('change', () => {
      // Picking a suggestion from the list fires "change".
      if (input.value.trim()) addTag(input.value);
    });
    input.addEventListener('blur', () => {
      if (input.value.trim()) addTag(input.value);
    });
  };
  bindTagInput();
  editor.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove-tag]');
    if (rm) {
      tags = tags.filter((tag) => tag !== rm.dataset.removeTag);
      changed();
      redrawTags();
    } else if (e.target === editor) {
      editor.querySelector('#tag-input').focus();
    }
  });

  const body = modal.querySelector('.modal-body');
  body.addEventListener('click', async (e) => {
    if (e.target.closest('[data-play]')) {
      await registerPlay(id);
      return;
    }
    if (e.target.closest('[data-past-play]')) {
      const at = modal.querySelector('#past-play-at').value;
      if (!at) {
        toast(t('detail.pickDateFirst'));
        return;
      }
      await registerPlay(id, new Date(at).toISOString());
      modal.querySelector('#past-play-at').value = '';
      return;
    }
    if (e.target.closest('[data-share]')) {
      shareRecord(data);
      return;
    }
    const queueBtn = e.target.closest('[data-queue]');
    if (queueBtn) {
      const on = queueBtn.getAttribute('aria-pressed') !== 'true';
      queueBtn.disabled = true;
      try {
        const item = await api(`/api/items/${id}/queue`, { method: on ? 'POST' : 'DELETE' });
        replaceItem(item);
        if (data?.id === id) data.queuedAt = item.queuedAt;
        queueBtn.setAttribute('aria-pressed', String(!!item.queuedAt));
        queueBtn.textContent = queueLabel(item);
        toast(item.queuedAt ? t('queue.added') : t('queue.removed'));
      } catch (err) {
        toast(err.message);
      } finally {
        queueBtn.disabled = false;
      }
      return;
    }
    const del = e.target.closest('[data-del-play]');
    if (del) {
      try {
        const res = await api(`/api/plays/${del.dataset.delPlay}`, { method: 'DELETE' });
        applyPlays(res);
        // Deleted by mistake? Undo puts the same play back.
        const { removed } = res;
        toast(t('detail.playDeleted'), {
          action: {
            label: t('undo'),
            onClick: async () => {
              try {
                applyPlays(await api(`/api/items/${id}/plays`, { method: 'POST', body: removed }));
              } catch (err) {
                toast(err.message);
              }
            },
          },
        });
      } catch (err) {
        toast(err.message);
      }
      return;
    }
    followFilterLink(e);
  });
}

function applyPlays(res) {
  replaceItem(res.item);
  if (!modal || !data) return;
  data.queuedAt = res.item.queuedAt;
  const queueBtn = modal.querySelector('[data-queue]');
  if (queueBtn) {
    queueBtn.setAttribute('aria-pressed', String(!!res.item.queuedAt));
    queueBtn.textContent = queueLabel(res.item);
  }
  data.plays = res.item.plays;
  data.lastPlayed = res.item.lastPlayed;
  data.playsList = res.plays;
  modal.querySelector('#plays').innerHTML = playsHtml(res.plays);
  modal.querySelector('#play-summary').textContent = playSummary(res.item);
}

async function registerPlay(id, playedAt) {
  try {
    const res = await api(`/api/items/${id}/plays`, { method: 'POST', body: playedAt ? { playedAt } : {} });
    applyPlays(res);
    const hero = modal?.querySelector('.hero');
    if (hero && !playedAt) {
      hero.classList.add('spinning');
      setTimeout(() => hero.classList.remove('spinning'), 3200);
    }
    toast(playedAt ? t('detail.playLogged') : t('detail.enjoy'));
  } catch (err) {
    toast(err.message);
  }
}

export async function quickPlay(id) {
  const res = await api(`/api/items/${id}/plays`, { method: 'POST', body: {} });
  replaceItem(res.item);
  return res;
}
