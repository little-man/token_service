/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * HostChrome: the prototype's unified site header (.head) plus overlays,
 * shared by every public page including the home page. useHostSync keeps
 * the React theme/i18n contexts in sync with the prototype skin/lang
 * controls so both stacks always render the same state.
 */

import { useContext, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSetTheme } from '../../context/Theme';
import { ensureHostScripts, stopHostScripts } from './hostRuntime';
import { initHostFeatures, stopHostFeatures } from './hostFeatures';
import { isolateClosedAuthFormsMarkup } from './hostMarkupSafety';
import {
  getHostLanguage,
  installHostLanguageSync,
  mountHostLanguage,
  setHostLanguage,
} from './hostI18n';
import { openHostLogin, syncHostSession } from './hostSession';
import { readConsoleUser } from '../../helpers/prototypeConsole';
import { UserContext } from '../../context/User';
import { HEADER_HTML, OVERLAYS_HTML } from './generated/hostMarkup';
import { HOST_CSS } from './generated/hostStyles';
import '../layout/public/public-layout.css';
import {
  parseLegacyPrototypeHash,
  parsePrototypePath,
} from '../../helpers/gemrouterRoutes';

const HOST_OVERLAYS_HTML = isolateClosedAuthFormsMarkup(OVERLAYS_HTML);

export function useHostSync() {
  const setTheme = useSetTheme();
  const { i18n } = useTranslation();
  useEffect(() => {
    const onSkin = (event) => {
      const skin = event.detail?.skin;
      if (skin === 'light' || skin === 'dark') setTheme(skin);
    };
    window.addEventListener('gr:skin', onSkin);
    return () => window.removeEventListener('gr:skin', onSkin);
  }, [setTheme]);
  useEffect(() => installHostLanguageSync(i18n), [i18n]);
}

export function GemrouterStandaloneShell({ children, title }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [userState, userDispatch] = useContext(UserContext);
  const currentUser = readConsoleUser(userState?.user);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  useEffect(() => {
    syncHostSession(currentUser);
  }, [currentUser]);

  useEffect(() => {
    document.title = `${title} · gemrouter`;
  }, [title]);

  useEffect(() => {
    ensureHostScripts();
    const onAuthEntry = (event) => {
      if (!event.target.closest?.('#authEntry')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      navigate('/login');
    };
    document.addEventListener('click', onAuthEntry, true);
    initHostFeatures({
      userDispatch,
      navigate,
      getCurrentUser: () => currentUserRef.current,
    });
    return () => {
      document.removeEventListener('click', onAuthEntry, true);
      stopHostFeatures();
      stopHostScripts();
    };
  }, [navigate, userDispatch]);

  return (
    <div className='gr-standalone-shell'>
      <main className='gr-standalone-main'>{children}</main>
      <footer className='gr-standalone-footer'>
        <Link to='/' className='gr-standalone-footer__brand'>
          <img
            src='/gemrouter/logo.svg'
            alt='gemrouter'
            width='24'
            height='24'
            style={{ height: '24px', width: 'auto', display: 'block' }}
          />
        </Link>
        <span>© {new Date().getFullYear()} gemrouter</span>
        <nav aria-label={t('页脚导航')}>
          <Link to='/user-agreement'>{t('用户协议')}</Link>
          <Link to='/privacy-policy'>{t('隐私政策')}</Link>
        </nav>
      </footer>
    </div>
  );
}

export default function HostChrome({ standalone = false }) {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const standaloneRef = useRef(standalone);
  const [userState] = useContext(UserContext);
  const currentUserRef = useRef(null);
  standaloneRef.current = standalone;
  currentUserRef.current = readConsoleUser(userState?.user);
  useHostSync();

  useEffect(() => {
    const root = rootRef.current;
    const unmountLanguage = mountHostLanguage(root);
    setHostLanguage(getHostLanguage());
    const onLinkClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest?.('a[href]');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href') || '';
      const legacy = parseLegacyPrototypeHash(window.location.pathname, href);
      let target = legacy?.path;
      if (!target && href && !href.startsWith('#')) {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin === window.location.origin && parsePrototypePath(url.pathname)) {
          target = `${url.pathname}${url.search}${url.hash}`;
        }
      }
      if (!target) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (anchor.closest('.gr2-brand')) target = '/';
      if (
        !standaloneRef.current &&
        !currentUserRef.current &&
        new URL(target, window.location.origin).pathname.startsWith('/console')
      ) {
        if (!openHostLogin(target)) {
          navigate(`/login?redirect=${encodeURIComponent(target)}`);
        }
        return;
      }
      navigate(target);
    };
    root?.addEventListener('click', onLinkClick, true);
    return () => {
      root?.removeEventListener('click', onLinkClick, true);
      unmountLanguage();
    };
  }, [navigate]);

  return (
    <div
      className={`gr-host-chrome${standalone ? ' gr-host-chrome--standalone' : ''}`}
      data-gr-host-chrome=''
      ref={rootRef}
    >
      <style data-gr-host-styles=''>{HOST_CSS}</style>
      <div
        className='gr-host-header'
        dangerouslySetInnerHTML={{ __html: HEADER_HTML }}
      />
      <div
        className='gr-host-overlays'
        dangerouslySetInnerHTML={{ __html: HOST_OVERLAYS_HTML }}
      />
    </div>
  );
}
