import { all, batch, first, meta, run, stmt } from './db.js';
import { HttpError, json, readJson, SECURITY_HEADERS } from './http.js';
import { ITEM_COLUMNS, rowToItem } from '../public/js/items.js';
import { getSyncState, publicState, startSync, syncStep, saveDetailStmt } from './sync.js';
import {
  isAuthenticated, checkPassword, sessionCookie, clearSessionCookie, loginAllowed, recordFailure, clearFailures,
} from './auth.js';
import { isPublicCatalog, siteTitle } from './config.js';

// One query for the whole collection: tags, play counts and the queue come from grouped
// joins instead of a subquery per record.
const LIST_SQL = `
SELECT
  i.instance_id, i.release_id, i.folder_id, i.rating, i.date_added, i.notes_json,
  r.title, r.artist, r.artist_sort, r.year, r.label, r.catno, r.format, r.format_name, r.format_tags,
  r.genres, r.styles, r.country, r.cover_url, r.thumb_url, r.search_text, r.barcodes,
  e.location, e.position, e.price_paid, e.purchased_at, e.purchased_where, e.cleaned_at, e.favorite, e.notes AS my_notes,
  t.tags, COALESCE(p.n, 0) AS play_count, p.last AS last_played, q.added_at AS queued_at
FROM items i
JOIN releases r ON r.id = i.release_id
LEFT JOIN extras e ON e.instance_id = i.instance_id
LEFT JOIN (SELECT instance_id, json_group_array(tag) AS tags FROM tags GROUP BY instance_id) t ON t.instance_id = i.instance_id
LEFT JOIN (SELECT instance_id, COUNT(*) AS n, MAX(played_at) AS last FROM plays GROUP BY instance_id) p ON p.instance_id = i.instance_id
LEFT JOIN queue q ON q.instance_id = i.instance_id
`;

// Same columns in the same order the compact list promises (public/js/items.js).
const LIST_COLUMNS = ITEM_COLUMNS;

const parse = (value, fallback) => {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

// ---------- Who is looking ----------
// The admins (signed in) see everything; visitors of a public catalog don't even receive money,
// purchase details, personal notes, the queue or free-text Discogs fields.

const PRIVATE_COLUMNS = ['price_paid', 'purchased_at', 'purchased_where', 'my_notes', 'queued_at'];
const ADMIN_VIEW = { admin: true };

async function viewFor(env, admin) {
  if (admin) return ADMIN_VIEW;
  const rows = await all(env, "SELECT id FROM fields WHERE type = 'textarea'");
  return { admin: false, hiddenFields: new Set(rows.map((r) => String(r.id))) };
}

function visibleNotes(notesJson, view) {
  if (view.admin || !notesJson || !view.hiddenFields.size) return notesJson;
  const kept = parse(notesJson, []).filter((n) => !view.hiddenFields.has(String(n.field_id)));
  return JSON.stringify(kept);
}

function toItem(row, view = ADMIN_VIEW) {
  if (!view.admin) {
    row = { ...row, notes_json: visibleNotes(row.notes_json, view) };
    for (const col of PRIVATE_COLUMNS) row[col] = null;
  }
  return rowToItem(row);
}

async function listItem(env, instanceId, view = ADMIN_VIEW) {
  const row = await first(env, `${LIST_SQL} WHERE i.instance_id = ?`, instanceId);
  if (!row) throw new HttpError(404, 'Record not found', 'not-found');
  return toItem(row, view);
}

// The whole collection as compact rows ({ cols, rows }): no per-record objects or JSON parsing
// on the server; the browser builds the items (public/js/items.js).
async function listAll(env, view) {
  const [cols, ...rows] = await stmt(env, `${LIST_SQL} WHERE i.in_collection = 1`).raw({ columnNames: true });
  const index = Object.fromEntries(cols.map((c, i) => [c, i]));
  const order = LIST_COLUMNS.map((c) => index[c]);
  const hide = view.admin ? [] : PRIVATE_COLUMNS.map((c) => LIST_COLUMNS.indexOf(c));
  const notesAt = LIST_COLUMNS.indexOf('notes_json');
  return rows.map((r) => {
    const out = order.map((i) => r[i]);
    if (!view.admin) {
      for (const i of hide) out[i] = null;
      out[notesAt] = visibleNotes(out[notesAt], view);
    }
    return out;
  });
}

const playsFor = (env, instanceId) =>
  all(env, 'SELECT id, played_at AS playedAt, note FROM plays WHERE instance_id = ? ORDER BY played_at DESC', instanceId);

async function ensureItem(env, instanceId) {
  if (!(await first(env, 'SELECT 1 AS ok FROM items WHERE instance_id = ?', instanceId))) {
    throw new HttpError(404, 'Record not found', 'not-found');
  }
}

async function status(env, admin = true) {
  const site = { admin, publicCatalog: isPublicCatalog(env), siteTitle: siteTitle(env) };
  if (!admin) {
    // Visitors only need to know the site is set up and how many records there are.
    const { items } = await first(env, 'SELECT COUNT(*) AS items FROM items WHERE in_collection = 1');
    return { ...site, configured: !!(env.DISCOGS_TOKEN || env.DISCOGS_USERNAME), counts: { items }, sync: { running: false } };
  }
  const [counts, m, sync] = await Promise.all([
    first(
      env,
      `SELECT
        (SELECT COUNT(*) FROM items WHERE in_collection = 1) AS items,
        (SELECT COUNT(*) FROM releases r WHERE r.detail_fetched_at IS NULL
           AND EXISTS (SELECT 1 FROM items i WHERE i.release_id = r.id AND i.in_collection = 1)) AS detailsMissing,
        (SELECT COUNT(*) FROM plays) AS plays`,
    ),
    meta.getMany(env, ['identity', 'own_collection', 'last_sync', 'collection_value']),
    getSyncState(env),
  ]);
  return {
    ...site,
    configured: !!(env.DISCOGS_TOKEN || env.DISCOGS_USERNAME),
    hasToken: !!env.DISCOGS_TOKEN,
    username: env.DISCOGS_USERNAME || m.identity?.username || null,
    ownCollection: m.own_collection,
    lastSync: m.last_sync,
    value: m.collection_value,
    counts,
    sync: publicState(sync),
  };
}

// ---------- The collection list, with a version tag ----------
// meta.data_version goes up on every change (see handleApi), so a browser that already has the
// list sends If-None-Match and gets an empty 304 until something changes.

const BUMP_VERSION = "UPDATE meta SET value = CAST(value AS INTEGER) + 1 WHERE key = 'data_version'";

async function collectionList(env, request, admin) {
  const version = await meta.get(env, 'data_version');
  const etag = version != null ? `"v${version}-${admin ? 'a' : 'p'}"` : null;
  if (etag && request.headers.get('If-None-Match') === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'no-cache', ...SECURITY_HEADERS } });
  }
  const view = await viewFor(env, admin);
  const [rows, folders, fields] = await Promise.all([
    listAll(env, view),
    all(env, 'SELECT id, name, count FROM folders ORDER BY id'),
    all(env, 'SELECT id, name, type FROM fields ORDER BY position, id'),
  ]);
  return json({ cols: LIST_COLUMNS, rows, folders, fields }, 200, etag ? { ETag: etag, 'Cache-Control': 'no-cache' } : {});
}

// ---------- My data ----------

// Text fields: trim, cap the length and turn empty into null.
const text = (value, max = 300) => {
  if (value == null) return null;
  const s = String(value).trim().slice(0, max);
  return s || null;
};
const isoDate = (value) => {
  const s = text(value, 10);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};
// Accepts 1234.5, 1234,5, 1,234.50 and 1.234,50: the last separator followed by one or
// two digits is the decimal one; any other separator is for thousands.
const money = (value) => {
  if (value == null || value === '') return null;
  let s = String(value).replace(/[^\d.,]/g, '');
  const dec = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  if (dec >= 0 && s.length - dec - 1 <= 2) s = `${s.slice(0, dec).replace(/[.,]/g, '')}.${s.slice(dec + 1)}`;
  else s = s.replace(/[.,]/g, '');
  const n = Number(s);
  return s && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

async function saveExtras(env, instanceId, body) {
  await ensureItem(env, instanceId);
  const tags = [...new Set((Array.isArray(body.tags) ? body.tags : []).map((t) => text(t, 40)).filter(Boolean))].slice(0, 50);
  await batch(env, [
    stmt(
      env,
      `INSERT INTO extras (instance_id, location, position, price_paid, purchased_at, purchased_where, cleaned_at,
         favorite, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(instance_id) DO UPDATE SET
         location = excluded.location, position = excluded.position, price_paid = excluded.price_paid,
         purchased_at = excluded.purchased_at, purchased_where = excluded.purchased_where,
         cleaned_at = excluded.cleaned_at, favorite = excluded.favorite, notes = excluded.notes,
         updated_at = excluded.updated_at`,
      instanceId,
      text(body.location, 80),
      text(body.position, 40),
      money(body.price),
      isoDate(body.purchasedAt),
      text(body.purchasedWhere, 120),
      isoDate(body.cleanedAt),
      !!body.favorite,
      text(body.notes, 5000),
      new Date().toISOString(),
    ),
    stmt(env, 'DELETE FROM tags WHERE instance_id = ?', instanceId),
    ...tags.map((tag) => stmt(env, 'INSERT INTO tags (instance_id, tag) VALUES (?, ?)', instanceId, tag)),
  ]);
  return listItem(env, instanceId);
}

async function itemDetail(env, instanceId, view = ADMIN_VIEW) {
  const base = await first(
    env,
    'SELECT r.id, r.detail_fetched_at FROM items i JOIN releases r ON r.id = i.release_id WHERE i.instance_id = ?',
    instanceId,
  );
  if (!base) throw new HttpError(404, 'Record not found', 'not-found');

  const [item, r, playsList] = await Promise.all([
    listItem(env, instanceId, view),
    first(env, 'SELECT artists_json, labels_json, formats_json, detail_json, released FROM releases WHERE id = ?', base.id),
    playsFor(env, instanceId),
  ]);
  return {
    ...item,
    artists: parse(r.artists_json, []),
    labels: parse(r.labels_json, []),
    formats: parse(r.formats_json, []),
    released: r.released,
    detail: parse(r.detail_json, null),
    // No details yet: the browser fetches them from Discogs and sends them to POST /api/items/:id/detail.
    detailMissing: !base.detail_fetched_at,
    playsList,
  };
}

async function saveItemDetail(env, instanceId, body) {
  const base = await first(env, 'SELECT release_id FROM items WHERE instance_id = ?', instanceId);
  if (!base) throw new HttpError(404, 'Record not found', 'not-found');
  const status = Number(body.status);
  if (status !== 200 && status !== 404) throw new HttpError(400, 'Invalid result');
  if (status === 200 && (typeof body.slim !== 'object' || !body.slim)) throw new HttpError(400, 'Invalid detail');
  await saveDetailStmt(env, base.release_id, { status, slim: body.slim, image: body.image }).run();
  return itemDetail(env, instanceId);
}

// ---------- Plays and the queue ----------

async function addPlay(env, instanceId, body) {
  await ensureItem(env, instanceId);
  let playedAt = new Date().toISOString();
  if (body.playedAt) {
    const d = new Date(body.playedAt);
    if (Number.isNaN(d.getTime())) throw new HttpError(400, 'Invalid date');
    playedAt = d.toISOString();
  }
  // Playing a record takes it off the queue.
  await batch(env, [
    stmt(env, 'INSERT INTO plays (instance_id, played_at, note) VALUES (?, ?, ?)', instanceId, playedAt, text(body.note, 300)),
    stmt(env, 'DELETE FROM queue WHERE instance_id = ?', instanceId),
  ]);
  const [plays, item] = await Promise.all([playsFor(env, instanceId), listItem(env, instanceId)]);
  return { plays, item };
}

async function removePlay(env, playId) {
  const play = await first(env, 'SELECT instance_id, played_at, note FROM plays WHERE id = ?', playId);
  if (!play) throw new HttpError(404, 'Play not found', 'not-found');
  await run(env, 'DELETE FROM plays WHERE id = ?', playId);
  const [plays, item] = await Promise.all([playsFor(env, play.instance_id), listItem(env, play.instance_id)]);
  // What was removed, so the interface can offer Undo.
  return { plays, item, removed: { playedAt: play.played_at, note: play.note } };
}

async function setQueued(env, instanceId, queued) {
  await ensureItem(env, instanceId);
  if (queued) {
    await run(env, 'INSERT OR IGNORE INTO queue (instance_id, added_at) VALUES (?, ?)', instanceId, new Date().toISOString());
  } else {
    await run(env, 'DELETE FROM queue WHERE instance_id = ?', instanceId);
  }
  return listItem(env, instanceId);
}

async function playsSummary(env) {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [totals, byMonth, recent, every] = await Promise.all([
    first(env, 'SELECT COUNT(*) AS total, SUM(played_at >= ?) AS last30 FROM plays', since),
    all(env, `SELECT substr(played_at, 1, 7) AS month, COUNT(*) AS count FROM plays GROUP BY month ORDER BY month DESC LIMIT 12`),
    all(
      env,
      `SELECT p.id, p.instance_id AS itemId, p.played_at AS playedAt, r.title, r.artist, r.id AS releaseId
       FROM plays p JOIN items i ON i.instance_id = p.instance_id JOIN releases r ON r.id = i.release_id
       ORDER BY p.played_at DESC LIMIT 15`,
    ),
    // Every play as [record, when]: streaks, weekdays and genres are counted in the browser,
    // in the listener's own time zone.
    stmt(env, 'SELECT instance_id, played_at FROM plays ORDER BY played_at').raw(),
  ]);
  return { total: totals.total, last30: totals.last30 || 0, byMonth: byMonth.reverse(), recent, all: every };
}

// ---------- Export (backup of everything that is yours) ----------

const csvCell = (v) => {
  if (v == null) return '';
  const s = String(v);
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function exportData(env, url) {
  const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'json';
  const [rows, plays, folders] = await Promise.all([
    all(env, `${LIST_SQL} WHERE i.in_collection = 1 ORDER BY r.artist_sort, r.year, r.title`),
    all(env, 'SELECT instance_id, played_at, note FROM plays ORDER BY played_at'),
    all(env, 'SELECT id, name FROM folders'),
  ]);
  const folderName = Object.fromEntries(folders.map((f) => [f.id, f.name]));
  const playsBy = new Map();
  for (const p of plays) {
    if (!playsBy.has(p.instance_id)) playsBy.set(p.instance_id, []);
    playsBy.get(p.instance_id).push(p.note ? { at: p.played_at, note: p.note } : { at: p.played_at });
  }
  const records = rows.map((row) => {
    const it = rowToItem(row);
    return {
      discogsInstanceId: it.id,
      discogsReleaseId: it.releaseId,
      artist: it.artist,
      title: it.title,
      year: it.year,
      label: it.label,
      catno: it.catno,
      format: it.format,
      folder: folderName[it.folderId] ?? null,
      shelf: it.location,
      position: it.position,
      pricePaid: it.price,
      purchasedAt: it.purchasedAt,
      purchasedWhere: it.purchasedWhere,
      cleanedAt: it.cleanedAt,
      favorite: it.favorite,
      tags: it.tags,
      notes: it.myNotes,
      queuedAt: it.queuedAt,
      plays: playsBy.get(it.id) || [],
    };
  });
  const day = new Date().toISOString().slice(0, 10);
  if (format === 'json') {
    return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), site: siteTitle(env), records }, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="discoteca-${day}.json"`,
        'Cache-Control': 'no-store',
        ...SECURITY_HEADERS,
      },
    });
  }
  const head = ['discogs_release_id', 'artist', 'title', 'year', 'label', 'catno', 'format', 'folder', 'shelf', 'position',
    'price_paid', 'purchased_at', 'purchased_where', 'cleaned_at', 'favorite', 'tags', 'notes', 'plays', 'last_played', 'queued'];
  const lines = records.map((r) =>
    [r.discogsReleaseId, r.artist, r.title, r.year, r.label, r.catno, r.format, r.folder, r.shelf, r.position, r.pricePaid,
      r.purchasedAt, r.purchasedWhere, r.cleanedAt, r.favorite ? 'yes' : '', r.tags.join('; '), r.notes, r.plays.length,
      r.plays.at(-1)?.at ?? '', r.queuedAt ? 'yes' : ''].map(csvCell).join(','),
  );
  // The BOM makes Excel read the accents right.
  return new Response(`﻿${[head.join(','), ...lines].join('\r\n')}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="discoteca-${day}.csv"`,
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
    },
  });
}

// ---------- Login ----------

async function login(env, request, url, body) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await loginAllowed(env, ip))) {
    throw new HttpError(429, 'Too many wrong attempts. Wait 15 minutes and try again.', 'too-many-attempts');
  }
  if (!(await checkPassword(env, String(body.password ?? '')))) {
    await recordFailure(env, ip);
    await new Promise((r) => setTimeout(r, 600));
    throw new HttpError(401, 'Wrong password.', 'bad-password');
  }
  await clearFailures(env, ip);
  return json({ ok: true }, 200, { 'Set-Cookie': await sessionCookie(env, url.protocol === 'https:') });
}

// ---------- Routes ----------
// access: 'open' (anyone), 'public' (anyone when PUBLIC_CATALOG is on, otherwise admins),
// or admin-only when not set.

const id = (params) => Number(params[0]);

const routes = [
  { method: 'POST', re: /^\/api\/login$/, access: 'open', fn: ({ env, request, url, body }) => login(env, request, url, body) },
  {
    method: 'POST',
    re: /^\/api\/logout$/,
    access: 'open',
    fn: ({ url }) => json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(url.protocol === 'https:') }),
  },
  { method: 'GET', re: /^\/api\/status$/, access: 'public', fn: ({ env, admin }) => status(env, admin) },
  { method: 'POST', re: /^\/api\/sync$/, fn: async ({ env }) => (await startSync(env), status(env)) },
  {
    method: 'POST',
    re: /^\/api\/sync\/step$/,
    fn: async ({ env, body }) => {
      const { next } = await syncStep(env, body || {});
      return { ...(await status(env)), next };
    },
  },
  // The browser talks to Discogs directly (from your own IP), so it needs the token.
  // It is only handed to devices signed in with the password.
  {
    method: 'GET',
    re: /^\/api\/discogs-auth$/,
    fn: async ({ env }) => ({
      token: env.DISCOGS_TOKEN || null,
      username: env.DISCOGS_USERNAME || (await meta.get(env, 'identity'))?.username || null,
    }),
  },
  { method: 'GET', re: /^\/api\/items$/, access: 'public', fn: ({ env, request, admin }) => collectionList(env, request, admin) },
  {
    method: 'GET',
    re: /^\/api\/items\/(\d+)$/,
    access: 'public',
    fn: async ({ env, params, admin }) => itemDetail(env, id(params), await viewFor(env, admin)),
  },
  { method: 'PUT', re: /^\/api\/items\/(\d+)$/, fn: ({ env, params, body }) => saveExtras(env, id(params), body) },
  { method: 'POST', re: /^\/api\/items\/(\d+)\/detail$/, fn: ({ env, params, body }) => saveItemDetail(env, id(params), body) },
  { method: 'POST', re: /^\/api\/items\/(\d+)\/plays$/, fn: ({ env, params, body }) => addPlay(env, id(params), body) },
  { method: 'POST', re: /^\/api\/items\/(\d+)\/queue$/, fn: ({ env, params }) => setQueued(env, id(params), true) },
  { method: 'DELETE', re: /^\/api\/items\/(\d+)\/queue$/, fn: ({ env, params }) => setQueued(env, id(params), false) },
  { method: 'DELETE', re: /^\/api\/plays\/(\d+)$/, fn: ({ env, params }) => removePlay(env, id(params)) },
  { method: 'GET', re: /^\/api\/plays$/, fn: ({ env }) => playsSummary(env) },
  { method: 'GET', re: /^\/api\/export$/, fn: ({ env, url }) => exportData(env, url) },
];

export async function handleApi(request, env, url) {
  const route = routes.find((r) => r.method === request.method && r.re.test(url.pathname));
  if (!route) return json({ error: 'Route not found' }, 404);

  const mutating = request.method !== 'GET';
  // Requiring JSON on writes stops other sites from triggering actions here through your browser.
  if (mutating && !String(request.headers.get('Content-Type') || '').startsWith('application/json')) {
    return json({ error: 'Use Content-Type: application/json' }, 415);
  }
  // Without a password configured, the app opens for no one.
  if (!env.APP_PASSWORD) {
    return json({ error: 'Set the app password (APP_PASSWORD secret) first.', code: 'no-password' }, 503);
  }
  const admin = route.access === 'open' ? false : await isAuthenticated(request, env);
  const allowed = route.access === 'open' || admin || (route.access === 'public' && isPublicCatalog(env));
  if (!allowed) {
    return json({ error: 'Sign in to continue.', code: 'auth' }, 401);
  }

  try {
    const body = mutating ? await readJson(request) : null;
    const params = url.pathname.match(route.re).slice(1);
    const result = await route.fn({ env, request, url, params, body, admin });
    // Any change makes cached collection lists stale (see collectionList).
    if (mutating && route.access !== 'open') await run(env, BUMP_VERSION);
    return result instanceof Response ? result : json(result);
  } catch (err) {
    if (!(err instanceof HttpError)) console.error(err);
    const status = err.status >= 400 && err.status < 600 ? err.status : 500;
    return json({ error: err.message || 'Internal error', code: err.code }, status);
  }
}
