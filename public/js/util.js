import { t, locale, currency } from './i18n.js';

export function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

export function norm(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

// Money you typed in the app, in the currency chosen in Settings.
export function money(value) {
  if (value == null || value === '') return '';
  return Number(value).toLocaleString(locale(), { style: 'currency', currency: currency() });
}

// Formats a whole number the local way (1,234 / 1.234).
export const num = (n) => Number(n || 0).toLocaleString(locale());

// Discogs sends the collection value already formatted, US style ("R$34,803.56", "€1,234.50").
// Keep its currency symbol, but show the number the local way.
export function discogsMoney(text) {
  const raw = String(text ?? '').trim();
  const match = raw.match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!match) return raw;
  const n = Number(match[2].replace(/,/g, ''));
  if (!Number.isFinite(n)) return raw;
  const symbol = match[1].trim();
  const amount = n.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol}${symbol ? ' ' : ''}${amount}${match[3]}`;
}

function toDate(value) {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDate(value, withTime = false) {
  const d = toDate(value);
  if (!d) return '';
  return withTime
    ? d.toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' });
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function daysSince(value) {
  const d = toDate(value);
  if (!d) return null;
  return Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
}

export function relTime(value) {
  const days = daysSince(value);
  if (days == null) return '';
  if (days <= 0) return t('time.today');
  if (days === 1) return t('time.yesterday');
  if (days < 30) return t('time.daysAgo', { n: days });
  const months = Math.floor(days / 30.44);
  if (months < 12) return t('time.monthsAgo', { n: months });
  return t('time.yearsAgo', { n: Math.floor(days / 365.25) });
}

export function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function decadeLabel(decade) {
  const d = Number(decade);
  if (!d) return '';
  return t('decade', { short: String(d).slice(2), full: d, d });
}

export function cleanName(name) {
  return String(name || '').replace(/\s+\(\d+\)$/, '').trim();
}

export function artistNames(artists = []) {
  return artists
    .map((a, i) => {
      const name = a.anv || cleanName(a.name);
      if (i === artists.length - 1) return name;
      const join = (a.join || ',').trim() || ',';
      return name + (join === ',' ? ', ' : ` ${join} `);
    })
    .join('');
}

// Server errors come with a `code`; known codes get a translated message.
export function errorMessage(code, fallback) {
  const key = `error.${code}`;
  const msg = code ? t(key) : key;
  return msg === key ? fallback || t('error.generic') : msg;
}

export async function api(path, { method = 'GET', body } = {}) {
  const opts = { method, headers: {} };
  if (method !== 'GET') {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body ?? {});
  }
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw apiError(res, data);
  return data;
}

// The error for a failed API response. Session expired or no password configured: the app
// switches to the sign-in screen.
export function apiError(res, data = {}) {
  const err = new Error(errorMessage(data.code, data.error || `HTTP ${res.status}`));
  err.status = res.status;
  err.code = data.code;
  if (data.code === 'auth' || data.code === 'no-password') {
    window.dispatchEvent(new CustomEvent('auth-required', { detail: { code: data.code, message: err.message } }));
  }
  return err;
}

let toastTimer;
// A short message at the bottom. With `action` ({ label, onClick }) it carries a button (Undo) and stays longer.
export function toast(message, { action } = {}) {
  const el = document.getElementById('toast');
  el.replaceChildren(document.createTextNode(message));
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      clearTimeout(toastTimer);
      el.hidden = true;
      action.onClick();
    });
    el.append(btn);
  }
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), action ? 6500 : 2800);
}

export function debounce(fn, ms) {
  let timer = null;
  let lastArgs = [];
  const debounced = (...args) => {
    lastArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...lastArgs);
    }, ms);
  };
  debounced.flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
      fn(...lastArgs);
    }
  };
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  return debounced;
}

// Per-device preferences (sort order, view mode...). Failing here breaks nothing.
export function pref(key, fallback) {
  try {
    const v = localStorage.getItem(`discoteca:${key}`);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

export function setPref(key, value) {
  try {
    localStorage.setItem(`discoteca:${key}`, JSON.stringify(value));
  } catch {
    /* no local storage: fine */
  }
}

export const searchIcon = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
