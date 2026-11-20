// Converts the Discogs format into what the app stores and shows.
// Used in the browser (during sync) and in the Worker.

// Discogs disambiguates names with " (2)", " (3)"... at the end.
export const cleanName = (name) => String(name || '').replace(/\s+\(\d+\)$/, '').trim();

export function artistString(artists = []) {
  let out = '';
  artists.forEach((artist, i) => {
    out += artist.anv || cleanName(artist.name);
    if (i < artists.length - 1) {
      const join = (artist.join || ',').trim() || ',';
      out += join === ',' ? ', ' : ` ${join} `;
    }
  });
  return out.trim();
}

// Sort key like in a record store: no accents and no leading article.
export function sortKey(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/^(the|a|an|os|as|o)\s+/, '')
    .trim();
}

export function formatString(formats = []) {
  return formats
    .map((f) => {
      const qty = Number(f.qty) > 1 ? `${f.qty}× ` : '';
      const desc = (f.descriptions || []).join(', ');
      return `${qty}${f.name}${desc ? `, ${desc}` : ''}${f.text ? ` (${f.text})` : ''}`;
    })
    .join(' + ');
}

export function formatTags(formats = []) {
  const tags = new Set();
  for (const f of formats) {
    if (f.name) tags.add(f.name);
    for (const d of f.descriptions || []) tags.add(d);
  }
  return [...tags];
}

export const usableImage = (url) => (url && !/spacer\.gif/i.test(url) ? url : null);

export function fromBasicInformation(info, now) {
  const label = (info.labels || [])[0] || {};
  const formats = info.formats || [];
  return {
    id: info.id,
    master_id: info.master_id || null,
    title: info.title || '',
    artist: artistString(info.artists),
    artist_sort: sortKey(artistString(info.artists)),
    artists_json: JSON.stringify(info.artists || []),
    year: Number(info.year) || null,
    label: cleanName(label.name) || null,
    catno: label.catno && label.catno !== 'none' ? label.catno : null,
    labels_json: JSON.stringify(info.labels || []),
    format: formatString(formats),
    format_name: formats[0]?.name || null,
    format_tags: JSON.stringify(formatTags(formats)),
    formats_json: JSON.stringify(formats),
    genres: JSON.stringify(info.genres || []),
    styles: JSON.stringify(info.styles || []),
    cover_url: usableImage(info.cover_image),
    thumb_url: usableImage(info.thumb),
    updated_at: now,
  };
}

const mapArtists = (list) =>
  list?.map((a) => ({ name: cleanName(a.name), anv: a.anv || '', join: a.join || '' }));

function mapTrack(t) {
  return {
    position: t.position || '',
    type_: t.type_ || 'track',
    title: t.title || '',
    duration: t.duration || '',
    artists: mapArtists(t.artists),
    extraartists: t.extraartists?.map((a) => ({ name: cleanName(a.name), anv: a.anv || '', role: a.role || '' })),
    sub_tracks: t.sub_tracks?.map(mapTrack),
  };
}

// Keeps only what the interface uses from the full release.
export function slimDetail(d) {
  return {
    uri: d.uri || null,
    country: d.country || null,
    released: d.released_formatted || d.released || null,
    notes: d.notes_plaintext || d.notes || null,
    tracklist: (d.tracklist || []).map(mapTrack),
    extraartists: (d.extraartists || []).map((a) => ({
      name: cleanName(a.name),
      anv: a.anv || '',
      role: a.role || '',
      tracks: a.tracks || '',
    })),
    identifiers: (d.identifiers || []).map((i) => ({
      type: i.type,
      value: i.value,
      description: i.description || '',
    })),
    companies: (d.companies || []).map((c) => ({
      name: cleanName(c.name),
      role: c.entity_type_name || '',
      catno: c.catno || '',
    })),
    series: (d.series || []).map((s) => ({ name: cleanName(s.name), catno: s.catno || '' })),
    videos: (d.videos || []).map((v) => ({ uri: v.uri, title: v.title, duration: v.duration })),
    community: d.community
      ? { have: d.community.have, want: d.community.want, rating: d.community.rating || null }
      : null,
    num_for_sale: d.num_for_sale ?? null,
    images: (d.images || []).slice(0, 12).map((i) => ({
      type: i.type,
      uri: i.uri,
      uri150: i.uri150,
      width: i.width,
      height: i.height,
    })),
  };
}

export function primaryImage(d) {
  const images = d.images || [];
  const img = images.find((i) => i.type === 'primary') || images[0];
  return usableImage(img?.uri);
}
