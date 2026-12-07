import './tv.js';
import { store, loadStatus, loadItems, onStatus, autoSync, isAdmin, cachedStatus, showCachedItems, resetItems, clearCache } from './store.js';
import { parseHash, onNavigate } from './router.js';
import { toast } from './util.js';
import { t, lang } from './i18n.js';
import { collectionView } from './views/collection.js';
import { randomView } from './views/random.js';
import { shelvesView } from './views/shelves.js';
import { statsView } from './views/stats.js';
import { syncView } from './views/sync.js';
import { showDetail, hideDetail } from './views/detail.js';
import { showLogin, loginView } from './views/login.js';

const views = {
  collection: collectionView,
  shelves: shelvesView,
  random: randomView,
  stats: statsView,
  sync: syncView,
  login: loginView,
};

// Screens only the admins (signed in with the password) can open.
const ADMIN_ONLY = new Set(['stats', 'sync']);

let current = { route: null, view: null };
let title = 'Discoteca';

// Static texts in index.html follow the app language.
function translateShell() {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('app.description'));
  document.querySelector('.brand')?.setAttribute('aria-label', t('nav.home'));
  document.querySelector('.tabs')?.setAttribute('aria-label', t('nav.sections'));
  document.querySelectorAll('.tabs a').forEach((a) => {
    a.textContent = t(`nav.${a.dataset.route}`);
  });
  document.getElementById('login-link').textContent = t('nav.login');
}

// Site title, admin tabs and the "Sign in" link depend on who is looking.
function applySite(status) {
  title = status?.siteTitle || 'Discoteca';
  document.querySelector('.brand-name').textContent = title;
  const admin = isAdmin();
  document.querySelectorAll('.tabs a[data-admin]').forEach((a) => {
    a.hidden = !admin;
  });
  document.getElementById('login-link').hidden = admin || !status?.publicCatalog;
}

function onRoute() {
  const { route: asked, params } = parseHash();
  let route = views[asked] ? asked : 'collection';
  const record = Number(params.get('record')) || null;
  params.delete('record');

  // Visitors asking for an admin screen get the sign-in screen, then go there.
  if (ADMIN_ONLY.has(route) && !isAdmin()) {
    params.set('next', route);
    route = 'login';
  }
  if (route === 'login' && isAdmin()) route = 'collection';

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
  document.title = route === 'collection' ? title : `${t(`nav.${route}`)} · ${title}`;

  if (record) showDetail(record);
}

function renderPill(status) {
  const pill = document.getElementById('sync-pill');
  const s = status?.sync;
  if (!s?.running || !isAdmin()) {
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
  // Public catalog: an expired admin session just falls back to the visitor view.
  if (store.status?.publicCatalog && detail?.code === 'auth') {
    location.hash = '#/login';
    location.reload();
    return;
  }
  clearCache();
  current.view?.destroy?.();
  current = { route: null, view: null };
  hideDetail();
  showLogin(detail);
}

// Mounts the current screen again (after who is looking changed).
function remount() {
  current.view?.destroy?.();
  current = { route: null, view: null };
  onRoute();
}

async function boot() {
  translateShell();
  window.addEventListener('auth-required', (e) => lock(e.detail));
  onNavigate(onRoute);
  window.addEventListener('popstate', () => !locked && onRoute());
  window.addEventListener('hashchange', () => !locked && onRoute());
  onStatus(renderPill);

  // Instant start: the last status and collection saved on this device show right away.
  const saved = cachedStatus();
  if (saved) {
    store.status = saved;
    applySite(saved);
    showCachedItems();
    onRoute();
  }

  let fresh = null;
  try {
    fresh = await loadStatus();
  } catch (err) {
    if (locked) return;
    toast(saved ? t('app.offline') : t('app.serverError', { msg: err.message }));
  }
  if (fresh) {
    applySite(fresh);
    const changed = saved && (saved.admin !== fresh.admin || saved.publicCatalog !== fresh.publicCatalog);
    if (changed) {
      resetItems();
      showCachedItems();
      remount();
    } else if (!saved) {
      onRoute();
    } else {
      renderPill(fresh);
    }
  } else if (!saved) {
    applySite(null);
    onRoute();
  }

  try {
    await loadItems();
  } catch (err) {
    if (!locked && !(saved && store.loaded)) toast(t('app.loadError', { msg: err.message }));
  }
  autoSync();

  // Keeps the screens available offline (network first, saved copy when there is no network).
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

boot();
