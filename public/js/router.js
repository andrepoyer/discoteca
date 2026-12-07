// Routes live in the hash: #/collection?genre=Jazz&record=123
// "record" opens the record detail on top of the current screen.

let handler = () => {};

export function onNavigate(fn) {
  handler = fn;
}

export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  return { route: path || 'collection', params: new URLSearchParams(query || '') };
}

function build(route, params) {
  const qs = params.toString();
  return `#/${route}${qs ? `?${qs}` : ''}`;
}

// Swaps the filters without adding a history entry.
export function replaceParams(params) {
  const { route, params: current } = parseHash();
  const next = new URLSearchParams(params);
  if (current.has('record')) next.set('record', current.get('record'));
  history.replaceState(history.state, '', build(route, next));
}

export function go(route, params = new URLSearchParams()) {
  location.hash = build(route, params);
}

// Navigates replacing the current history entry (used when leaving the detail through a link).
export function replaceRoute(route, params = new URLSearchParams()) {
  history.replaceState(null, '', build(route, params));
  handler();
}

export function openItem(id) {
  const { route, params } = parseHash();
  params.set('record', id);
  history.pushState({ modal: true }, '', build(route, params));
  handler();
}

export function closeItem() {
  if (history.state?.modal) {
    history.back();
    return;
  }
  const { route, params } = parseHash();
  params.delete('record');
  history.replaceState(null, '', build(route, params));
  handler();
}

// ---------- Walking records in the detail ----------
// The screen that lists records (collection, shelves) says which records, in which order;
// the detail's arrows and swipes walk that list.

let browseList = [];

export function setBrowseList(ids) {
  browseList = ids;
}

export function neighbors(id) {
  const i = browseList.indexOf(id);
  if (i < 0) return { prev: null, next: null };
  return { prev: browseList[i - 1] ?? null, next: browseList[i + 1] ?? null };
}

// Shows another record in the open detail, replacing the history entry (Back still closes it).
export function swapItem(id) {
  const { route, params } = parseHash();
  params.set('record', id);
  history.replaceState(history.state, '', build(route, params));
  handler();
}

export function recordLink(id) {
  return `${location.origin}${location.pathname}#/collection?record=${id}`;
}
