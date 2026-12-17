/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@douyinfe/semi-ui';
import {
  ArrowRight,
  Check,
  Compass,
  Layers3,
  UsersRound,
  WalletCards,
} from 'lucide-react';
import { StatusContext } from '../../context/Status';
import { UserContext } from '../../context/User';
import { GEMROUTER_EVENTS, trackEvent } from '../../helpers/tracking';
import { PageHero, PageShell } from './PageChrome';

export function PlansPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [userState] = useContext(UserContext);
  const [statusState] = useContext(StatusContext);
  const isLoggedIn = Boolean(userState?.user);
  const rechargeCurrency = statusState?.status?.recharge_display_currency;

  const plans = [
    {
      id: 'self-service',
      Icon: WalletCards,
      title: t('自助充值'),
      subtitle: t('适合独立开发者与按需调用'),
      price: t('以充值页实时报价为准'),
      features: [
        t('按实际使用需求充值'),
        t('在充值页确认可用支付方式与实时金额'),
        t('充值后使用账号现有的模型与调用能力'),
      ],
      action: () =>
        navigate(
          isLoggedIn ? '/console/topup' : '/login?redirect=%2Fconsole%2Ftopup',
        ),
      actionLabel: isLoggedIn ? t('前往充值') : t('登录并充值'),
    },
    {
      id: 'team',
      Icon: UsersRound,
      title: t('团队与企业'),
      subtitle: t('适合团队协作与企业业务接入'),
      price: t('按接入需求沟通'),
      features: [
        t('梳理团队场景、模型与用量需求'),
        t('沟通统一接入和协作方式'),
        t('合作范围与服务内容以双方确认为准'),
      ],
      action: () => navigate('/contact'),
      actionLabel: t('咨询团队方案'),
    },
    {
      id: 'fde',
      Icon: Compass,
      title: t('FDE 前置部署工程服务'),
      subtitle: t('适合需要深入业务现场的交付项目'),
      price: t('按项目范围评估'),
      features: [
        t('业务场景调研与技术方案设计'),
        t('集成实施、联调与交付协作'),
        t('周期、边界和交付物以项目约定为准'),
      ],
      action: () => navigate('/contact'),
      actionLabel: t('咨询 FDE 服务'),
    },
  ];

  const handlePlanClick = (plan) => {
    trackEvent(GEMROUTER_EVENTS.PRICING_PLAN_CLICK, {
      plan: plan.id,
      plan_name: plan.title,
    });
    plan.action();
  };

  return (
    <PageShell className='gr-plans-page'>
      <PageHero
        icon={Layers3}
        eyebrow={t('套餐与服务 · 按需选择')}
        title={t('从一次调用，')}
        accent={t('到完整的业务交付')}
        description={t(
          '自助充值、团队协作与 FDE 工程服务对应不同的接入深度。先选择适合当前阶段的路径，再根据真实需求确认价格与服务范围。',
        )}
        actions={
          <Button
            className='gr-button gr-button--primary'
            theme='solid'
            type='primary'
            icon={<ArrowRight size={17} aria-hidden='true' />}
            onClick={() => handlePlanClick(plans[0])}
          >
            {plans[0].actionLabel}
          </Button>
        }
      />

      <section className='gr-container gr-plans' aria-label={t('服务类型')}>
        {plans.map(({ Icon, ...plan }) => (
          <article
            key={plan.id}
            className={`gr-plan-card gr-plan-card--${plan.id}`}
          >
            <div className='gr-plan-card__topline'>
              <span className='gr-plan-card__icon'>
                <Icon size={23} aria-hidden='true' />
              </span>
              <span className='gr-plan-card__index'>{plan.subtitle}</span>
            </div>
            <h2>{plan.title}</h2>
            <p className='gr-plan-card__price'>{plan.price}</p>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Check size={16} aria-hidden='true' />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button
              className='gr-button gr-plan-card__cta'
              theme={plan.id === 'self-service' ? 'solid' : 'outline'}
              type='primary'
              icon={<ArrowRight size={16} aria-hidden='true' />}
              onClick={() => handlePlanClick(plan)}
            >
              {plan.actionLabel}
            </Button>
          </article>
        ))}
      </section>

      <aside className='gr-container gr-plan-note' aria-label={t('价格说明')}>
        <WalletCards size={20} aria-hidden='true' />
        <div>
          <strong>{t('价格与可用性说明')}</strong>
          <p>
            {t(
              '本站当前不提供固定价格的公开套餐接口，因此本页不展示预设金额或赠送额度。实际支付金额与可用服务以充值页或双方确认的方案为准。',
            )}
          </p>
          {rechargeCurrency ? (
            <p className='gr-plan-note__currency'>
              {t('当前充值页展示币种：{{currency}}', {
                currency: rechargeCurrency,
              })}
            </p>
          ) : null}
        </div>
      </aside>
    </PageShell>
  );
}

export default PlansPage;
