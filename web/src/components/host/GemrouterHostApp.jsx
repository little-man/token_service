/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Mounts the Gemrouter host SPA (原型V30) for public pages: real DOM, original
 * CSS cascade and original interaction scripts. React Router drives the
 * prototype hash router; the hash router drives React navigation for in-page
 * links so both stay in sync.
 */

import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import PublicRecharge from '../recharge/PublicRecharge';
import { safeInternalRedirectPath } from '../../helpers/auth';
import {
  PAGES_HTML,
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
import { initHostFrames } from './hostFrames';
import {
  getHostLanguage,
  mountHostLanguage,
  setHostLanguage,
} from './hostI18n';
import {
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

export default function GemrouterHostApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [userState, userDispatch] = useContext(UserContext);
  const currentUser = readConsoleUser(userState?.user);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const rootRef = useRef(null);
  const [pricingMount, setPricingMount] = useState(null);
  const pendingHomeAnchorRef = useRef(null);
  const homeFrameReadyRef = useRef(false);
  const locationRef = useRef(location);
  locationRef.current = location;

  useEffect(() => {
    syncHostSession(currentUser);
  }, [currentUser]);

  useEffect(() => {
    const root = rootRef.current;
    const initialRoute = parsePrototypePath(location.pathname);
    window.GR_currentRoute = initialRoute;
    const navigateHomeAnchor = (id) => {
      const anchor = parseHomeAnchor(`#${id}`);
      if (!anchor || locationRef.current.pathname !== '/') return;
      const hash = `#${anchor}`;
      if (locationRef.current.hash === hash) {
        sendHomeAnchor(document.getElementById('homeFrame'), hash);
        return;
      }
      navigate({
        pathname: '/',
        search: locationRef.current.search,
        hash,
      });
    };
    const navigateTo = (page, sub) => {
      const path = pathForPrototypeRoute(page, sub);
      if (path) navigate(path);
    };
    const navigateHash = (hash) => {
      const legacy = parseLegacyPrototypeHash(
        locationRef.current.pathname,
        hash,
      );
      if (legacy) navigate(legacy.path);
    };
    window.GR_navigate = navigateTo;
    window.GR_navigateHash = navigateHash;
    window.GR_goPath = (path) => {
      if (!path) return;
      if (path === '/contact' && locationRef.current.pathname === '/') {
        navigateHomeAnchor('integration');
        return;
      }
      navigate(path);
    };
    const onLinkClick = (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = event.target.closest?.('a[href]');
      if (
        !anchor ||
        anchor.target === '_blank' ||
        anchor.hasAttribute('download')
      )
        return;
      const href = anchor.getAttribute('href') || '';
      const legacy = parseLegacyPrototypeHash(
        locationRef.current.pathname,
        href,
      );
      let target = legacy?.path || null;
      if (!target && href && !href.startsWith('#')) {
        try {
          const url = new URL(anchor.href, window.location.origin);
          if (url.origin === window.location.origin) {
            target = `${url.pathname}${url.search}${url.hash}`;
          }
        } catch {
          return;
        }
      }
      target = safeInternalRedirectPath(target);
      if (!target) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const isBrand = Boolean(anchor.closest('.gr2-brand'));
      if (isBrand) target = '/';
      navigate(target);
    };
    root?.addEventListener('click', onLinkClick, true);
    ensureHostScripts();
    initHostFeatures({
      userDispatch,
      navigate,
      getCurrentUser: () => currentUserRef.current,
    });
    const unmountLanguage = mountHostLanguage(root);
    const disposeFrames = initHostFrames({
      onHomeAnchor: navigateHomeAnchor,
    });

    const scroller = document.querySelector('.semi-layout-content');
    const previousOverflow = scroller?.style.overflowY;
    const syncModalLock = () => {
      const locked = Boolean(
        document.querySelector(
          '#authModal.on, #pmMask.open, #cxMask.on, #trDrawer.on, .gr-account-modal.open, .gr-operation-modal.open',
        ),
      );
      if (scroller)
        scroller.style.overflowY = locked
          ? 'hidden'
          : previousOverflow || 'auto';
      document
        .querySelector('[data-gr-host-chrome] .gr-host-header')
        ?.toggleAttribute('inert', locked);
      document
        .querySelector('.gr-host-pages')
        ?.toggleAttribute('inert', locked);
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
      homeFrameReadyRef.current = true;
      frame?.classList.add('gr-ready');
      const loading = document.getElementById('homeLoading');
      if (loading) loading.hidden = true;
      if (locationRef.current.pathname === '/') {
        const id = parseHomeAnchor(locationRef.current.hash);
        pendingHomeAnchorRef.current = id;
        if (id) sendHomeAnchor(frame, locationRef.current.hash, 'auto');
      }
    };
    const onHomeAnchorChange = (event) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frame?.contentWindow
      )
        return;
      if (
        locationRef.current.pathname !== '/' ||
        event.data?.gr !== 'anchorchange'
      )
        return;
      const id = parseHomeAnchor(`#${event.data.id}`);
      if (!id) return;
      if (pendingHomeAnchorRef.current && pendingHomeAnchorRef.current !== id)
        return;
      if (pendingHomeAnchorRef.current === id)
        pendingHomeAnchorRef.current = null;
      const hash = `#${id}`;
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
    root?.classList.remove('gr-host-booting');

    return () => {
      frame?.removeEventListener('load', onHomeLoad);
      window.removeEventListener('message', onHomeAnchorChange);
      root?.removeEventListener('click', onLinkClick, true);
      if (window.GR_navigate === navigateTo) delete window.GR_navigate;
      if (window.GR_navigateHash === navigateHash)
        delete window.GR_navigateHash;
      if (window.GR_goPath) delete window.GR_goPath;
      modalObserver.disconnect();
      if (scroller) scroller.style.overflowY = previousOverflow;
      document
        .querySelector('[data-gr-host-chrome] .gr-host-header')
        ?.removeAttribute('inert');
      document.querySelector('.gr-host-pages')?.removeAttribute('inert');
      document.getElementById('homeFrame')?.removeAttribute('inert');
      unmountLanguage();
      disposeFrames();
      stopHostFeatures();
      stopHostScripts();
    };
    // Mount once per public-shell entry; route changes sync via hash below.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (location.pathname !== '/pricing') {
      setPricingMount(null);
      return;
    }
    setPricingMount(document.getElementById('grPricingRechargeMount'));
  }, [location.pathname]);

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
    setHostLanguage(getHostLanguage());
    const scroller = document.querySelector('.semi-layout-content');
    const frame = document.getElementById('homeFrame');
    const homeAnchor =
      route.page === 'home' ? parseHomeAnchor(location.hash) : null;
    pendingHomeAnchorRef.current = homeAnchor;
    if (route.page === 'home' && homeAnchor) {
      if (homeFrameReadyRef.current) {
        requestAnimationFrame(() =>
          sendHomeAnchor(frame, location.hash, 'smooth'),
        );
      }
    } else if (route.page === 'home') {
      scroller?.scrollTo({ top: 0 });
      frame?.contentWindow?.postMessage(
        { grScroll: 'top', behavior: 'auto' },
        window.location.origin,
      );
    } else {
      scroller?.scrollTo({ top: 0 });
    }
    if (
      route.page !== 'home' &&
      location.hash &&
      !location.hash.startsWith('#/')
    ) {
      const id = decodeURIComponent(location.hash.slice(1));
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView(),
      );
    }
  }, [location.pathname, location.hash, navigate]);

  return (
    <div className='gr-host-app gr-host-booting' ref={rootRef}>
      <style data-gr-host-styles=''>{HOST_CSS}</style>
      <div className='gr-host-boot-status' role='status'>
        <span className='gr-spinner' aria-hidden='true' />
        正在加载页面…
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
        className='gr-host-pages'
        dangerouslySetInnerHTML={{ __html: PAGES_HTML }}
      />
      {pricingMount ? createPortal(<PublicRecharge />, pricingMount) : null}
    </div>
  );
}
