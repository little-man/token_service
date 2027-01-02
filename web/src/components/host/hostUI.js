/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Shared loading, regional state and async-button behavior for the host UI.
 */

const pendingActions = new WeakSet();

const STATE_TEXT = {
  loading: { zh: '正在加载…', en: 'Loading…' },
  empty: { zh: '暂无数据', en: 'No data' },
  error: { zh: '数据暂不可用', en: 'Data is temporarily unavailable.' },
  unavailable: { zh: '当前功能未开放', en: 'Not available' },
};

const CONSOLE_SIDEBAR_RULES = {
  dashboard: ['console', 'detail'],
  token: ['console', 'token'],
  log: ['console', 'log'],
  midjourney: ['console', 'midjourney'],
  task: ['console', 'task'],
  playground: ['chat', 'playground'],
  video: ['video', 'minimax-h3'],
  topup: ['personal', 'topup'],
  invoice: ['personal', 'invoice'],
  personal: ['personal', 'personal'],
  routing: ['personal', 'route_policy'],
};

export function syncConsoleSidebar(adminConfig, root = document) {
  root.querySelectorAll('#p-console .csn a[data-sub]').forEach((link) => {
    const rule = CONSOLE_SIDEBAR_RULES[link.dataset.sub];
    const visible =
      !rule ||
      (adminConfig?.[rule[0]]?.enabled === true &&
        adminConfig?.[rule[0]]?.[rule[1]] === true);
    link.hidden = !visible;
    link.style.display = visible ? '' : 'none';
  });

  root.querySelectorAll('#p-console .csn .csg').forEach((group) => {
    const links = [...group.querySelectorAll('a[data-sub]')];
    if (links.length === 0) return;
    const visible = links.some((link) => !link.hidden);
    group.hidden = !visible;
    group.style.display = visible ? '' : 'none';
  });
}

function currentLanguage() {
  return localStorage.getItem('gr-lang-v5') === 'en' ? 'en' : 'zh';
}

export function setRegionState(regionOrSelector, state, message = '') {
  const region = typeof regionOrSelector === 'string'
    ? document.querySelector(regionOrSelector)
    : regionOrSelector;
  if (!region) return;
  const ready = state === 'ready';
  region.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
  region.classList.toggle('gr-region-pending', !ready);
  let overlay = region.querySelector(':scope > .gr-region-state');
  if (ready) {
    overlay?.remove();
    return;
  }
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'gr-region-state';
    region.appendChild(overlay);
  }
  overlay.setAttribute('role', state === 'error' ? 'alert' : 'status');
  const lang = currentLanguage();
  const text = message || STATE_TEXT[state]?.[lang] || STATE_TEXT.error[lang];
  const spinner = document.createElement('span');
  spinner.className = 'gr-spinner';
  spinner.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.textContent = text;
  overlay.replaceChildren(...(state === 'loading' ? [spinner, label] : [label]));
}

export async function runHostAction(button, task, options = {}) {
  if (!button) return task();
  if (pendingActions.has(button) || button.disabled) return undefined;
  pendingActions.add(button);
  const originalNodes = [...button.childNodes];
  const originalDisabled = button.disabled;
  const originalBusy = button.getAttribute('aria-busy');
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.classList.add('gr-action-pending');
  const spinner = document.createElement('span');
  spinner.className = 'gr-spinner';
  spinner.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.textContent = options.loadingText || (currentLanguage() === 'en' ? 'Working…' : '处理中…');
  button.replaceChildren(spinner, label);
  try {
    return await task();
  } finally {
    pendingActions.delete(button);
    if (button.isConnected) {
      button.replaceChildren(...originalNodes);
      button.disabled = originalDisabled;
      button.classList.remove('gr-action-pending');
      if (originalBusy == null) button.removeAttribute('aria-busy');
      else button.setAttribute('aria-busy', originalBusy);
    }
  }
}

export function debounce(callback, delay = 300) {
  let timer = null;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => callback(...args), delay);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}
