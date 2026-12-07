import { store, onStatus, startSync } from '../store.js';
import { esc, num, fmtDate, relTime, toast } from '../util.js';
import { t, lang, setLang, LANGS, currency, setCurrency, CURRENCIES, locale } from '../i18n.js';
import { syncMessage } from './collection.js';
import { logout } from './login.js';

let root = null;
let unsubscribe = null;

function pct(a, b) {
  return b ? Math.min(100, Math.round((a / b) * 100)) : 0;
}

function syncError(s) {
  if (!s.error) return '';
  const key = `syncError.${s.errorCode}`;
  const msg = s.errorCode ? t(key) : key;
  return msg === key ? s.error : msg;
}

function setupHtml() {
  return `
    <div class="card-box">
      <h2>${t('sync.setupTitle')}</h2>
      <ol>
        <li>${t('sync.setupStep1')}</li>
        <li>${t('sync.setupStep2')}</li>
        <li>${t('sync.setupStep3')}</li>
      </ol>
      <p class="muted small" style="margin-top:14px">${t('sync.setupNote')}</p>
    </div>`;
}

function settingsHtml() {
  let names = null;
  try {
    names = new Intl.DisplayNames([locale()], { type: 'currency' });
  } catch {
    /* older browsers: show the code only */
  }
  const cur = currency();
  return `
    <div class="card-box" style="margin-top:16px">
      <h2>${t('settings.title')}</h2>
      <div class="form-grid settings">
        <div class="field">
          <label for="set-lang">${t('settings.language')}</label>
          <select class="input" id="set-lang">
            ${Object.entries(LANGS).map(([k, label]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="set-currency">${t('settings.currency')}</label>
          <select class="input" id="set-currency">
            ${CURRENCIES.map((c) => `<option value="${c}" ${c === cur ? 'selected' : ''}>${c}${names ? ` · ${esc(names.of(c))}` : ''}</option>`).join('')}
          </select>
        </div>
      </div>
      <p class="muted small" style="margin:10px 0 14px">${t('settings.note')}</p>
      <button type="button" class="btn" data-logout>${t('settings.logout')}</button>
    </div>
    <div class="card-box" style="margin-top:16px">
      <h2>${t('export.title')}</h2>
      <p class="muted small" style="margin:0 0 14px">${t('export.text')}</p>
      <div class="export-links">
        <a class="btn" href="/api/export?format=csv" download>${t('export.csv')}</a>
        <a class="btn" href="/api/export?format=json" download>${t('export.json')}</a>
      </div>
    </div>`;
}

function render(status = store.status) {
  if (!root || !status) return;
  const s = status.sync || {};
  const running = s.running;
  const etaSec = s.phase === 'details' ? (s.detailsTotal - s.detailsDone) * (status.hasToken ? 1.3 : 2.7) : 0;
  const eta = etaSec > 90 ? t('sync.etaMin', { n: Math.round(etaSec / 60) }) : etaSec > 0 ? t('sync.etaSoon') : '';
  const collectionDone = s.phase === 'details' || s.phase === 'done';
  const error = syncError(s);

  root.querySelector('#sync-main').innerHTML = !status.configured
    ? setupHtml()
    : `
    <div class="card-box">
      <h2>${status.username ? t('sync.collectionOf', { user: `<span style="color:var(--accent)">${esc(status.username)}</span>` }) : t('sync.collection')}</h2>
      <p class="muted">${
        status.lastSync ? t('sync.lastSync', { when: relTime(status.lastSync), date: fmtDate(status.lastSync, true) }) : t('sync.never')
      } ${status.counts.items ? t('sync.recordsHere', { n: num(status.counts.items) }) : ''}</p>

      <div class="sync-steps" ${running || s.phase ? '' : 'hidden'}>
        <div class="sync-step">
          <div class="row"><span>${t('sync.stepList')}</span><span>${collectionDone ? t('sync.done') : s.pages ? t('sync.pageOf', { page: s.page, pages: s.pages }) : '…'}</span></div>
          <div class="progress"><span style="width:${collectionDone ? 100 : pct(s.page, s.pages)}%"></span></div>
        </div>
        <div class="sync-step">
          <div class="row"><span>${t('sync.stepDetails')}</span><span>${
            s.phase === 'done'
              ? t('sync.done')
              : s.detailsTotal
                ? `${t('sync.nOfTotal', { n: s.detailsDone, total: s.detailsTotal })}${eta ? ` · ${eta}` : ''}`
                : collectionDone
                  ? t('sync.nothingPending')
                  : t('sync.waiting')
          }</span></div>
          <div class="progress"><span style="width:${s.phase === 'done' ? 100 : pct(s.detailsDone, s.detailsTotal)}%"></span></div>
        </div>
      </div>

      <p class="sync-message ${error ? 'sync-error' : ''}">${esc(error ? t('sync.error', { msg: error }) : running ? syncMessage(s) : '')}</p>

      <button type="button" class="btn primary big" data-sync ${running ? 'disabled' : ''}>
        ${running ? t('sync.running') : status.lastSync ? t('sync.again') : t('sync.import')}
      </button>
      ${!running && status.counts.detailsMissing ? `<p class="muted small" style="margin-top:10px">${t('sync.missingDetails', { n: status.counts.detailsMissing })}</p>` : ''}
      ${running ? `<p class="muted small" style="margin-top:10px">${t('sync.runningNote')}</p>` : ''}
    </div>`;

  root.querySelector('#sync-side').innerHTML = `
    <div class="card-box">
      <h2>${t('sync.howTitle')}</h2>
      <ul>
        <li>${t('sync.how1')}</li>
        <li>${t('sync.how2', { n: status.hasToken ? 60 : 25 })}</li>
        <li>${t('sync.how3')}</li>
        <li>${t('sync.how4')}</li>
        <li>${t('sync.how5')}</li>
        <li>${t('sync.how6')}</li>
      </ul>
      <p class="muted small" style="margin:12px 0 0">${
        status.hasToken ? t('sync.tokenOk') : status.configured ? t('sync.tokenMissing') : t('sync.notConfigured')
      }</p>
      <p class="muted small" style="margin:8px 0 0">${t('sync.attribution')}</p>
    </div>
    ${settingsHtml()}`;
}

export const syncView = {
  mount(el) {
    root = el;
    el.innerHTML = `
      <header class="page-head">
        <h1>${t('sync.title')}</h1>
        <p>${t('sync.intro')}</p>
      </header>
      <div class="sync-layout">
        <div id="sync-main"></div>
        <div id="sync-side"></div>
      </div>`;
    render();
    el.addEventListener('change', (e) => {
      if (e.target.id === 'set-lang') setLang(e.target.value);
      if (e.target.id === 'set-currency') {
        setCurrency(e.target.value);
        toast(t('settings.saved'));
      }
    });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-logout]')) {
        logout();
        return;
      }
      const btn = e.target.closest('[data-sync]');
      if (!btn) return;
      btn.disabled = true;
      try {
        await startSync();
      } catch (err) {
        toast(err.message);
        btn.disabled = false;
      }
    });
    unsubscribe = onStatus(render);
  },
  destroy() {
    unsubscribe?.();
    root = null;
  },
};
