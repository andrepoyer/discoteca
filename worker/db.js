// Small helpers over Cloudflare D1 (SQLite).

// D1 accepts neither undefined nor booleans as parameters.
const clean = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

export function stmt(env, sql, ...args) {
  const s = env.DB.prepare(sql);
  return args.length ? s.bind(...args.map(clean)) : s;
}

export const all = async (env, sql, ...args) => (await stmt(env, sql, ...args).all()).results;
export const first = (env, sql, ...args) => stmt(env, sql, ...args).first();
export const run = (env, sql, ...args) => stmt(env, sql, ...args).run();

// Several statements in a single transaction (all or nothing).
export const batch = (env, statements) => (statements.length ? env.DB.batch(statements) : Promise.resolve([]));

const UPSERT_META = 'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value';

const parse = (json) => {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
};

export const meta = {
  async get(env, key) {
    const row = await first(env, 'SELECT value FROM meta WHERE key = ?', key);
    return row ? parse(row.value) : null;
  },
  async getMany(env, keys) {
    const rows = await all(env, `SELECT key, value FROM meta WHERE key IN (${keys.map(() => '?').join(', ')})`, ...keys);
    const out = Object.fromEntries(keys.map((k) => [k, null]));
    for (const r of rows) out[r.key] = parse(r.value);
    return out;
  },
  set(env, key, value) {
    return run(env, UPSERT_META, key, JSON.stringify(value ?? null));
  },
  stmt(env, key, value) {
    return stmt(env, UPSERT_META, key, JSON.stringify(value ?? null));
  },
};
