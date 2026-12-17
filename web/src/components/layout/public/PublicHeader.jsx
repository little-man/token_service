/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, NavLink } from 'react-router-dom';
import { SideSheet } from '@douyinfe/semi-ui';
import {
  ArrowUpRight,
  LayoutDashboard,
  Menu,
  UserRound,
  X,
} from 'lucide-react';
import { useHeaderBar } from '../../../hooks/common/useHeaderBar';
import { GEMROUTER_EVENTS, trackEvent } from '../../../helpers/tracking';
import LanguageSelector from '../headerbar/LanguageSelector';
import ThemeToggle from '../headerbar/ThemeToggle';
import './public-layout.css';

const noop = () => {};
const DESKTOP_MEDIA_QUERY = '(min-width: 981px)';

function isSameOriginDocsActive(href, pathname) {
  if (!href || typeof window === 'undefined') return false;

  try {
    const docsUrl = new URL(href, window.location.origin);
    if (docsUrl.origin !== window.location.origin) return false;
    const docsPath = docsUrl.pathname.replace(/\/+$/, '') || '/';
    return pathname === docsPath || pathname.startsWith(`${docsPath}/`);
  } catch {
    return false;
  }
}

function PublicNavItem({ item, mobile = false, onNavigate, pathname }) {
  const className = (isActive) =>
    [
      'gr-public-header__nav-link',
      mobile && 'gr-public-header__nav-link--mobile',
      isActive && 'is-active',
    ]
      .filter(Boolean)
      .join(' ');

  const handleNavigate = () => {
    trackEvent(GEMROUTER_EVENTS.NAV_CLICK, {
      destination: item.to || 'docs',
    });
    onNavigate?.();
  };

  if (item.to) {
    return (
      <NavLink
        to={item.to}
        onClick={handleNavigate}
        className={({ isActive }) => className(isActive)}
      >
        {item.label}
      </NavLink>
    );
  }

  const isActive = isSameOriginDocsActive(item.href, pathname);

  return (
    <a
      href={item.href}
      onClick={handleNavigate}
      className={className(isActive)}
      aria-current={isActive ? 'page' : undefined}
      target={item.openInNewTab ? '_blank' : undefined}
      rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
    >
      <span>{item.label}</span>
      {item.openInNewTab && <ArrowUpRight size={14} aria-hidden='true' />}
    </a>
  );
}

const PublicHeader = ({ onMobileMenuToggle = noop, drawerOpen = false }) => {
  const {
    userState,
    currentLang,
    location,
    systemName,
    logo,
    docsNav,
    theme,
    handleLanguageChange,
    handleThemeToggle,
    t,
  } = useHeaderBar({
    onMobileMenuToggle,
    drawerOpen,
    loadComputeStatus: false,
  });
  const [scrolled, setScrolled] = useState(false);
  const menuButtonRef = useRef(null);
  const drawerContentRef = useRef(null);
  const previouslyFocusedRef = useRef(null);

  const closeDrawer = useCallback(() => {
    if (drawerOpen) onMobileMenuToggle();
  }, [drawerOpen, onMobileMenuToggle]);

  const handlePublicThemeToggle = useCallback(
    (nextTheme) => {
      trackEvent(GEMROUTER_EVENTS.THEME_TOGGLE, { theme: nextTheme });
      handleThemeToggle(nextTheme);
    },
    [handleThemeToggle],
  );

  const handlePublicLanguageChange = useCallback(
    (language) => {
      trackEvent(GEMROUTER_EVENTS.LANGUAGE_SWITCH, { language });
      handleLanguageChange(language);
    },
    [handleLanguageChange],
  );

  const navItems = useMemo(
    () => [
      { key: 'market', label: t('模型广场'), to: '/market' },
      { key: 'trial', label: t('在线体验'), to: '/trial' },
      {
        key: 'docs',
        label: t('文档'),
        href: docsNav.href,
        openInNewTab: docsNav.openInNewTab,
      },
      { key: 'contact', label: t('联系我们'), to: '/contact' },
      { key: 'console', label: t('控制台'), to: '/console' },
      { key: 'pricing', label: t('定价'), to: '/pricing' },
    ],
    [docsNav, t],
  );

  useEffect(() => {
    const content = document.querySelector(
      '.app-main-layout > .semi-layout-content',
    );
    let frameId = 0;
    const updateScrolled = () => {
      frameId = 0;
      const nextScrolled = window.scrollY > 8 || (content?.scrollTop || 0) > 8;
      setScrolled((current) =>
        current === nextScrolled ? current : nextScrolled,
      );
    };
    const scheduleUpdate = () => {
      if (!frameId) frameId = window.requestAnimationFrame(updateScrolled);
    };

    scheduleUpdate();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    content?.addEventListener('scroll', scheduleUpdate, { passive: true });
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', scheduleUpdate);
      content?.removeEventListener('scroll', scheduleUpdate);
    };
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const closeOnDesktop = (event) => {
      if (event.matches && drawerOpen) closeDrawer();
    };

    closeOnDesktop(mediaQuery);
    mediaQuery.addEventListener('change', closeOnDesktop);
    return () => mediaQuery.removeEventListener('change', closeOnDesktop);
  }, [closeDrawer, drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    previouslyFocusedRef.current = document.activeElement;

    return () => {
      const target =
        menuButtonRef.current || previouslyFocusedRef.current || null;
      previouslyFocusedRef.current = null;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  const syncDrawerAccessibility = useCallback(() => {
    const dialog = document.querySelector(".gr-public-drawer [role='dialog']");
    if (!dialog) return;
    dialog.setAttribute('aria-label', t('导航菜单'));
    dialog.setAttribute('aria-modal', 'true');
  }, [t]);

  useEffect(() => {
    if (drawerOpen) syncDrawerAccessibility();
  }, [drawerOpen, syncDrawerAccessibility]);

  const handleDrawerVisibleChange = useCallback(
    (visible) => {
      if (!visible) return;
      syncDrawerAccessibility();
      const firstLink = drawerContentRef.current?.querySelector('a[href]');
      firstLink?.focus({ preventScroll: true });
    },
    [syncDrawerAccessibility],
  );

  const user = userState?.user;
  const displayName = user?.display_name || user?.username || t('用户');

  const renderAuthActions = (mobile = false) => {
    if (user) {
      return (
        <div
          className={`gr-public-header__account${
            mobile ? ' gr-public-header__account--mobile' : ''
          }`}
        >
          <span className='gr-public-header__user' title={displayName}>
            <UserRound size={18} aria-hidden='true' />
            <span>{displayName}</span>
          </span>
          <Link
            to='/console'
            onClick={mobile ? closeDrawer : undefined}
            className='gr-public-header__button gr-public-header__button--primary'
          >
            <LayoutDashboard size={16} aria-hidden='true' />
            <span>{t('控制台')}</span>
          </Link>
        </div>
      );
    }

    return (
      <div
        className={`gr-public-header__account${
          mobile ? ' gr-public-header__account--mobile' : ''
        }`}
      >
        <Link
          to='/login'
          onClick={mobile ? closeDrawer : undefined}
          className='gr-public-header__button gr-public-header__button--secondary'
        >
          {t('登录')}
        </Link>
        <Link
          to='/register'
          onClick={mobile ? closeDrawer : undefined}
          className='gr-public-header__button gr-public-header__button--primary'
        >
          {t('注册')}
        </Link>
      </div>
    );
  };

  return (
    <>
      <header
        className='gr-public-header'
        data-scrolled={scrolled ? 'true' : 'false'}
      >
        <div className='gr-public-header__container'>
          <Link
            to='/'
            className='gr-public-header__brand'
            aria-label={systemName}
          >
            <img
              src={logo}
              alt=''
              width='36'
              height='36'
              className='gr-public-header__brand-logo'
            />
            <span className='gr-public-header__brand-name'>{systemName}</span>
          </Link>

          <nav className='gr-public-header__nav' aria-label={t('主导航')}>
            {navItems.map((item) => (
              <PublicNavItem
                key={item.key}
                item={item}
                pathname={location.pathname}
              />
            ))}
          </nav>

          <div className='gr-public-header__actions'>
            <div className='gr-public-header__preferences'>
              <ThemeToggle
                theme={theme}
                onThemeToggle={handlePublicThemeToggle}
                t={t}
              />
              <LanguageSelector
                currentLang={currentLang}
                onLanguageChange={handlePublicLanguageChange}
              />
            </div>
            {renderAuthActions()}
          </div>

          <button
            ref={menuButtonRef}
            type='button'
            className='gr-public-header__menu-button'
            aria-label={drawerOpen ? t('关闭导航菜单') : t('打开导航菜单')}
            aria-expanded={drawerOpen}
            aria-controls='gr-public-mobile-navigation'
            onClick={onMobileMenuToggle}
          >
            {drawerOpen ? (
              <X size={22} aria-hidden='true' />
            ) : (
              <Menu size={22} aria-hidden='true' />
            )}
          </button>
        </div>
      </header>

      <SideSheet
        visible={Boolean(drawerOpen)}
        onCancel={closeDrawer}
        placement='right'
        width='min(88vw, 360px)'
        zIndex={1000}
        title={t('导航菜单')}
        aria-label={t('导航菜单')}
        className='gr-public-drawer'
        bodyStyle={{ padding: 0 }}
        wrapperExtraProps={{
          'aria-label': t('导航菜单'),
          'aria-modal': true,
        }}
        closeOnEsc
        disableScroll
        maskClosable
        motion={false}
        afterVisibleChange={handleDrawerVisibleChange}
      >
        <div
          ref={drawerContentRef}
          id='gr-public-mobile-navigation'
          className='gr-public-drawer__content'
        >
          <nav className='gr-public-drawer__nav' aria-label={t('移动端主导航')}>
            {navItems.map((item) => (
              <PublicNavItem
                key={item.key}
                item={item}
                mobile
                onNavigate={closeDrawer}
                pathname={location.pathname}
              />
            ))}
          </nav>

          <div className='gr-public-drawer__preferences'>
            <div className='gr-public-drawer__preference'>
              <span>{t('主题')}</span>
              <ThemeToggle
                theme={theme}
                onThemeToggle={handlePublicThemeToggle}
                t={t}
              />
            </div>
            <div className='gr-public-drawer__preference'>
              <span>{t('语言')}</span>
              <LanguageSelector
                currentLang={currentLang}
                onLanguageChange={handlePublicLanguageChange}
              />
            </div>
          </div>

          {renderAuthActions(true)}
        </div>
      </SideSheet>
    </>
  );
};

export default PublicHeader;
