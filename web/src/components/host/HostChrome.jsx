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
import {
  getHostLanguage,
  installHostLanguageSync,
  mountHostLanguage,
  setHostLanguage,
} from './hostI18n';
import { syncHostSession } from './hostSession';
import { readConsoleUser } from '../../helpers/prototypeConsole';
import { UserContext } from '../../context/User';
import { HEADER_HTML, OVERLAYS_HTML } from './generated/hostMarkup';
import { HOST_CSS } from './generated/hostStyles';
import '../layout/public/public-layout.css';
import {
  parseLegacyPrototypeHash,
  parsePrototypePath,
} from '../../helpers/gemrouterRoutes';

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
      <HostChrome />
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

export default function HostChrome() {
  const navigate = useNavigate();
  useHostSync();

  useEffect(() => {
    ensureHostScripts();
    const unmountLanguage = mountHostLanguage(
      document.querySelector('.gr-host-chrome'),
    );
    const route = parsePrototypePath(window.location.pathname);
    window.GR_currentRoute = route;
    if (route) window.GR_route?.(route);
    setHostLanguage(getHostLanguage());
    window.dispatchEvent(new CustomEvent('gr:routechange', { detail: route }));
    const onLinkClick = (event) => {
      const anchor = event.target.closest?.('a[href]');
      if (!anchor) return;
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
      navigate(target);
    };
    document.addEventListener('click', onLinkClick, true);
    return () => {
      document.removeEventListener('click', onLinkClick, true);
      unmountLanguage();
    };
  }, [navigate]);

  return (
    <div className='gr-host-chrome'>
      <style data-gr-host-styles=''>{HOST_CSS}</style>
      <div dangerouslySetInnerHTML={{ __html: HEADER_HTML }} />
      <div dangerouslySetInnerHTML={{ __html: OVERLAYS_HTML }} />
    </div>
  );
}
