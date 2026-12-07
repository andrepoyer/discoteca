// One collection item from a database row. Shared by the Worker (single items) and the
// browser (the collection list arrives as compact rows and is turned into items here).
import { usableImage } from './normalize.js';

// Order of the columns in the compact list (GET /api/items → { cols, rows }).
export const ITEM_COLUMNS = [
  'instance_id', 'release_id', 'folder_id', 'rating', 'date_added', 'notes_json',
  'title', 'artist', 'artist_sort', 'year', 'label', 'catno', 'format', 'format_name', 'format_tags',
  'genres', 'styles', 'country', 'cover_url', 'thumb_url', 'search_text', 'barcodes',
  'location', 'position', 'price_paid', 'purchased_at', 'purchased_where', 'cleaned_at', 'favorite', 'my_notes',
  'tags', 'play_count', 'last_played', 'queued_at',
];

const parse = (value, fallback) => {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

export function rowToItem(row) {
  const notes = {};
  for (const n of parse(row.notes_json, [])) {
    if (n.value) notes[n.field_id] = n.value;
  }
  return {
    id: row.instance_id,
    releaseId: row.release_id,
    folderId: row.folder_id,
    rating: row.rating || 0,
    added: row.date_added,
    notes,
    title: row.title,
    artist: row.artist,
    artistSort: row.artist_sort,
    year: row.year,
    label: row.label,
    catno: row.catno,
    format: row.format,
    formatName: row.format_name,
    formatTags: parse(row.format_tags, []),
    genres: parse(row.genres, []),
    styles: parse(row.styles, []),
    country: row.country,
    // Covers come straight from Discogs; without one, /covers draws a generic record.
    cover: usableImage(row.cover_url) || usableImage(row.thumb_url) || `/covers/${row.release_id}`,
    thumb: usableImage(row.thumb_url) || usableImage(row.cover_url) || `/covers/${row.release_id}`,
    searchText: row.search_text || '',
    barcodes: row.barcodes || '',
    location: row.location,
    position: row.position,
    price: row.price_paid,
    purchasedAt: row.purchased_at,
    purchasedWhere: row.purchased_where,
    cleanedAt: row.cleaned_at,
    favorite: !!row.favorite,
    myNotes: row.my_notes,
    tags: parse(row.tags, []).sort((a, b) => a.localeCompare(b)),
    plays: row.play_count || 0,
    lastPlayed: row.last_played,
    queuedAt: row.queued_at || null,
  };
}

// A compact row (array in ITEM_COLUMNS order) back into a row object.
export function rowFromArray(cols, values) {
  const row = {};
  for (let i = 0; i < cols.length; i++) row[cols[i]] = values[i];
  return row;
}
