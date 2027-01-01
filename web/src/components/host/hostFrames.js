/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { mountHostLanguage, setHostLanguage } from './hostI18n';

const HOME_SCROLL_ANCHORS = new Set([
  'integration',
  'routing',
  'ecosystem',
  'cost',
  'compliance',
]);

function decodeSource(element) {
  if (!element) return '';
  const binary = atob(String(element.textContent || '').replace(/\s+/g, ''));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function initHostFrames({ onHomeAnchor } = {}) {
  const home = document.getElementById('homeFrame');
  const docs = document.getElementById('docsFrame');
  const homeSource = document.getElementById('grHomeSrc');
  const docsSource = document.getElementById('grDocsSrc');
  const disposers = new Map();
  const abort = new AbortController();

  function registerFrame(frame, kind) {
    const frameDocument = frame?.contentDocument;
    if (!frameDocument?.body) return;
    disposers.get(frame)?.();
    const disposeLanguage = mountHostLanguage(frameDocument.body, kind);
    const onAnchorClick = (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest?.('a[href^="#"]');
      if (!anchor) return;
      let id;
      try {
        id = decodeURIComponent((anchor.getAttribute('href') || '').slice(1));
      } catch {
        return;
      }
      if (id === 'top') {
        // srcdoc 文档的 base URL 继承父页面，原生 #top 锚点会在 iframe 内
        // 重新加载整个宿主应用；页脚 logo 只应平滑滚动到当前页顶部。
        event.preventDefault();
        event.stopImmediatePropagation();
        frameDocument.defaultView?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (!HOME_SCROLL_ANCHORS.has(id)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onHomeAnchor?.(id);
    };
    if (kind === 'home' && onHomeAnchor) {
      frameDocument.addEventListener('click', onAnchorClick, true);
    }
    disposers.set(frame, () => {
      disposeLanguage();
      frameDocument.removeEventListener('click', onAnchorClick, true);
    });
    frameDocument
      .querySelectorAll('header.header, .nav')
      .forEach((element) => {
        element.style.display = 'none';
      });
    frame.classList.add('gr-ready');
    const loading = document.getElementById(
      kind === 'home' ? 'homeLoading' : 'docsLoading',
    );
    if (loading) loading.hidden = true;
  }

  function mountHome() {
    if (!home || !homeSource || home.__grMounted) return;
    home.__grMounted = true;
    const source = decodeSource(homeSource);
    home.srcdoc = source.replace(
      '</head>',
      '<style>@media (min-width:981px){#home .hero-copy{padding-top:76px}}</style></head>',
    );
  }

  function mountDocs() {
    if (!docs || !docsSource || docs.__grMounted) return;
    docs.__grMounted = true;
    const html = decodeSource(docsSource);
    const fallback = `${window.location.origin.replace(/\/$/, '')}/v1`;
    docs.srcdoc = html.replace(/%%GR_API_BASE%%/g, fallback);
    fetch('/api/status', { signal: abort.signal })
      .then((response) => response.json())
      .then((payload) => {
        const status = payload?.data ? payload.data : payload;
        const server = String(status?.server_address || '').replace(/\/$/, '');
        if (!server) return;
        const base = server.endsWith('/v1') ? server : `${server}/v1`;
        if (base !== fallback)
          docs.srcdoc = html.replace(/%%GR_API_BASE%%/g, base);
      })
      .catch(() => {});
  }

  const onHomeLoad = () => registerFrame(home, 'home');
  const onDocsLoad = () => registerFrame(docs, 'docs');
  home?.addEventListener('load', onHomeLoad);
  docs?.addEventListener('load', onDocsLoad);

  const onMessage = (event) => {
    const fromHome = home && event.source === home.contentWindow;
    const fromDocs = docs && event.source === docs.contentWindow;
    if (!fromHome && !fromDocs) return;
    if (event.origin !== window.location.origin) return;
    const data = event.data || {};
    if (data.grReady)
      registerFrame(fromHome ? home : docs, fromHome ? 'home' : 'docs');
    if (typeof data.grGo === 'string' && data.grGo) {
      // grGoForcePage bypasses GR_goPath's home-anchor shortcuts (e.g. /contact
      // scrolling to #integration) and always performs a real route navigation.
      if (data.grGoForcePage && window.GR_navigate)
        window.GR_navigate(data.grGo.replace(/^\//, ''));
      else if (window.GR_goPath) window.GR_goPath(data.grGo);
      else if (data.grGo.startsWith('/')) window.location.href = data.grGo;
    }
    if (typeof data.grLang === 'number') {
      setHostLanguage(
        data.grLang === 0 ? 'en' : data.grLang === 2 ? 'zh-TW' : 'zh',
      );
    }
  };
  window.addEventListener('message', onMessage);

  const onRouteChange = (event) => {
    if (event.detail?.page === 'home') mountHome();
    if (event.detail?.page === 'docs') mountDocs();
  };
  window.addEventListener('gr:routechange', onRouteChange);
  mountHome();
  if (window.GR_currentRoute?.page === 'docs') mountDocs();

  return () => {
    abort.abort();
    home?.removeEventListener('load', onHomeLoad);
    docs?.removeEventListener('load', onDocsLoad);
    window.removeEventListener('message', onMessage);
    window.removeEventListener('gr:routechange', onRouteChange);
    for (const dispose of disposers.values()) dispose();
    disposers.clear();
  };
}
