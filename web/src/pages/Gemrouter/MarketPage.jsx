/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@douyinfe/semi-ui';
import {
  ArrowDown,
  ArrowRight,
  Database,
  PanelRightOpen,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import PricingPage from '../../components/table/model-pricing/layout/PricingPage';
import { PageHero, PageShell } from './PageChrome';

export function MarketPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const features = [
    {
      Icon: Search,
      title: t('搜索真实模型'),
      description: t('沿用现有模型目录搜索能力，直接查找当前站点返回的模型。'),
    },
    {
      Icon: SlidersHorizontal,
      title: t('按需要筛选'),
      description: t(
        '保留供应商、模型类型、分组与价格视图等已有筛选和展示功能。',
      ),
    },
    {
      Icon: PanelRightOpen,
      title: t('查看完整详情'),
      description: t(
        '打开现有模型详情侧栏，核对价格、倍率、端点与可用渠道信息。',
      ),
    },
  ];

  const scrollToCatalog = () => {
    const catalog = document.getElementById('gr-market-catalog');
    catalog?.scrollIntoView({ block: 'start' });
    catalog?.focus({ preventScroll: true });
  };

  return (
    <PageShell className='gr-market-page'>
      <PageHero
        icon={Database}
        eyebrow={t('模型广场 · 实时数据')}
        title={t('从真实模型目录，')}
        accent={t('找到下一次调用的起点')}
        description={t(
          '搜索、筛选并比较当前站点实际提供的模型。价格、分组、端点和渠道详情均沿用现有数据与交互，不添加演示模型。',
        )}
        actions={
          <>
            <Button
              className='gr-button gr-button--primary'
              theme='solid'
              type='primary'
              icon={<ArrowDown size={17} aria-hidden='true' />}
              onClick={scrollToCatalog}
            >
              {t('浏览实时模型')}
            </Button>
            <Button
              className='gr-button gr-button--secondary'
              theme='borderless'
              icon={<ArrowRight size={17} aria-hidden='true' />}
              onClick={() => navigate('/trial')}
            >
              {t('前往模型体验')}
            </Button>
          </>
        }
      />

      <section
        className='gr-container gr-market-features'
        aria-label={t('模型目录功能')}
      >
        {features.map(({ Icon, title, description }) => (
          <article key={title} className='gr-market-feature'>
            <Icon size={21} aria-hidden='true' />
            <div>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
          </article>
        ))}
      </section>

      <section
        id='gr-market-catalog'
        className='gr-market-catalog'
        aria-label={t('实时模型与价格')}
        tabIndex={-1}
      >
        <div className='gr-container gr-market-catalog__intro'>
          <div>
            <span className='gr-section-kicker'>
              {t('当前站点模型价格数据')}
            </span>
            <h2>{t('选择模型，核对每一项调用信息')}</h2>
          </div>
          <p>
            {t(
              '以下目录直接使用当前站点的模型价格数据；模型、分组、价格与详情以接口返回为准。',
            )}
          </p>
        </div>
        <PricingPage />
      </section>
    </PageShell>
  );
}

export default MarketPage;
