import { store, onItems } from '../store.js';
import { api, esc, num, money, discogsMoney, decadeLabel, relTime, daysSince } from '../util.js';
import { t, locale } from '../i18n.js';
import { openItem } from '../router.js';

let root = null;
let plays = null;
let unsubscribe = [];

function count(getValues) {
  const m = new Map();
  for (const it of store.items) {
    for (const v of getValues(it)) if (v != null && v !== '') m.set(v, (m.get(v) || 0) + 1);
  }
  return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), locale()));
}

function kpi(label, value, note = '', extra = '') {
  return `<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div>${note ? `<div class="kpi-note">${note}</div>` : ''}${extra}</div>`;
}

function bars(title, entries, { key, display = (v) => v, limit = 10, hint = '', open = false } = {}) {
  if (!entries.length) return '';
  const max = Math.max(...entries.map((e) => e[1]), 1);
  const rows = entries.slice(0, limit).map(([v, c, id]) => {
    const inner = `<span class="bar-label">${esc(display(v))}</span><span class="bar-track"><span class="bar-fill" style="width:${((c / max) * 100).toFixed(1)}%"></span></span><span class="bar-count">${c}</span>`;
    if (open) return `<li><button type="button" class="bar-row" data-open="${id}">${inner}</button></li>`;
    if (key) return `<li><a class="bar-row" href="#/collection?${key}=${encodeURIComponent(v)}">${inner}</a></li>`;
    return `<li><div class="bar-row">${inner}</div></li>`;
  });
  const more = entries.length > limit ? `<p class="more-note">${t('stats.more', { n: entries.length - limit })}</p>` : '';
  return `<section class="stat-card"><h3>${title}</h3>${hint ? `<p class="hint">${hint}</p>` : ''}<ul class="bars">${rows.join('')}</ul>${more}</section>`;
}

function monthsHtml() {
  if (!plays?.byMonth?.length) return '';
  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const byMonth = new Map(plays.byMonth.map((m) => [m.month, m.count]));
  const max = Math.max(1, ...months.map((m) => byMonth.get(m) || 0));
  const name = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString(locale(), { month: 'short' }).replace('.', '');
  return `
    <section class="stat-card">
      <h3>${t('stats.playsByMonth')}</h3>
      <div class="months">
        ${months
          .map((m) => {
            const c = byMonth.get(m) || 0;
            return `<div class="month" title="${esc(t('stats.monthTitle', { n: c, month: name(m) }))}"><span class="m-count">${c || ''}</span><span class="col" style="height:${(c / max) * 80}%"></span><span class="m-label">${name(m)}</span></div>`;
          })
          .join('')}
      </div>
    </section>`;
}

// ---------- Listening numbers (from every play, in this device's time zone) ----------

const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function listening() {
  const every = (plays?.all || []).map(([itemId, at]) => [itemId, new Date(at)]).filter(([, d]) => !Number.isNaN(d.getTime()));
  const days = new Set(every.map(([, d]) => localDay(d)));

  // Current streak: consecutive days up to today (or yesterday, if nothing was played yet today).
  let current = 0;
  const cursor = new Date();
  if (!days.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(localDay(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  // Longest streak ever.
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const day of [...days].sort()) {
    const d = new Date(`${day}T12:00:00`);
    run = prev && (d - prev) / 86400000 < 1.5 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }

  const weekday = Array(7).fill(0);
  const genres = new Map();
  for (const [itemId, d] of every) {
    weekday[d.getDay()]++;
    for (const g of store.byId.get(itemId)?.genres || []) genres.set(g, (genres.get(g) || 0) + 1);
  }
  const dayName = (i) => new Date(2024, 0, 7 + i).toLocaleDateString(locale(), { weekday: 'short' }).replace('.', '');
  return {
    current,
    longest,
    weekday: weekday.map((n, i) => [dayName(i), n]),
    genres: [...genres].sort((a, b) => b[1] - a[1]),
    total: every.length,
  };
}

// Records played before but not for the longest time.
function forgottenHtml() {
  const list = store.items.filter((i) => i.lastPlayed).sort((a, b) => a.lastPlayed.localeCompare(b.lastPlayed)).slice(0, 10);
  if (!list.length) return '';
  const yearAgo = store.items.filter((i) => i.lastPlayed && daysSince(i.lastPlayed) >= 365).length;
  return `
    <section class="stat-card">
      <h3>${t('stats.forgotten')}</h3>
      ${yearAgo ? `<p class="hint">${t('stats.forgottenYear', { n: yearAgo })}</p>` : ''}
      <ul class="recent">
        ${list
          .map(
            (it) => `
            <li><button type="button" data-open="${it.id}">
              <img src="${it.thumb}" alt="" loading="lazy">
              <span class="r-title">${esc(it.title)} <span>· ${esc(it.artist)}</span></span>
              <span class="r-when">${relTime(it.lastPlayed)}</span>
            </button></li>`,
          )
          .join('')}
      </ul>
    </section>`;
}

function recentHtml() {
  if (!plays?.recent?.length) return '';
  return `
    <section class="stat-card">
      <h3>${t('stats.recentlyPlayed')}</h3>
      <ul class="recent">
        ${plays.recent
          .map(
            (p) => `
            <li><button type="button" data-open="${p.itemId}">
              <img src="/covers/${p.releaseId}" alt="" loading="lazy">
              <span class="r-title">${esc(p.title)} <span>· ${esc(p.artist)}</span></span>
              <span class="r-when">${relTime(p.playedAt)}</span>
            </button></li>`,
          )
          .join('')}
      </ul>
    </section>`;
}

function render() {
  if (!root) return;
  const items = store.items;
  if (!store.loaded) {
    root.innerHTML = '<div class="empty"><div class="empty-disc big-disc spinning" style="width:90px;height:90px"></div></div>';
    return;
  }
  if (!items.length) {
    root.innerHTML = `
      <div class="empty">
        <div class="empty-disc"></div>
        <h2>${t('stats.emptyTitle')}</h2>
        <p>${t('stats.emptyText')}</p>
        <a class="btn primary big" href="#/sync">${t('random.goSync')}</a>
      </div>`;
    return;
  }

  const artists = new Set(items.map((i) => i.artist)).size;
  const labels = new Set(items.map((i) => i.label).filter(Boolean)).size;
  const priced = items.filter((i) => i.price != null);
  const invested = priced.reduce((s, i) => s + i.price, 0);
  const located = items.filter((i) => i.shelf).length;
  const locatedPct = Math.round((located / items.length) * 100);
  const never = items.filter((i) => !i.plays).length;
  const value = store.status?.value;
  const withCountry = items.filter((i) => i.country).length;

  const mostPlayed = items
    .filter((i) => i.plays)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 10)
    .map((i) => [`${i.title} · ${i.artist}`, i.plays, i.id]);

  const listen = listening();
  const decades = count((i) => (i.decade ? [String(i.decade)] : [])).sort((a, b) => Number(a[0]) - Number(b[0]));
  const addedByYear = count((i) => (i.added ? [i.added.slice(0, 4)] : [])).sort((a, b) => b[0].localeCompare(a[0]));

  root.innerHTML = `
    <header class="page-head">
      <h1>${t('stats.title')}</h1>
      <p>${t('stats.intro')}</p>
    </header>

    <div class="kpis">
      ${kpi(t('stats.records'), num(items.length))}
      ${kpi(t('stats.artists'), num(artists))}
      ${kpi(t('stats.labels'), num(labels))}
      ${kpi(t('stats.plays'), num(plays?.total ?? 0), plays ? t('stats.last30', { n: num(plays.last30) }) : '')}
      ${kpi(t('stats.neverPlayed'), num(never), t('stats.ofCollection', { pct: Math.round((never / items.length) * 100) }))}
      ${kpi(t('stats.spent'), priced.length ? money(invested) : '—', priced.length ? t('stats.withPrice', { n: priced.length }) : t('stats.fillPrice'))}
      ${value ? kpi(t('stats.discogsValue'), esc(discogsMoney(value.median)), t('stats.valueRange', { min: esc(discogsMoney(value.minimum)), max: esc(discogsMoney(value.maximum)) })) : ''}
      ${kpi(t('stats.organized'), `${locatedPct}%`, t('stats.withShelf', { n: located, total: items.length }), `<div class="progress"><span style="width:${locatedPct}%"></span></div>`)}
      ${listen.total ? kpi(t('stats.streak'), t('stats.days', { n: listen.current }), t('stats.longestStreak', { n: listen.longest })) : ''}
    </div>

    <div class="stats-grid">
      ${bars(t('stats.byDecade'), decades, { key: 'decade', display: decadeLabel, limit: 20 })}
      ${bars(t('stats.genres'), count((i) => i.genres), { key: 'genre' })}
      ${bars(t('stats.styles'), count((i) => i.styles), { key: 'style', limit: 12 })}
      ${bars(t('stats.topArtists'), count((i) => [i.artist]), { key: 'q' })}
      ${bars(t('stats.labelsChart'), count((i) => (i.label ? [i.label] : [])), { key: 'q' })}
      ${bars(t('stats.countries'), count((i) => (i.country ? [i.country] : [])), {
        key: 'country',
        hint: withCountry < items.length ? t('stats.countryPending', { n: items.length - withCountry }) : '',
      })}
      ${bars(t('stats.formats'), count((i) => i.formatTags), { key: 'format' })}
      ${bars(t('stats.shelves'), count((i) => (i.shelf ? [i.shelf] : [])), { key: 'shelf' })}
      ${bars(t('stats.addedByYear'), addedByYear, { limit: 12 })}
      ${bars(t('stats.mostPlayed'), mostPlayed, { open: true })}
      ${monthsHtml()}
      ${listen.total ? bars(t('stats.byWeekday'), listen.weekday, { limit: 7 }) : ''}
      ${bars(t('stats.genresPlayed'), listen.genres, { key: 'genre', hint: t('stats.genresPlayedHint') })}
      ${recentHtml()}
      ${forgottenHtml()}
    </div>`;
}

export const statsView = {
  mount(el) {
    root = el;
    render();
    api('/api/plays')
      .then((p) => {
        plays = p;
        render();
      })
      .catch(() => {});
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open]');
      if (btn) openItem(Number(btn.dataset.open));
    });
    unsubscribe = [
      onItems(() => {
        if (document.body.classList.contains('modal-open')) return;
        api('/api/plays').then((p) => {
          plays = p;
          render();
        });
      }),
    ];
    window.addEventListener('detail-closed', refresh);
  },
  destroy() {
    unsubscribe.forEach((fn) => fn());
    window.removeEventListener('detail-closed', refresh);
    root = null;
  },
};

function refresh() {
  api('/api/plays')
    .then((p) => {
      plays = p;
      render();
    })
    .catch(() => render());
}
