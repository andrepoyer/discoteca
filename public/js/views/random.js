import { store, onItems, isAdmin } from '../store.js';
import { esc, num, pref, setPref, decadeLabel, relTime, daysSince, toast } from '../util.js';
import { t } from '../i18n.js';
import { openItem, setBrowseList } from '../router.js';
import { FILTERS, optionsFor } from './collection.js';
import { quickPlay } from './detail.js';

const USED = ['genre', 'style', 'decade', 'shelf', 'tag'];
const AGES = ['', '30', '90', '180', '365', 'never'];

let root = null;
let choice = pref('random', {});
let recent = [];
let current = null;
let unsubscribe = null;

// The owners' listening queue, oldest first.
const queued = () =>
  isAdmin() ? store.items.filter((it) => it.queuedAt).sort((a, b) => a.queuedAt.localeCompare(b.queuedAt)) : [];

function pool() {
  const fromQueue = choice.fromQueue && queued().length;
  return store.items.filter((it) => {
    if (fromQueue && !it.queuedAt) return false;
    for (const f of FILTERS) {
      if (!USED.includes(f.key)) continue;
      const v = choice[f.key];
      if (v && !f.values(it).includes(v)) return false;
    }
    const age = choice.age;
    if (age === 'never' && it.plays) return false;
    if (age && age !== 'never' && it.lastPlayed && daysSince(it.lastPlayed) < Number(age)) return false;
    return true;
  });
}

function filtersHtml() {
  const selects = FILTERS.filter((f) => USED.includes(f.key)).map((f) => {
    const opts = optionsFor(f);
    if (opts.length < 2) return '';
    const show = f.display || ((v) => v);
    const cur = choice[f.key] || '';
    return `
      <label class="filter ${cur ? 'active' : ''}">
        <span>${t(`filter.${f.key}`)}</span>
        <select data-choice="${f.key}">
          <option value="">${t('random.any')}</option>
          ${opts.map(([v, c]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(show(v))} (${c})</option>`).join('')}
        </select>
      </label>`;
  });
  const age = AGES.includes(choice.age) ? choice.age : '';
  selects.push(`
    <label class="filter ${age ? 'active' : ''}">
      <span>${t('random.notPlayedFor')}</span>
      <select data-choice="age">
        ${AGES.map((v) => `<option value="${v}" ${v === age ? 'selected' : ''}>${t(`random.age.${v || 'any'}`)}</option>`).join('')}
      </select>
    </label>`);
  if (queued().length) {
    selects.push(`<button type="button" class="toggle" data-from-queue aria-pressed="${!!choice.fromQueue}">${t('queue.fromQueue')}</button>`);
  }
  return selects.join('');
}

function queueHtml() {
  const list = queued();
  if (!list.length) return '';
  return `
    <section class="queue">
      <div class="section-head"><h3>${t('queue.title', { n: list.length })}</h3></div>
      <div class="shelf-row">
        ${list
          .map(
            (it) => `
          <button type="button" class="shelf-record" data-id="${it.id}" title="${esc(`${it.artist} — ${it.title}`)}">
            <span class="shelf-cover"><img src="${it.thumb}" alt="" loading="lazy" decoding="async"></span>
            <span class="shelf-title">${esc(it.title)}</span>
            <span class="shelf-artist">${esc(it.artist)}</span>
          </button>`,
          )
          .join('')}
      </div>
    </section>`;
}

function idleHtml() {
  const n = pool().length;
  return `
    <div class="stage-idle">
      <div class="big-disc" id="disc"></div>
      <button type="button" class="btn primary big" data-spin ${n ? '' : 'disabled'}>${t('random.spin')}</button>
      <p class="muted small" style="margin:0">${n ? t('random.inPool', { n: num(n) }) : t('random.noneMatch')}</p>
    </div>`;
}

function pickHtml(it, n) {
  const where = it.shelf
    ? `<p class="where">${t('random.isOn', { shelf: `<strong>${esc(it.shelf)}</strong>` })}${it.position ? ` · ${esc(it.position)}` : ''}</p>`
    : `<p class="where muted">${t('random.noShelf')}</p>`;
  const last = it.plays ? t('random.lastPlayed', { when: relTime(it.lastPlayed) }) : t('random.neverLogged');
  return `
    <div>
      <div class="pick">
        <div class="hero"><img src="${it.cover}" alt="${esc(t('detail.coverAlt', { title: it.title }))}"></div>
        <div>
          <p class="eyebrow">${esc(it.artist)}</p>
          <h2>${esc(it.title)}</h2>
          <p class="muted" style="margin:0">${esc([it.year, it.label, it.decade && decadeLabel(it.decade)].filter(Boolean).join(' · '))}</p>
          ${where}
          <p class="muted small" style="margin:12px 0 0">${last}</p>
          <div class="pick-actions">
            ${isAdmin() ? `<button type="button" class="btn primary big" data-listen>${t('random.listen')}</button>` : ''}
            <button type="button" class="btn big" data-spin>${t('random.another')}</button>
            <button type="button" class="btn ghost big" data-open>${t('random.details')}</button>
          </div>
        </div>
      </div>
      <p class="pool-info">${t('random.pickedFrom', { n: num(n) })}</p>
    </div>`;
}

function spin() {
  const candidates = pool();
  if (!candidates.length) {
    toast(t('random.noneMatch'));
    return;
  }
  // Avoid repeating the last picks when there are enough options.
  const fresh = candidates.filter((it) => !recent.includes(it.id));
  const from = fresh.length ? fresh : candidates;
  current = from[Math.floor(Math.random() * from.length)];
  recent = [current.id, ...recent].slice(0, Math.min(8, Math.floor(candidates.length / 2)));

  const stage = root.querySelector('#stage');
  stage.innerHTML = '<div class="stage-idle"><div class="big-disc spinning"></div></div>';
  const img = new Image();
  img.src = current.cover;
  setTimeout(() => {
    if (!root) return;
    stage.innerHTML = pickHtml(current, candidates.length);
  }, 650);
}

function render() {
  root.querySelector('#random-filters').innerHTML = filtersHtml();
  if (!current) root.querySelector('#stage').innerHTML = store.items.length ? idleHtml() : emptyHtml();
  root.querySelector('#queue').innerHTML = queueHtml();
  setBrowseList(queued().map((it) => it.id));
}

function emptyHtml() {
  return `
    <div class="stage-idle">
      <div class="big-disc"></div>
      <p class="muted" style="margin:0">${t(isAdmin() ? 'random.importFirst' : 'col.emptyPublic')}</p>
      ${isAdmin() ? `<a class="btn primary" href="#/sync">${t('random.goSync')}</a>` : ''}
    </div>`;
}

export const randomView = {
  mount(el) {
    root = el;
    current = null;
    el.innerHTML = `
      <section class="random">
        <header class="page-head">
          <h1>${t('random.title')}</h1>
          <p>${t('random.intro')}</p>
        </header>
        <div class="random-filters" id="random-filters"></div>
        <div class="stage" id="stage"></div>
        <div id="queue"></div>
      </section>`;
    render();

    el.addEventListener('change', (e) => {
      const key = e.target.dataset.choice;
      if (!key) return;
      choice[key] = e.target.value;
      setPref('random', choice);
      current = null;
      render();
    });

    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-from-queue]')) {
        choice.fromQueue = !choice.fromQueue;
        setPref('random', choice);
        current = null;
        render();
        return;
      }
      const queuedRecord = e.target.closest('.queue [data-id]');
      if (queuedRecord) {
        openItem(Number(queuedRecord.dataset.id));
        return;
      }
      if (e.target.closest('[data-spin]')) spin();
      else if (e.target.closest('[data-open]') && current) openItem(current.id);
      else if (e.target.closest('[data-listen]') && current) {
        const btn = e.target.closest('[data-listen]');
        btn.disabled = true;
        try {
          await quickPlay(current.id);
          btn.textContent = t('random.logged');
        } catch (err) {
          btn.disabled = false;
          toast(err.message);
        }
      }
    });

    unsubscribe = onItems(() => {
      if (!current) render();
      else {
        root.querySelector('#random-filters').innerHTML = filtersHtml();
        root.querySelector('#queue').innerHTML = queueHtml();
      }
    });
  },
  destroy() {
    unsubscribe?.();
    root = null;
  },
};
