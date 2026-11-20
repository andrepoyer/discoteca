// Discogs requests made by the browser, from your own internet address.
// (Server-side doesn't work on Cloudflare: Discogs rate-limits per IP, and the shared
// Cloudflare IPs are always over the limit because of other sites.)
import { api } from './util.js';
import { t } from './i18n.js';
import { fromBasicInformation, slimDetail, primaryImage } from './normalize.js';

const BASE = 'https://api.discogs.com';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let authPromise = null;
let lastCall = 0;

// Discogs token, handed out by the server only to devices signed in with the password.
export function discogsAuth() {
  if (!authPromise) {
    authPromise = api('/api/discogs-auth').catch((err) => {
      authPromise = null;
      throw err;
    });
  }
  return authPromise;
}

// GET at a pace under the Discogs limit (60/min with a token, 25 without, counted per IP),
// leaving room to open records while a sync runs. Returns { status, data }.
// `patient` = may wait a long time (sync) or not (someone waiting for a screen).
export async function discogsGet(path, { patient = true } = {}) {
  const { token } = await discogsAuth();
  const interval = token ? 1200 : 2600;
  // The token goes in the URL (Discogs accepts ?token=), not in an Authorization header:
  // a header makes the browser send an OPTIONS preflight before every GET, and Discogs
  // counts both against the limit. This way each record costs a single request.
  const url = token ? `${BASE}${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}` : BASE + path;
  const headers = { Accept: 'application/vnd.discogs.v2.plaintext+json' };

  for (let attempt = 1; ; attempt++) {
    const wait = lastCall + interval - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    let res;
    try {
      res = await fetch(url, { headers, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    } catch {
      // No readable response: either the network is down, or Discogs refused for too many
      // requests (its 429 comes without CORS headers, so the browser only sees "failed").
      if (navigator.onLine === false) return { status: 0, data: null };
      if (attempt < (patient ? 4 : 2)) {
        await sleep(patient ? 20000 * attempt : 4000);
        continue;
      }
      return { status: 429, data: null };
    }
    if (res.status === 429 && patient && attempt < 4) {
      await sleep(20000 * attempt);
      continue;
    }
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  }
}

// Runs one instruction from the server and converts the answer into the format the
// server stores, so little data travels back.
export async function runCall(call, opts) {
  const { status, data } = await discogsGet(call.path, opts);
  const out = { kind: call.kind, status, data: null };
  if (call.kind === 'page') out.page = call.page;
  if (call.kind === 'release') out.id = call.id;
  if (status !== 200 || !data) return out;

  switch (call.kind) {
    case 'identity':
      out.data = { id: data.id, username: data.username };
      break;
    case 'folders':
      out.data = { folders: (data.folders || []).map((f) => ({ id: f.id, name: f.name, count: f.count })) };
      break;
    case 'fields':
      out.data = {
        fields: (data.fields || []).map((f) => ({
          id: f.id,
          name: f.name,
          type: f.type,
          options: f.options || [],
          position: f.position,
        })),
      };
      break;
    case 'page':
      out.data = {
        pages: data.pagination?.pages || 1,
        items: (data.releases || []).map((it) => ({
          instance_id: it.instance_id,
          folder_id: it.folder_id,
          rating: it.rating,
          date_added: it.date_added,
          notes: it.notes || [],
          release: fromBasicInformation(it.basic_information, null),
        })),
      };
      break;
    case 'value':
      out.data = { minimum: data.minimum, median: data.median, maximum: data.maximum };
      break;
    case 'release':
      out.data = { slim: slimDetail(data), image: primaryImage(data) };
      break;
    default:
      break;
  }
  return out;
}

// Fetches the details of a record that doesn't have them yet (when its detail opens).
export async function fetchItemDetail(itemId, releaseId) {
  const r = await runCall({ kind: 'release', id: releaseId, path: `/releases/${releaseId}` }, { patient: false });
  if (r.status !== 200 && r.status !== 404) {
    throw new Error(
      r.status === 429 ? t('discogs.rateLimited') : r.status === 0 ? t('discogs.offline') : t('discogs.http', { status: r.status }),
    );
  }
  return api(`/api/items/${itemId}/detail`, {
    method: 'POST',
    body: { status: r.status, ...(r.data || {}) },
  });
}
