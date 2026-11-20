import { handleApi } from './api.js';
import { serveCover } from './covers.js';

export default {
  // Screens (public/) are served straight from static assets; only /api and /covers reach the Worker.
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, url);
    if (url.pathname.startsWith('/covers/')) return serveCover(request, env, url);
    return env.ASSETS.fetch(request);
  },
};
