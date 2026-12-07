import { all, batch, first, meta, stmt } from './db.js';
import { usableImage } from '../public/js/normalize.js';

// Syncing only READS from Discogs. Nothing is changed there.
//
// Discogs rate-limits requests per IP address, and Cloudflare's outgoing IPs are shared
// with lots of other sites (the limit is permanently exhausted). So the BROWSER talks to
// Discogs, from your own address. The server only decides what to fetch next and stores
// what the browser brought back:
//
//   browser → POST /api/sync/step { stepId, results }
//   server  → applies the results, moves on, answers { next: { stepId, calls } }
//
// The state lives in the database (meta.sync), so a sync picks up where it stopped the
// next time the app opens, on any device.

const IDLE = {
  running: false,
  phase: null, // account | folders | collection | value | details | done
  page: 0,
  pages: 0,
  itemsSeen: 0,
  detailsDone: 0,
  detailsTotal: 0,
  error: null,
  errorCode: null,
  startedAt: null,
  finishedAt: null,
  trigger: null, // manual | auto
};

// 3 per step leaves headroom under the free plan's CPU limit (10 ms per request).
// Speed doesn't change: the browser's request spacing sets the pace.
const DETAILS_PER_STEP = 3;
const MAX_FAILED_STEPS = 6;

export async function getSyncState(env) {
  return { ...IDLE, ...((await meta.get(env, 'sync')) || {}) };
}

// What the interface sees (without internal fields).
export function publicState(s) {
  const { runId, username, own, stepId, failures, ...rest } = s;
  return rest;
}

const newId = () => crypto.randomUUID();

export async function startSync(env, trigger = 'manual') {
  const current = await getSyncState(env);
  if (current.running) return current;
  const now = new Date().toISOString();
  const state = {
    ...IDLE,
    running: true,
    phase: 'account',
    startedAt: now,
    trigger,
    runId: now,
    stepId: null,
    failures: 0,
  };
  await meta.set(env, 'sync', state);
  return state;
}

// ---------- Writes ----------

const UPSERT_RELEASE = `
INSERT INTO releases (id, master_id, title, artist, artist_sort, artists_json, year, label, catno, labels_json,
  format, format_name, format_tags, formats_json, genres, styles, cover_url, thumb_url, updated_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  master_id = excluded.master_id, title = excluded.title, artist = excluded.artist,
  artist_sort = excluded.artist_sort, artists_json = excluded.artists_json, year = excluded.year,
  label = excluded.label, catno = excluded.catno, labels_json = excluded.labels_json,
  format = excluded.format, format_name = excluded.format_name, format_tags = excluded.format_tags,
  formats_json = excluded.formats_json, genres = excluded.genres, styles = excluded.styles,
  cover_url = COALESCE(excluded.cover_url, releases.cover_url),
  thumb_url = COALESCE(excluded.thumb_url, releases.thumb_url),
  updated_at = excluded.updated_at`;

const UPSERT_ITEM = `
INSERT INTO items (instance_id, release_id, folder_id, rating, date_added, notes_json, in_collection, synced_at)
VALUES (?, ?, ?, ?, ?, ?, 1, ?)
ON CONFLICT(instance_id) DO UPDATE SET
  release_id = excluded.release_id, folder_id = excluded.folder_id, rating = excluded.rating,
  date_added = excluded.date_added, notes_json = excluded.notes_json, in_collection = 1,
  synced_at = excluded.synced_at`;

const SAVE_DETAIL = `
UPDATE releases SET
  detail_json = ?, detail_fetched_at = ?, country = ?, released = ?, search_text = ?, barcodes = ?,
  cover_url = CASE WHEN cover_url IS NULL OR cover_url = '' THEN ? ELSE cover_url END
WHERE id = ?`;

const MISSING_DETAILS = `
SELECT DISTINCT r.id FROM releases r JOIN items i ON i.release_id = r.id
WHERE i.in_collection = 1 AND r.detail_fetched_at IS NULL
ORDER BY i.date_added DESC, r.id`;

// The browser sends data already converted (normalize.js). Here we only enforce type and size.
const str = (v, max = 2000) => (v == null || v === '' ? null : String(v).slice(0, max));
const int = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.trunc(Number(v)));
const jsonText = (v, max = 200_000) => (typeof v === 'string' ? v : JSON.stringify(v ?? [])).slice(0, max);

function releaseStmt(env, r, updatedAt) {
  return stmt(
    env,
    UPSERT_RELEASE,
    int(r.id), int(r.master_id), str(r.title, 500), str(r.artist, 500), str(r.artist_sort, 500),
    jsonText(r.artists_json), int(r.year), str(r.label, 300), str(r.catno, 100), jsonText(r.labels_json),
    str(r.format, 500), str(r.format_name, 100), jsonText(r.format_tags), jsonText(r.formats_json),
    jsonText(r.genres), jsonText(r.styles), usableImage(str(r.cover_url)), usableImage(str(r.thumb_url)), updatedAt,
  );
}

// Track titles (with sub-tracks) and barcodes, for searching the collection by them.
function searchFields(slim) {
  const titles = [];
  for (const t of slim.tracklist || []) {
    if (t.type_ !== 'heading' && t.title) titles.push(t.title);
    for (const sub of t.sub_tracks || []) if (sub.title) titles.push(sub.title);
  }
  const barcodes = (slim.identifiers || [])
    .filter((i) => i.type === 'Barcode')
    .map((i) => String(i.value || '').replace(/D/g, ''))
    .filter((v) => v.length >= 6);
  return [str(titles.join(' · '), 20_000), str([...new Set(barcodes)].join(' '), 1000)];
}

// Stores a full release the browser fetched (404 = removed from Discogs).
export function saveDetailStmt(env, releaseId, { status, slim, image } = {}) {
  const now = new Date().toISOString();
  if (status === 404 || !slim) return stmt(env, SAVE_DETAIL, null, now, null, null, null, null, null, releaseId);
  const detail = JSON.stringify(slim);
  if (detail.length > 400_000) throw new Error('Detail too large');
  return stmt(
    env, SAVE_DETAIL, detail, now, str(slim.country, 100), str(slim.released, 100), ...searchFields(slim),
    usableImage(str(image)), releaseId,
  );
}

// ---------- Applying what the browser brought ----------

// Stops the sync with a code the interface translates.
class StopSync extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function checkErrors(results) {
  for (const r of results) {
    if (r.status === 401) throw new StopSync('token-rejected', 'Discogs rejected the token. Check the DISCOGS_TOKEN secret.');
    if (r.status === 403 && r.kind !== 'value') {
      throw new StopSync('private', 'This collection is private. Use the token of the account that owns it.');
    }
    if (r.status === 404 && ['folders', 'page'].includes(r.kind)) {
      throw new StopSync('user-not-found', 'User not found on Discogs. Check DISCOGS_USERNAME.');
    }
  }
}

async function finishCollection(env, state) {
  // The whole collection was read without errors: now records that left it can be marked.
  const now = new Date().toISOString();
  await batch(env, [
    stmt(env, 'UPDATE items SET in_collection = 0 WHERE synced_at IS NULL OR synced_at <> ?', state.runId),
    meta.stmt(env, 'last_sync', now),
    meta.stmt(env, 'synced_username', state.username),
  ]);
  const { n } = await first(env, `SELECT COUNT(*) AS n FROM (${MISSING_DETAILS})`);
  Object.assign(state, { phase: 'details', detailsDone: 0, detailsTotal: n });
}

// Returns true if something moved forward.
async function applyResults(env, state, results) {
  checkErrors(results);
  const ok = (kind) => results.find((r) => r.kind === kind && r.status === 200 && r.data);

  switch (state.phase) {
    case 'account': {
      const r = ok('identity');
      if (!r) return false;
      const me = { id: int(r.data.id), username: str(r.data.username, 100) };
      await meta.set(env, 'identity', me);
      const username = env.DISCOGS_USERNAME || me.username;
      const own = username.toLowerCase() === String(me.username).toLowerCase();
      await meta.set(env, 'own_collection', own);
      Object.assign(state, { username, own, phase: 'folders' });
      return true;
    }
    case 'folders': {
      const folders = ok('folders');
      if (!folders) return false;
      const fields = ok('fields');
      const stmts = [
        stmt(env, 'DELETE FROM folders'),
        ...(folders.data.folders || []).map((f) =>
          stmt(env, 'INSERT INTO folders (id, name, count) VALUES (?, ?, ?)', int(f.id), str(f.name, 200) || '?', int(f.count)),
        ),
      ];
      if (fields) {
        stmts.push(
          stmt(env, 'DELETE FROM fields'),
          ...(fields.data.fields || []).map((f) =>
            stmt(
              env,
              'INSERT INTO fields (id, name, type, options, position) VALUES (?, ?, ?, ?, ?)',
              int(f.id), str(f.name, 200) || '?', str(f.type, 40), jsonText(f.options), int(f.position),
            ),
          ),
        );
      }
      await batch(env, stmts);
      Object.assign(state, { phase: 'collection', page: 0, pages: 0 });
      return true;
    }
    case 'collection': {
      const r = results.find((x) => x.kind === 'page' && x.page === state.page + 1 && x.status === 200 && x.data);
      if (!r) return false;
      const items = (r.data.items || []).slice(0, 100);
      const stmts = [];
      for (const it of items) {
        if (!it.release?.id || !it.instance_id) continue;
        stmts.push(releaseStmt(env, it.release, state.runId));
        stmts.push(
          stmt(env, UPSERT_ITEM, int(it.instance_id), int(it.release.id), int(it.folder_id), int(it.rating) || 0,
            str(it.date_added, 40), jsonText(it.notes, 20_000), state.runId),
        );
      }
      await batch(env, stmts);
      state.page = r.page;
      state.pages = Math.max(1, int(r.data.pages) || 1);
      state.itemsSeen += items.length;
      if (state.page >= state.pages) {
        if (state.own) state.phase = 'value';
        else await finishCollection(env, state);
      }
      return true;
    }
    case 'value': {
      const r = results.find((x) => x.kind === 'value');
      if (!r) return false;
      if (r.status === 200 && r.data) {
        await meta.set(env, 'collection_value', {
          minimum: str(r.data.minimum, 40),
          median: str(r.data.median, 40),
          maximum: str(r.data.maximum, 40),
        });
      } else if (r.status === 0 || r.status === 429 || r.status >= 500) {
        return false; // try again
      }
      await finishCollection(env, state);
      return true;
    }
    case 'details': {
      const done = results.filter((r) => r.kind === 'release' && int(r.id) && (r.status === 200 || r.status === 404));
      if (!done.length) return false;
      await batch(env, done.map((r) => saveDetailStmt(env, int(r.id), { status: r.status, ...(r.data || {}) })));
      return true;
    }
    default:
      return false;
  }
}

// ---------- What to fetch next ----------

const u = encodeURIComponent;

async function plan(env, state) {
  for (;;) {
    switch (state.phase) {
      case 'account':
        if (env.DISCOGS_TOKEN) return [{ kind: 'identity', path: '/oauth/identity' }];
        if (!env.DISCOGS_USERNAME) throw new StopSync('not-configured', 'Set DISCOGS_TOKEN (or DISCOGS_USERNAME) and try again.');
        await meta.set(env, 'own_collection', false);
        Object.assign(state, { username: env.DISCOGS_USERNAME, own: false, phase: 'folders' });
        continue;
      case 'folders':
        return [
          { kind: 'folders', path: `/users/${u(state.username)}/collection/folders` },
          { kind: 'fields', path: `/users/${u(state.username)}/collection/fields` },
        ];
      case 'collection': {
        const page = state.page + 1;
        return [
          {
            kind: 'page',
            page,
            path: `/users/${u(state.username)}/collection/folders/0/releases?page=${page}&per_page=100&sort=added&sort_order=desc`,
          },
        ];
      }
      case 'value':
        return [{ kind: 'value', path: `/users/${u(state.username)}/collection/value` }];
      case 'details': {
        const ids = (await all(env, `${MISSING_DETAILS} LIMIT ?`, DETAILS_PER_STEP)).map((r) => r.id);
        // Counted from the database: stays right even if you opened a record (which fetches its details).
        const { n } = await first(env, `SELECT COUNT(*) AS n FROM (${MISSING_DETAILS})`);
        state.detailsTotal = Math.max(state.detailsTotal, n);
        state.detailsDone = state.detailsTotal - n;
        if (!ids.length) {
          Object.assign(state, { running: false, phase: 'done', finishedAt: new Date().toISOString() });
          return null;
        }
        return ids.map((id) => ({ kind: 'release', id, path: `/releases/${id}` }));
      }
      default:
        return null;
    }
  }
}

/**
 * One step: applies the results (if they belong to the current step) and says what to fetch next.
 * With two devices syncing at once, only results for the current step count; the other device
 * gets the new instructions and continues from there.
 */
export async function syncStep(env, body = {}) {
  const state = await getSyncState(env);
  if (!state.running) return { state, next: null };

  let advanced = false;
  let calls = null;
  try {
    if (state.stepId && body.stepId === state.stepId && Array.isArray(body.results)) {
      advanced = await applyResults(env, state, body.results);
      if (advanced) state.failures = 0;
      else if (++state.failures >= MAX_FAILED_STEPS) {
        throw new StopSync('discogs-unavailable', 'Discogs did not answer after several tries. Try again later.');
      }
    }
    calls = await plan(env, state);
  } catch (err) {
    if (!(err instanceof StopSync)) console.error('Sync:', err);
    Object.assign(state, {
      running: false,
      error: err.message,
      errorCode: err.code || null,
      finishedAt: new Date().toISOString(),
    });
    calls = null;
  }

  if (!state.running) state.stepId = null;
  else if (advanced || !state.stepId) state.stepId = newId();
  await meta.set(env, 'sync', state);
  return { state, next: calls && state.running ? { stepId: state.stepId, calls } : null };
}
