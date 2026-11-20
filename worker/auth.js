import { first, run } from './db.js';

// Sign-in with a single password (APP_PASSWORD secret). The session is an HMAC-signed
// cookie: changing the password signs out every open session.

const COOKIE = 'discoteca_session';
const MAX_AGE = 60 * 60 * 24 * 90; // 90 days
const enc = new TextEncoder();

let cachedKey = null;
let cachedFor = null;

async function hmacKey(env) {
  if (cachedFor !== env.APP_PASSWORD) {
    const raw = await crypto.subtle.digest('SHA-256', enc.encode(`discoteca-session:${env.APP_PASSWORD}`));
    cachedKey = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    cachedFor = env.APP_PASSWORD;
  }
  return cachedKey;
}

function b64url(buf) {
  let s = '';
  for (const byte of new Uint8Array(buf)) s += String.fromCharCode(byte);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sign(env, payload) {
  return b64url(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(payload)));
}

function safeEqual(a, b) {
  const ea = enc.encode(a);
  const eb = enc.encode(b);
  if (ea.byteLength !== eb.byteLength) return false;
  return crypto.subtle.timingSafeEqual(ea, eb);
}

export async function checkPassword(env, given) {
  if (!env.APP_PASSWORD || !given) return false;
  // Compare signatures (same length) so response timing leaks nothing.
  return safeEqual(await sign(env, `pw:${given}`), await sign(env, `pw:${env.APP_PASSWORD}`));
}

export async function sessionCookie(env, secure) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `v1.${exp}`;
  return `${COOKIE}=${payload}.${await sign(env, payload)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE}${secure ? '; Secure' : ''}`;
}

export const clearSessionCookie = (secure) =>
  `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;

export async function isAuthenticated(request, env) {
  if (!env.APP_PASSWORD) return false;
  const match = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!match) return false;
  const [version, exp, sig] = match[1].split('.');
  if (version !== 'v1' || !exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, await sign(env, `v1.${exp}`));
}

// ---------- Brake on password guessing ----------

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

export async function loginAllowed(env, ip) {
  const row = await first(env, 'SELECT failures, window_start FROM login_attempts WHERE ip = ?', ip);
  return !row || Date.now() - row.window_start > WINDOW_MS || row.failures < MAX_FAILURES;
}

export function recordFailure(env, ip) {
  const now = Date.now();
  return run(
    env,
    `INSERT INTO login_attempts (ip, failures, window_start) VALUES (?1, 1, ?2)
     ON CONFLICT(ip) DO UPDATE SET
       failures = CASE WHEN ?2 - login_attempts.window_start > ?3 THEN 1 ELSE login_attempts.failures + 1 END,
       window_start = CASE WHEN ?2 - login_attempts.window_start > ?3 THEN ?2 ELSE login_attempts.window_start END`,
    ip,
    now,
    WINDOW_MS,
  );
}

export const clearFailures = (env, ip) => run(env, 'DELETE FROM login_attempts WHERE ip = ?', ip);
