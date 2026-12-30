/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Session UI and authentication lifecycle shared by the prototype header.
 */

import { updateAPI } from '../../helpers/apiClient';
import { mergeSelfResponseIntoLocalUser, setUserData } from '../../helpers';
import { safeInternalRedirectPath } from '../../helpers/auth';
import { getJson, hasHostSession, hostErrorMessage } from './hostData';
import { runHostAction } from './hostUI';

const LOGIN_RETURN_TO_KEY = 'gr-login-return-to';

function notify(message) {
  window.grToast?.(String(message));
}

export function closeHostAccountMenu() {
  const account = document.getElementById('accountMenu');
  account?.classList.remove('open');
  document
    .getElementById('accountTrigger')
    ?.setAttribute('aria-expanded', 'false');
}

export function syncHostSession(user) {
  const signedIn = Boolean(user?.id);
  const login = document.getElementById('authEntry');
  const account = document.getElementById('accountMenu');
  const mobile = document.getElementById('mnavAccount');
  if (login) login.hidden = signedIn;
  if (account) account.hidden = !signedIn;
  if (mobile) mobile.hidden = !signedIn;
  if (!signedIn) closeHostAccountMenu();
  if (!signedIn) return;
  const name = user.username || user.display_name || user.email || 'User';
  const avatar = String(name).trim().slice(0, 1).toUpperCase() || 'U';
  document.querySelectorAll('.gr-account-name').forEach((element) => {
    element.textContent = name;
  });
  document.querySelectorAll('.gr-account-avatar').forEach((element) => {
    element.textContent = avatar;
  });
}

function safeReturnTo(value) {
  return safeInternalRedirectPath(value || '/console') || '/console';
}

export function openHostLogin(returnTo = '/console') {
  if (typeof window.GR_authOpen !== 'function') return false;
  try {
    sessionStorage.setItem(LOGIN_RETURN_TO_KEY, safeReturnTo(returnTo));
  } catch {
    // Session storage can be unavailable in hardened browser contexts.
  }
  window.GR_authOpen('login');
  return true;
}

export function getHostAuthPath(path = '/login') {
  let returnTo = null;
  try {
    returnTo = sessionStorage.getItem(LOGIN_RETURN_TO_KEY);
  } catch {
    // Use the default console destination.
  }
  const authPath = path === '/register' ? '/register' : '/login';
  return `${authPath}?redirect=${encodeURIComponent(safeReturnTo(returnTo))}`;
}

function consumeLoginReturnTo(value) {
  let stored = null;
  try {
    stored = sessionStorage.getItem(LOGIN_RETURN_TO_KEY);
    sessionStorage.removeItem(LOGIN_RETURN_TO_KEY);
  } catch {
    // Fall back to the default console destination.
  }
  return safeReturnTo(value || stored);
}

export async function acceptHostLogin(data, options) {
  setUserData(data);
  updateAPI();
  options.userDispatch({ type: 'login', payload: data });
  try {
    const self = await getJson('/api/user/self');
    if (!hasHostSession()) return;
    mergeSelfResponseIntoLocalUser(self, options.userDispatch);
  } catch {
    // Login already succeeded; the periodic self refresh will retry.
  }
  window.GR_authClose?.();
  syncHostSession(data);
  options.navigate(consumeLoginReturnTo(options.returnTo));
  window.GR_applyLanguage?.(localStorage.getItem('gr-lang-v5') || 'zh');
  window.dispatchEvent(
    new CustomEvent('gr:session', { detail: { signedIn: true } }),
  );
}

export function initHostSession(bag, options) {
  const trigger = document.getElementById('accountTrigger');
  const account = document.getElementById('accountMenu');
  bag.listen(
    trigger,
    'click',
    (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const open = !account?.classList.contains('open');
      account?.classList.toggle('open', open);
      trigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
    },
    true,
  );

  bag.listen(
    document,
    'click',
    async (event) => {
      const action = event.target.closest?.('[data-account-action]');
      if (!action) {
        if (account && !account.contains(event.target)) closeHostAccountMenu();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      const name = action.dataset.accountAction;
      if (name === 'dashboard' || name === 'personal') {
        closeHostAccountMenu();
        options.navigate(
          name === 'dashboard' ? '/console' : '/console/personal',
        );
        return;
      }
      if (name !== 'logout') return;
      await runHostAction(
        action,
        async () => {
          try {
            await getJson('/api/user/logout');
          } catch (error) {
            const status = error?.response?.status || error?.status;
            if (status !== 401) {
              notify(hostErrorMessage(error, '退出失败，请稍后重试'));
              return;
            }
          }
          bag.stopCurrent?.();
          bag.stopCurrent = null;
          bag.sources.forEach((source) => source.close?.());
          bag.sources.clear();
          localStorage.removeItem('user');
          sessionStorage.setItem('gr-session-revoked', '1');
          updateAPI();
          options.userDispatch({ type: 'logout' });
          syncHostSession(null);
          closeHostAccountMenu();
          window.GR_authClose?.();
          document
            .querySelectorAll('.gr-account-modal, .gr-operation-modal')
            .forEach((element) => element.remove());
          options.navigate('/');
          window.GR_applyLanguage?.(localStorage.getItem('gr-lang-v5') || 'zh');
          window.dispatchEvent(
            new CustomEvent('gr:session', { detail: { signedIn: false } }),
          );
          notify('已退出登录');
        },
        { loadingText: '退出中…' },
      );
    },
    true,
  );

  bag.listen(document, 'keydown', (event) => {
    if (event.key !== 'Escape' || !account?.classList.contains('open')) return;
    closeHostAccountMenu();
    trigger?.focus();
  });
}
