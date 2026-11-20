import { loadStatus, loadItems, onStatus, autoSync } from './store.js';
import { parseHash, onNavigate } from './router.js';
import { toast } from './util.js';
import { t, lang } from './i18n.js';
import { collectionView } from './views/collection.js';
import { randomView } from './views/random.js';
import { statsView } from './views/stats.js';
import { syncView } from './views/sync.js';
import { showDetail, hideDetail } from './views/detail.js';
import { showLogin } from './views/login.js';

const views = {
  collection: collectionView,
  random: randomView,
  stats: statsView,
  sync: syncView,
};

let current = { route: null, view: null };

// Static texts in index.html follow the app language.
function translateShell() {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('app.description'));
  document.querySelector('.brand')?.setAttribute('aria-label', t('nav.home'));
  document.querySelector('.tabs')?.setAttribute('aria-label', t('nav.sections'));
  document.querySelectorAll('.tabs a').forEach((a) => {
    a.textContent = t(`nav.${a.dataset.route}`);
  });
}

function onRoute() {
  const { route: asked, params } = parseHash();
  const route = views[asked] ? asked : 'collection';
  const record = Number(params.get('record')) || null;
  params.delete('record');

  if (!record) hideDetail();

  if (route !== current.route) {
    current.view?.destroy?.();
    // Recreate <main> so listeners from the previous screen don't pile up.
    const old = document.getElementById('view');
    const fresh = old.cloneNode(false);
    old.replaceWith(fresh);
    current = { route, view: views[route] };
    views[route].mount(fresh, params);
    window.scrollTo(0, 0);
  } else {
    current.view.update?.(params);
  }

  document.querySelectorAll('.tabs a').forEach((a) => {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = route === 'collection' ? 'Discoteca' : `${t(`nav.${route}`)} · Discoteca`;

  if (record) showDetail(record);
}

function renderPill(status) {
  const pill = document.getElementById('sync-pill');
  const s = status?.sync;
  if (!s?.running) {
    pill.hidden = true;
    return;
  }
  const pct =
    s.phase === 'details' && s.detailsTotal
      ? Math.round((s.detailsDone / s.detailsTotal) * 100)
      : s.pages
        ? Math.round((s.page / s.pages) * 100)
        : 0;
  pill.textContent = s.phase === 'details' ? t('pill.details', { pct }) : t('pill.syncing', { pct });
  pill.hidden = false;
}

document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !e.target.matches('input, textarea, select') && !document.body.classList.contains('modal-open')) {
    const q = document.getElementById('q');
    if (q) {
      e.preventDefault();
      q.focus();
    }
  }
});

let locked = false;

function lock(detail) {
  if (locked) return;
  locked = true;
  current.view?.destroy?.();
  current = { route: null, view: null };
  hideDetail();
  showLogin(detail);
}

async function boot() {
  translateShell();
  window.addEventListener('auth-required', (e) => lock(e.detail));

  try {
    await loadStatus();
  } catch (err) {
    if (locked) return;
    toast(t('app.serverError', { msg: err.message }));
  }

  onNavigate(onRoute);
  window.addEventListener('popstate', () => !locked && onRoute());
  window.addEventListener('hashchange', () => !locked && onRoute());
  onStatus(renderPill);
  onRoute();

  try {
    await loadItems();
  } catch (err) {
    toast(t('app.loadError', { msg: err.message }));
  }
  autoSync();
}

boot();
