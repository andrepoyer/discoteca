import { api, esc } from '../util.js';
import { clearCache } from '../store.js';
import { t } from '../i18n.js';

function formHtml({ back }) {
  return `
    <form class="login" id="login-form" autocomplete="on">
      <div class="empty-disc"></div>
      <h1>${esc(document.querySelector('.brand-name')?.textContent || 'Discoteca')}</h1>
      <p class="muted">${back ? t('login.adminText') : t('login.text')}</p>
      <input type="text" name="username" value="discoteca" autocomplete="username" hidden>
      <label class="sr-only" for="login-password">${t('login.password')}</label>
      <input class="input" id="login-password" name="password" type="password" autocomplete="current-password" placeholder="${esc(t('login.password'))}" required autofocus>
      <button class="btn primary big" type="submit">${t('login.submit')}</button>
      <p class="login-error" id="login-error" role="alert" hidden></p>
      ${back ? `<a class="back-link" href="#/collection">${t('login.back')}</a>` : ''}
    </form>`;
}

function bindForm(root, next) {
  const form = root.querySelector('#login-form');
  const errorEl = root.querySelector('#login-error');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    errorEl.hidden = true;
    try {
      await api('/api/login', { method: 'POST', body: { password: form.password.value } });
      clearCache();
      if (next) location.hash = `#/${next}`;
      location.reload();
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.hidden = false;
      btn.disabled = false;
      form.password.select();
    }
  });
}

// Private site: the whole app turns into the sign-in screen.
export function showLogin({ code } = {}) {
  document.body.classList.add('locked');
  const old = document.getElementById('view');
  const view = old.cloneNode(false);
  old.replaceWith(view);
  document.title = `${t('login.title')} · ${document.querySelector('.brand-name')?.textContent || 'Discoteca'}`;

  if (code === 'no-password') {
    view.innerHTML = `
      <div class="login">
        <div class="empty-disc"></div>
        <h1>${t('login.noPasswordTitle')}</h1>
        <p class="muted">${t('login.noPasswordText')}</p>
      </div>`;
    return;
  }
  view.innerHTML = formHtml({ back: false });
  bindForm(view, null);
}

// Public catalog: sign-in is just one more screen; visitors can go back to the collection.
let loginRoot = null;

export const loginView = {
  mount(el, params) {
    loginRoot = el;
    el.innerHTML = formHtml({ back: true });
    const next = params.get('next');
    bindForm(el, next && /^[a-z]+$/.test(next) ? next : null);
  },
  // Same screen, different destination (e.g. Stats → Sync): rebuild the form.
  update(params) {
    if (loginRoot) loginView.mount(loginRoot, params);
  },
  destroy() {
    loginRoot = null;
  },
};

export async function logout() {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  clearCache();
  location.hash = '#/collection';
  location.reload();
}
