// Site options set in wrangler.jsonc ("vars") or as secrets.

// PUBLIC_CATALOG=true: anyone with the link can browse the collection and use the random
// picker, read-only. Stats, sync, editing and anything about money stay behind the password.
export const isPublicCatalog = (env) => /^(1|true|yes|on)$/i.test(String(env.PUBLIC_CATALOG ?? '').trim());

// SITE_TITLE: the name shown at the top of the site (e.g. "Jazz's record collection").
export const siteTitle = (env) => String(env.SITE_TITLE ?? '').trim().slice(0, 60) || null;
