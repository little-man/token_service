/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useContext, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import { StatusContext } from '../../../context/Status';
import { getLogo, getSystemName } from '../../../helpers/appBasics';
import { resolveDocsNav } from '../../../helpers/docsLink';
import { normalizeLanguage } from '../../../i18n/language';
import './public-layout.css';

function FooterItem({ item, plannedLabel }) {
  if (item.planned) {
    return (
      <span className='gr-public-footer__link is-disabled' aria-disabled='true'>
        <span>{item.label}</span>
        <span className='gr-public-footer__planned'>{plannedLabel}</span>
      </span>
    );
  }

  if (item.to) {
    return (
      <Link to={item.to} className='gr-public-footer__link'>
        {item.label}
      </Link>
    );
  }

  return (
    <a
      href={item.href}
      className='gr-public-footer__link'
      target={item.openInNewTab ? '_blank' : undefined}
      rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
    >
      <span>{item.label}</span>
      {item.openInNewTab && <ArrowUpRight size={13} aria-hidden='true' />}
    </a>
  );
}

const PublicFooter = () => {
  const { t, i18n } = useTranslation();
  const [statusState] = useContext(StatusContext);
  const currentLang = normalizeLanguage(i18n.language);
  const systemName = getSystemName(currentLang);
  const logo = getLogo();
  const rawDocsLink = (statusState?.status?.docs_link || '').trim();
  const docsNav = useMemo(
    () => resolveDocsNav(rawDocsLink, i18n.language),
    [rawDocsLink, i18n.language],
  );

  const groups = useMemo(
    () => [
      {
        title: t('产品'),
        items: [
          { label: t('模型广场'), to: '/market' },
          { label: t('在线体验'), to: '/trial' },
          { label: t('定价'), to: '/pricing' },
          { label: t('控制台'), to: '/console' },
        ],
      },
      {
        title: t('支持'),
        items: [
          {
            label: t('文档'),
            href: docsNav.href,
            openInNewTab: docsNav.openInNewTab,
          },
          { label: t('联系我们'), to: '/contact' },
          { label: t('服务状态'), planned: true },
        ],
      },
      {
        title: t('合规'),
        items: [
          { label: t('用户协议'), to: '/user-agreement' },
          { label: t('隐私政策'), to: '/privacy-policy' },
          { label: t('安全与合规'), planned: true },
        ],
      },
      {
        title: t('生态'),
        items: [
          { label: t('模型排行榜'), to: '/rank' },
          { label: t('关于我们'), to: '/about' },
          { label: t('合作伙伴'), planned: true },
        ],
      },
    ],
    [docsNav, t],
  );

  return (
    <footer className='gr-public-footer'>
      <div className='gr-public-footer__container'>
        <div className='gr-public-footer__main'>
          <div className='gr-public-footer__brand-column'>
            <Link
              to='/'
              className='gr-public-footer__brand'
              aria-label={systemName}
            >
              <img
                src={logo}
                alt=''
                width='36'
                height='36'
                className='gr-public-footer__brand-logo'
              />
              <span>{systemName}</span>
            </Link>
            <p className='gr-public-footer__tagline'>
              {t('统一连接模型、应用与开发工作流。')}
            </p>
          </div>

          <nav className='gr-public-footer__groups' aria-label={t('页脚导航')}>
            {groups.map((group) => (
              <section key={group.title} className='gr-public-footer__group'>
                <h2>{group.title}</h2>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.label}>
                      <FooterItem item={item} plannedLabel={t('计划中')} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
        </div>

        <div className='gr-public-footer__bottom'>
          <span>
            © {new Date().getFullYear()} {systemName}
          </span>
        </div>
      </div>
    </footer>
  );
};

export default PublicFooter;
