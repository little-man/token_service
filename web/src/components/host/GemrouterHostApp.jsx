/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Mounts the Gemrouter host SPA (原型V30) for public pages: real DOM, original
 * CSS cascade and original interaction scripts. React Router drives the
 * prototype hash router; the hash router drives React navigation for in-page
 * links so both stay in sync.
 */

import { useContext, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  HEADER_HTML,
  PAGES_HTML,
  OVERLAYS_HTML,
  HOME_SOURCE_B64,
  DOCS_SOURCE_B64,
} from './generated/hostMarkup';
import { HOST_CSS } from './generated/hostStyles';
import { initHostData } from './hostData';
import { readConsoleUser } from '../../helpers/prototypeConsole';
import { UserContext } from '../../context/User';
import { syncHostSession } from './hostSession';
import { initHostFeatures, stopHostFeatures } from './hostFeatures';
import { ensureHostScripts, stopHostScripts } from './hostRuntime';
import { useHostSync } from './HostChrome';
import {
  getPrototypeTitle,
  parseHomeAnchor,
  parseLegacyPrototypeHash,
  parsePrototypePath,
  pathForPrototypeRoute,
} from '../../helpers/gemrouterRoutes';

function sendHomeAnchor(frame, hash, behavior = 'smooth') {
  const id = parseHomeAnchor(hash);
  if (!id || !frame?.contentWindow) return null;
  frame.contentWindow.postMessage(
    { grScroll: id, behavior },
    window.location.origin,
  );
  return id;
}

function rememberedHomeTarget(target) {
  if (target !== '/') return target;
  try {
    const id = sessionStorage.getItem('gr-home-anchor');
    if (parseHomeAnchor(`#${id}`)) return `/#${id}`;
  } catch {
    // Session storage is optional; the canonical home route still works.
  }
  return target;
}

export default function GemrouterHostApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [userState, userDispatch] = useContext(UserContext);
  const currentUser = readConsoleUser(userState?.user);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const pendingHomeAnchorRef = useRef(null);
  const locationRef = useRef(location);
  locationRef.current = location;
  useHostSync();

  useEffect(() => {
    syncHostSession(currentUser);
  }, [currentUser]);

  useEffect(() => {
    const initialRoute = parsePrototypePath(location.pathname);
    window.GR_currentRoute = initialRoute;
    const navigateTo = (page, sub) => {
      let path = pathForPrototypeRoute(page, sub);
      if (page === 'home' && locationRef.current.pathname !== '/') {
        path = rememberedHomeTarget(path);
      }
      if (path) navigate(path);
    };
    const navigateHash = (hash) => {
      const legacy = parseLegacyPrototypeHash(locationRef.current.pathname, hash);
      if (legacy) navigate(legacy.path);
    };
    window.GR_navigate = navigateTo;
    window.GR_navigateHash = navigateHash;
    window.GR_goPath = (path) => {
      if (path) navigate(path);
    };
    const onLinkClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest?.('a[href]');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href') || '';
      const legacy = parseLegacyPrototypeHash(locationRef.current.pathname, href);
      let target = legacy?.path || null;
      if (!target && href && !href.startsWith('#')) {
        try {
          const url = new URL(anchor.href, window.location.origin);
          if (url.origin === window.location.origin && parsePrototypePath(url.pathname)) {
            target = `${url.pathname}${url.search}${url.hash}`;
          }
        } catch {
          return;
        }
      }
      if (!target) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const isBrand = Boolean(anchor.closest('.gr2-brand'));
      if (isBrand) target = '/';
      if (!isBrand && locationRef.current.pathname !== '/') target = rememberedHomeTarget(target);
      navigate(target);
    };
    document.addEventListener('click', onLinkClick, true);
    ensureHostScripts();
    initHostFeatures({
      userDispatch,
      navigate,
      getCurrentUser: () => currentUserRef.current,
    });

    const scroller = document.querySelector('.semi-layout-content');
    const previousOverflow = scroller?.style.overflowY;
    const syncModalLock = () => {
      const locked = Boolean(
        document.querySelector(
          '#authModal.on, #pmMask.open, #cxMask.on, #trDrawer.on, .gr-account-modal.open, .gr-operation-modal.open',
        ),
      );
      if (scroller) scroller.style.overflowY = locked ? 'hidden' : previousOverflow || 'auto';
      document.querySelector('.gr-host-header')?.toggleAttribute('inert', locked);
      document.querySelector('.gr-host-pages')?.toggleAttribute('inert', locked);
      const frame = document.getElementById('homeFrame');
      if (frame) frame.toggleAttribute('inert', locked);
    };
    const modalObserver = new MutationObserver(syncModalLock);
    modalObserver.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ['class'],
    });
    syncModalLock();
    const frame = document.getElementById('homeFrame');
    const onHomeLoad = () => {
      frame?.classList.add('gr-ready');
      const loading = document.getElementById('homeLoading');
      if (loading) loading.hidden = true;
      if (locationRef.current.pathname === '/') {
        const id = parseHomeAnchor(locationRef.current.hash);
        if (id) pendingHomeAnchorRef.current = id;
        sendHomeAnchor(frame, locationRef.current.hash);
      }
    };
    const onHomeAnchorChange = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame?.contentWindow) return;
      if (locationRef.current.pathname !== '/' || event.data?.gr !== 'anchorchange') return;
      const id = parseHomeAnchor(`#${event.data.id}`);
      if (!id) return;
      if (pendingHomeAnchorRef.current && pendingHomeAnchorRef.current !== id) return;
      if (pendingHomeAnchorRef.current === id) pendingHomeAnchorRef.current = null;
      const hash = `#${id}`;
      try {
        sessionStorage.setItem('gr-home-anchor', id);
      } catch {
        // The URL remains the primary restoration mechanism.
      }
      if (locationRef.current.hash === hash) return;
      window.history.replaceState(
        window.history.state,
        '',
        `/${locationRef.current.search || ''}${hash}`,
      );
      locationRef.current = { ...locationRef.current, hash };
    };
    frame?.addEventListener('load', onHomeLoad);
    window.addEventListener('message', onHomeAnchorChange);
    document.querySelector('.gr-host-app')?.classList.remove('gr-host-booting');

    return () => {
      frame?.removeEventListener('load', onHomeLoad);
      window.removeEventListener('message', onHomeAnchorChange);
      document.removeEventListener('click', onLinkClick, true);
      if (window.GR_navigate === navigateTo) delete window.GR_navigate;
      if (window.GR_navigateHash === navigateHash) delete window.GR_navigateHash;
      if (window.GR_goPath) delete window.GR_goPath;
      modalObserver.disconnect();
      if (scroller) scroller.style.overflowY = previousOverflow;
      document.querySelector('.gr-host-header')?.removeAttribute('inert');
      document.querySelector('.gr-host-pages')?.removeAttribute('inert');
      document.getElementById('homeFrame')?.removeAttribute('inert');
      stopHostFeatures();
      stopHostScripts();
    };
    // Mount once per public-shell entry; route changes sync via hash below.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const legacy = parseLegacyPrototypeHash(location.pathname, location.hash);
    if (legacy) {
      navigate(legacy.path, { replace: true });
      return;
    }
    if (location.pathname === '/console/setting') {
      navigate('/console/personal', { replace: true });
      return;
    }
    const route = parsePrototypePath(location.pathname);
    if (!route) return;
    window.GR_currentRoute = route;
    window.GR_route?.(route);
    window.dispatchEvent(new CustomEvent('gr:routechange', { detail: route }));
    initHostData(route, currentUserRef.current);
    const savedLanguage = localStorage.getItem('gr-lang-v5') || 'zh';
    window.GR_applyLanguage?.(savedLanguage);
    const language = localStorage.getItem('gr-lang-v5') === 'en' ? 'en' : 'zh';
    document.title = getPrototypeTitle(route, language);
    const scroller = document.querySelector('.semi-layout-content');
    scroller?.scrollTo({ top: 0 });
    if (route.page === 'home' && parseHomeAnchor(location.hash)) {
      pendingHomeAnchorRef.current = parseHomeAnchor(location.hash);
      const frame = document.getElementById('homeFrame');
      requestAnimationFrame(() => sendHomeAnchor(frame, location.hash));
    } else if (route.page === 'home') {
      const frame = document.getElementById('homeFrame');
      frame?.contentWindow?.postMessage({ grScroll: 'top' }, window.location.origin);
    } else if (location.hash && !location.hash.startsWith('#/')) {
      const id = decodeURIComponent(location.hash.slice(1));
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    }
  }, [location.pathname, location.hash, navigate]);

  return (
    <div className='gr-host-app gr-host-booting'>
      <style data-gr-host-styles=''>{HOST_CSS}</style>
      <div className='gr-host-boot-status' role='status'>
        <span className='gr-spinner' aria-hidden='true' />正在加载页面…
      </div>
      <script
        id='grHomeSrc'
        type='text/plain'
        dangerouslySetInnerHTML={{ __html: HOME_SOURCE_B64 }}
      />
      <script
        id='grDocsSrc'
        type='text/plain'
        dangerouslySetInnerHTML={{ __html: DOCS_SOURCE_B64 }}
      />
      <div
        className='gr-host-header'
        dangerouslySetInnerHTML={{ __html: HEADER_HTML }}
      />
      <div
        className='gr-host-pages'
        dangerouslySetInnerHTML={{ __html: PAGES_HTML }}
      />
      <div
        className='gr-host-overlays'
        dangerouslySetInnerHTML={{ __html: OVERLAYS_HTML }}
      />
    </div>
  );
}
