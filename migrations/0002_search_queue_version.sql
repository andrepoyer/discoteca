-- Search by track and by barcode, a listening queue, and a data version for cheap reloads.

-- Track titles and barcodes of each release, so the collection can be searched by them.
-- Filled when a release's details arrive (worker/sync.js); backfilled here from details already stored.
ALTER TABLE releases ADD COLUMN search_text TEXT;
ALTER TABLE releases ADD COLUMN barcodes TEXT;

UPDATE releases SET
  search_text = (
    SELECT group_concat(title, ' · ') FROM (
      SELECT json_extract(t.value, '$.title') AS title
      FROM json_each(releases.detail_json, '$.tracklist') t
      WHERE json_extract(t.value, '$.type_') <> 'heading'
      UNION ALL
      SELECT json_extract(s.value, '$.title')
      FROM json_each(releases.detail_json, '$.tracklist') t, json_each(t.value, '$.sub_tracks') s
    )
  ),
  barcodes = (
    SELECT group_concat(replace(replace(replace(json_extract(i.value, '$.value'), ' ', ''), '-', ''), '.', ''), ' ')
    FROM json_each(releases.detail_json, '$.identifiers') i
    WHERE json_extract(i.value, '$.type') = 'Barcode'
  )
WHERE detail_json IS NOT NULL;

-- Records the owners want to play soon.
CREATE TABLE IF NOT EXISTS queue (
  instance_id INTEGER PRIMARY KEY,
  added_at    TEXT NOT NULL
);

-- Goes up on every change; the collection list answers 304 while it stays the same.
INSERT OR IGNORE INTO meta (key, value) VALUES ('data_version', '1');
