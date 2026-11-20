import { api, esc } from '../util.js';
import { t } from '../i18n.js';

// Sign-in screen: shown when the API says a login is needed (or no password is configured).
export function showLogin({ code } = {}) {
  document.body.classList.add('locked');
  const old = document.getElementById('view');
  const view = old.cloneNode(false);
  old.replaceWith(view);
  document.title = `${t('login.title')} · Discoteca`;

  if (code === 'no-password') {
    view.innerHTML = `
      <div class="login">
        <div class="empty-disc"></div>
        <h1>${t('login.noPasswordTitle')}</h1>
        <p class="muted">${t('login.noPasswordText')}</p>
      </div>`;
    return;
  }

  view.innerHTML = `
    <form class="login" id="login-form" autocomplete="on">
      <div class="empty-disc"></div>
      <h1>Discoteca</h1>
      <p class="muted">${t('login.text')}</p>
      <input type="text" name="username" value="discoteca" autocomplete="username" hidden>
      <label class="sr-only" for="login-password">${t('login.password')}</label>
      <input class="input" id="login-password" name="password" type="password" autocomplete="current-password" placeholder="${esc(t('login.password'))}" required autofocus>
      <button class="btn primary big" type="submit">${t('login.submit')}</button>
      <p class="login-error" id="login-error" role="alert" hidden></p>
    </form>`;

  const form = view.querySelector('#login-form');
  const errorEl = view.querySelector('#login-error');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    errorEl.hidden = true;
    try {
      await api('/api/login', { method: 'POST', body: { password: form.password.value } });
      location.reload();
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.hidden = false;
      btn.disabled = false;
      form.password.select();
    }
  });
}

export async function logout() {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  location.reload();
}
