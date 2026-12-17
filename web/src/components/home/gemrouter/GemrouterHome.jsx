/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusContext } from '../../../context/Status';
import { useActualTheme } from '../../../context/Theme';
import { GEMROUTER_EVENTS, trackEvent } from '../../../helpers/tracking';
import prototypeStyles from '../../../../reference/gemrouter/prototype.css?raw';
import ctaPhoto from './generated/assets/cta-nebula.jpg';
import {
  FOOTER_MARKUP,
  SECTION_MARKUP,
} from './generated/prototypeMarkup';
import HostChrome from '../../host/HostChrome';
import { useGemFlow } from './useGemFlow';
import useHomeInteractions from './useHomeInteractions';
import './gemrouter-home.css';

function PrototypeMarkup({ html, className = '' }) {
  return (
    <div
      className={`gr-prototype-mount ${className}`}
      // The generator only extracts trusted, static markup from the supplied prototype.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export default function GemrouterHome() {
  const [statusState] = useContext(StatusContext);
  const { i18n } = useTranslation();
  const actualTheme = useActualTheme();
  const theme = actualTheme === 'light' ? 'light' : 'dark';
  const rootRef = useRef(null);
  const serverAddress = statusState?.status?.server_address;
  const language = i18n.language || 'en';

  useHomeInteractions(rootRef, { serverAddress, language, i18n });
  useGemFlow(rootRef, theme);

  useLayoutEffect(() => {
    const html = document.documentElement;
    const previous = html.getAttribute('data-skin');
    html.setAttribute('data-skin', theme);
    return () => {
      if (previous) html.setAttribute('data-skin', previous);
      else html.removeAttribute('data-skin');
    };
  }, [theme]);

  useEffect(() => {
    trackEvent(GEMROUTER_EVENTS.HOME_VIEW, {
      locale: language,
      skin: theme,
      viewport: window.innerWidth,
    });
  }, [language, theme]);

  const sections = Object.entries(SECTION_MARKUP).map(([key, markup]) => (
    <PrototypeMarkup
      key={key}
      className={`gr-prototype-${key}`}
      html={markup.replaceAll('__GR_CTA_PHOTO__', ctaPhoto)}
    />
  ));

  return (
    <>
      {/* Unified prototype site header, identical on every public page. */}
      <HostChrome />
      <div className='gr-home' data-theme={theme} ref={rootRef}>
        <style data-gr-prototype-styles=''>{prototypeStyles}</style>
        <main>
          {sections}
          <PrototypeMarkup html={FOOTER_MARKUP} className='gr-prototype-footer' />
        </main>
      </div>
    </>
  );
}
