import { first } from './db.js';
import { usableImage } from '../public/js/normalize.js';
import { isAuthenticated } from './auth.js';
import { SECURITY_HEADERS } from './http.js';
import { isPublicCatalog } from './config.js';

// /covers/:releaseId → redirects to the cover on Discogs, or draws a generic record.
export async function serveCover(request, env, url) {
  const id = Number(url.pathname.match(/^\/covers\/(\d+)$/)?.[1]);
  if (!id) return new Response('Not found', { status: 404 });
  if (!isPublicCatalog(env) && !(await isAuthenticated(request, env))) return new Response('Sign in first', { status: 401 });

  const row = await first(env, 'SELECT cover_url, thumb_url FROM releases WHERE id = ?', id);
  const target = usableImage(row?.cover_url) || usableImage(row?.thumb_url);
  if (target) {
    return new Response(null, {
      status: 302,
      headers: { Location: target, 'Cache-Control': 'private, max-age=86400', ...SECURITY_HEADERS },
    });
  }
  return new Response(placeholder(id), {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'private, max-age=3600', ...SECURITY_HEADERS },
  });
}

// Generic record with a colored label derived from the id, for releases without a cover.
function placeholder(id) {
  const hue = (id * 47) % 360;
  const grooves = [96, 88, 80, 72, 64, 56]
    .map((r) => `<circle cx="150" cy="150" r="${r}" fill="none" stroke="#1c1c1f" stroke-width="1.5"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<rect width="300" height="300" fill="#202024"/>
<circle cx="150" cy="150" r="118" fill="#0d0d0f"/>
${grooves}
<circle cx="150" cy="150" r="40" fill="hsl(${hue} 55% 52%)"/>
<circle cx="150" cy="150" r="4" fill="#202024"/>
</svg>`;
}
