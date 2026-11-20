-- Initial Discoteca schema (Cloudflare D1 / SQLite).

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- Folders and custom fields of the Discogs collection.
CREATE TABLE IF NOT EXISTS folders (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  count INTEGER
);

CREATE TABLE IF NOT EXISTS fields (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,
  type     TEXT,
  options  TEXT,
  position INTEGER
);

-- A release from the Discogs catalog (what the record is).
CREATE TABLE IF NOT EXISTS releases (
  id                INTEGER PRIMARY KEY,
  master_id         INTEGER,
  title             TEXT,
  artist            TEXT,
  artist_sort       TEXT,
  artists_json      TEXT,
  year              INTEGER,
  label             TEXT,
  catno             TEXT,
  labels_json       TEXT,
  format            TEXT,
  format_name       TEXT,
  format_tags       TEXT,
  formats_json      TEXT,
  genres            TEXT,
  styles            TEXT,
  cover_url         TEXT,
  thumb_url         TEXT,
  country           TEXT,
  released          TEXT,
  detail_json       TEXT,
  detail_fetched_at TEXT,
  updated_at        TEXT
);

-- A physical copy in your collection (you can own two copies of the same release).
CREATE TABLE IF NOT EXISTS items (
  instance_id   INTEGER PRIMARY KEY,
  release_id    INTEGER NOT NULL,
  folder_id     INTEGER,
  rating        INTEGER,
  date_added    TEXT,
  notes_json    TEXT,
  in_collection INTEGER NOT NULL DEFAULT 1,
  synced_at     TEXT
);
CREATE INDEX IF NOT EXISTS idx_items_release ON items(release_id);

-- Everything below is yours only: Discogs doesn't know about it.
CREATE TABLE IF NOT EXISTS extras (
  instance_id     INTEGER PRIMARY KEY,
  location        TEXT,
  position        TEXT,
  price_paid      REAL,
  purchased_at    TEXT,
  purchased_where TEXT,
  cleaned_at      TEXT,
  favorite        INTEGER NOT NULL DEFAULT 0,
  notes           TEXT,
  updated_at      TEXT
);

CREATE TABLE IF NOT EXISTS tags (
  instance_id INTEGER NOT NULL,
  tag         TEXT NOT NULL,
  PRIMARY KEY (instance_id, tag)
);
CREATE INDEX IF NOT EXISTS idx_tags_tag ON tags(tag);

CREATE TABLE IF NOT EXISTS plays (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  instance_id INTEGER NOT NULL,
  played_at   TEXT NOT NULL,
  note        TEXT
);
CREATE INDEX IF NOT EXISTS idx_plays_item ON plays(instance_id);
CREATE INDEX IF NOT EXISTS idx_plays_date ON plays(played_at);

-- Wrong sign-in attempts, to slow down password guessing.
CREATE TABLE IF NOT EXISTS login_attempts (
  ip           TEXT PRIMARY KEY,
  failures     INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
