/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import { AudioLines, Image, MessageSquareText, Video } from 'lucide-react';
import { useActualTheme } from '../../context/Theme';
import { getSystemName } from '../../helpers/appBasics';
import './pages.css';

export function PageShell({ className = '', children }) {
  const theme = useActualTheme();

  return (
    <div
      className={['gr-page', className].filter(Boolean).join(' ')}
      data-theme={theme === 'dark' ? 'dark' : 'light'}
    >
      {children}
    </div>
  );
}

export function RouteNetwork() {
  const { t, i18n } = useTranslation();
  const systemName = getSystemName(i18n.language);
  const nodes = [
    {
      label: t('文本'),
      className: 'gr-network__node--text',
      Icon: MessageSquareText,
    },
    { label: t('图片'), className: 'gr-network__node--image', Icon: Image },
    { label: t('视频'), className: 'gr-network__node--video', Icon: Video },
    {
      label: t('音频'),
      className: 'gr-network__node--audio',
      Icon: AudioLines,
    },
  ];

  return (
    <div className='gr-network' aria-hidden='true'>
      <div className='gr-network__orbit gr-network__orbit--outer' />
      <div className='gr-network__orbit gr-network__orbit--inner' />
      <svg
        className='gr-network__routes'
        viewBox='0 0 560 420'
        fill='none'
        xmlns='http://www.w3.org/2000/svg'
      >
        <path
          className='gr-network__route gr-network__route--cyan'
          d='M82 102C160 102 170 210 280 210C390 210 402 316 480 316'
        />
        <path
          className='gr-network__route gr-network__route--pink'
          d='M480 102C396 102 388 210 280 210C172 210 164 316 82 316'
        />
        <path
          className='gr-network__route gr-network__route--periwinkle'
          d='M82 102C214 42 350 42 480 102M82 316C214 378 350 378 480 316'
        />
        <circle cx='280' cy='210' r='5' fill='currentColor' />
      </svg>
      <div className='gr-network__core'>
        <span className='gr-network__core-pulse' />
        <strong>{systemName}</strong>
        <span>{t('统一模型接入')}</span>
      </div>
      {nodes.map(({ label, className, Icon }) => (
        <div key={className} className={`gr-network__node ${className}`}>
          <Icon size={17} strokeWidth={1.8} />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function PageHero({
  icon: Icon,
  eyebrow,
  title,
  accent,
  description,
  actions,
  visual,
}) {
  return (
    <section className='gr-container gr-hero'>
      <div className='gr-hero__copy'>
        <div className='gr-eyebrow'>
          {Icon ? <Icon size={16} aria-hidden='true' /> : null}
          <span>{eyebrow}</span>
        </div>
        <h1>
          <span>{title}</span>
          {accent ? (
            <span className='gr-hero__title-accent'>{accent}</span>
          ) : null}
        </h1>
        <p className='gr-hero__description'>{description}</p>
        {actions ? <div className='gr-hero__actions'>{actions}</div> : null}
      </div>
      <div className='gr-hero__visual'>{visual || <RouteNetwork />}</div>
    </section>
  );
}
