/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Shared runtime for the mounted prototype. Every mount starts with the full
 * host DOM and receives a fresh set of page listeners; unmount releases all
 * listeners, timers, observers and chart resources created by the scripts.
 */

import { HOST_SCRIPTS } from './generated/hostScripts';

let disposeActiveRuntime = null;

function trackRuntime() {
  const disposers = [];
  const listeners = [];
  const timeouts = new Set();
  const intervals = new Set();
  const frames = new Set();
  const observers = new Set();
  const htmlOverflow = document.documentElement.style.overflow;
  const bodyOverflow = document.body.style.overflow;
  const bodyHadHome = document.body.classList.contains('gr-home');
  const bodyHadLock = document.body.classList.contains('cx-lock');

  for (const target of [window, document]) {
    const originalAdd = target.addEventListener;
    const originalRemove = target.removeEventListener;
    target.addEventListener = function (type, listener, options) {
      listeners.push({ target, type, listener, options });
      return originalAdd.call(this, type, listener, options);
    };
    disposers.push(() => {
      target.addEventListener = originalAdd;
      target.removeEventListener = originalRemove;
    });
  }

  const originalSetTimeout = window.setTimeout;
  const originalClearTimeout = window.clearTimeout;
  window.setTimeout = function (callback, delay, ...args) {
    const id = originalSetTimeout.call(window, callback, delay, ...args);
    timeouts.add(id);
    return id;
  };
  disposers.push(() => {
    window.setTimeout = originalSetTimeout;
    window.clearTimeout = originalClearTimeout;
  });

  const originalSetInterval = window.setInterval;
  const originalClearInterval = window.clearInterval;
  window.setInterval = function (callback, delay, ...args) {
    const id = originalSetInterval.call(window, callback, delay, ...args);
    intervals.add(id);
    return id;
  };
  disposers.push(() => {
    window.setInterval = originalSetInterval;
    window.clearInterval = originalClearInterval;
  });

  const originalRequestFrame = window.requestAnimationFrame;
  const originalCancelFrame = window.cancelAnimationFrame;
  if (originalRequestFrame && originalCancelFrame) {
    window.requestAnimationFrame = function (callback) {
      const id = originalRequestFrame.call(window, callback);
      frames.add(id);
      return id;
    };
    disposers.push(() => {
      window.requestAnimationFrame = originalRequestFrame;
      window.cancelAnimationFrame = originalCancelFrame;
    });
  }

  for (const name of ['MutationObserver', 'IntersectionObserver', 'ResizeObserver']) {
    const Original = window[name];
    if (!Original) continue;
    window[name] = new Proxy(Original, {
      construct(target, args) {
        const observer = Reflect.construct(target, args);
        observers.add(observer);
        return observer;
      },
    });
    disposers.push(() => {
      window[name] = Original;
    });
  }

  return () => {
    window.__grI18nStop?.();
    window.__tbChart?.dispose?.();
    window.__tbChart = undefined;
    window.__grMarket = undefined;
    window.__grMarketCount = undefined;
    window.__grMarketVendorCount = undefined;
    window.GR_route = undefined;
    window.GR_currentRoute = undefined;
    listeners.forEach(({ target, type, listener, options }) => {
      target.removeEventListener(type, listener, options);
    });
    timeouts.forEach((id) => originalClearTimeout.call(window, id));
    intervals.forEach((id) => originalClearInterval.call(window, id));
    frames.forEach((id) => originalCancelFrame?.call(window, id));
    observers.forEach((observer) => observer.disconnect?.());
    disposers.reverse().forEach((dispose) => dispose());
    document.documentElement.style.overflow = htmlOverflow;
    document.body.style.overflow = bodyOverflow;
    document.body.classList.toggle('gr-home', bodyHadHome);
    document.body.classList.toggle('cx-lock', bodyHadLock);
  };
}

export function stopHostScripts() {
  if (!disposeActiveRuntime) return;
  const dispose = disposeActiveRuntime;
  disposeActiveRuntime = null;
  dispose();
}

export function ensureHostScripts() {
  stopHostScripts();
  try {
    if (!localStorage.getItem('gr-lang-v5')) {
      const lng = localStorage.getItem('i18nextLng') || 'zh-CN';
      localStorage.setItem(
        'gr-lang-v5',
        lng.toLowerCase().startsWith('zh') ? 'zh' : 'en',
      );
    }
  } catch {
    // localStorage unavailable; prototype defaults apply.
  }

  const dispose = trackRuntime();
  disposeActiveRuntime = dispose;
  for (const script of HOST_SCRIPTS) {
    try {
      // Original prototype scripts, executed in document order after all DOM exists.
      new Function(script.code)(); // eslint-disable-line no-new-func
    } catch (error) {
      console.error(`[gemrouter-host] script ${script.id} failed`, error);
    }
  }
  window.dispatchEvent(new Event('gr:hostready'));
}
