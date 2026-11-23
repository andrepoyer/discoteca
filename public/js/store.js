import { api, norm, toast } from './util.js';
import { t } from './i18n.js';
import { runCall } from './discogs.js';

const itemListeners = new Set();
const statusListeners = new Set();

export const store = {
  status: null,
  items: [],
  byId: new Map(),
  folders: [],
  fields: [],
  loaded: false,
};

export function onItems(fn) {
  itemListeners.add(fn);
  return () => itemListeners.delete(fn);
}

export function onStatus(fn) {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}

const emitItems = () => itemListeners.forEach((fn) => fn());

// Signed in with the password? Visitors of a public catalog are read-only.
export const isAdmin = () => store.status?.admin === true;
const emitStatus = () => statusListeners.forEach((fn) => fn(store.status));

// Discogs folders (except "All" and "Uncategorized") count as the shelf when the
// app's own Shelf field is empty. Whatever you type in the app wins.
export function folderShelf(folderId) {
  if (folderId == null || Number(folderId) <= 1) return null;
  return store.folders.find((f) => String(f.id) === String(folderId))?.name || null;
}

function prepare(item) {
  item.decade = item.year ? Math.floor(item.year / 10) * 10 : null;
  item.shelf = item.location || folderShelf(item.folderId);
  item._search = norm(
    [
      item.artist,
      item.title,
      item.label,
      item.catno,
      item.shelf,
      item.tags.join(' '),
      Object.values(item.notes || {}).join(' '),
      item.myNotes,
      item.purchasedWhere,
    ].join(' '),
  );
  return item;
}

export async function loadStatus() {
  store.status = await api('/api/status');
  emitStatus();
  return store.status;
}

// Resolves once the collection list (with folders) has loaded, or after `ms` at most.
let markLoaded;
const loaded = new Promise((resolve) => (markLoaded = resolve));
export const whenItemsLoaded = (ms = 4000) => Promise.race([loaded, new Promise((r) => setTimeout(r, ms))]);

export async function loadItems() {
  const data = await api('/api/items');
  store.folders = data.folders;
  store.fields = data.fields;
  store.items = data.items.map(prepare);
  store.byId = new Map(store.items.map((it) => [it.id, it]));
  store.loaded = true;
  markLoaded();
  emitItems();
}

export function replaceItem(item) {
  prepare(item);
  const idx = store.items.findIndex((it) => it.id === item.id);
  if (idx >= 0) store.items[idx] = item;
  else store.items.push(item);
  store.byId.set(item.id, item);
  emitItems();
}

export function folderName(id) {
  return store.folders.find((f) => String(f.id) === String(id))?.name || t('folder.fallback', { id });
}

// Discogs' default custom field names get a translated label.
export function fieldName(id) {
  const name = store.fields.find((f) => String(f.id) === String(id))?.name;
  if (!name) return t('field.fallback', { id });
  const key = `field.${name}`;
  const label = t(key);
  return label === key ? name : label;
}

// ---------- Sync ----------

// The browser talks to Discogs: the server says what to fetch (next.calls), the page
// fetches it and sends the results back with the next step. If the page closes midway,
// the sync picks up where it stopped next time the app opens.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let stepping = false;
const DAY = 24 * 60 * 60 * 1000;

// When the app opens: resume an interrupted sync, or run the daily one.
export function autoSync() {
  const s = store.status;
  if (!s?.configured || !isAdmin()) return;
  if (s.sync?.running) {
    watchSync();
    return;
  }
  const recentError = s.sync?.error && s.sync.finishedAt && Date.now() - Date.parse(s.sync.finishedAt) < 6 * 60 * 60 * 1000;
  if (s.lastSync && Date.now() - Date.parse(s.lastSync) > DAY && !recentError) {
    startSync().catch(() => {});
  }
}

export async function startSync() {
  store.status = await api('/api/sync', { method: 'POST' });
  emitStatus();
  watchSync();
}

export function watchSync() {
  if (!stepping) runSteps();
}

async function runSteps() {
  stepping = true;
  let errors = 0;
  let payload = {};
  try {
    for (;;) {
      const before = store.status?.sync;
      let res;
      try {
        res = await api('/api/sync/step', { method: 'POST', body: payload });
        errors = 0;
      } catch (err) {
        if (err.code === 'auth' || err.code === 'no-password') return;
        // Server unreachable for a while: stop here; it resumes next time the app opens.
        if (++errors >= 5) {
          toast(t('sync.toastOffline'));
          return;
        }
        await sleep(5000);
        continue;
      }
      const { next, ...status } = res;
      store.status = status;
      emitStatus();
      const now = status.sync;
      // Reload the list as soon as the collection pages are in, without waiting for details.
      if (before?.phase === 'collection' && now.phase !== 'collection') await loadItems().catch(() => {});
      if (!now.running || !next) {
        await loadItems().catch(() => {});
        if (before?.running) toast(now.error ? t('sync.toastStopped') : t('sync.toastDone'));
        return;
      }
      const results = [];
      for (const call of next.calls) results.push(await runCall(call));
      // Everything failed (offline or Discogs down): breathe before trying again.
      if (results.every((r) => r.status === 0 || r.status === 429 || r.status >= 500)) await sleep(10000);
      payload = { stepId: next.stepId, results };
    }
  } catch (err) {
    toast(t('sync.toastStopped'));
  } finally {
    stepping = false;
  }
}
