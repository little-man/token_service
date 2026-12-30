/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Layers3 } from 'lucide-react';
import { API } from '../../helpers/apiClient';
import { rechargeWalletPath } from '../../helpers/rechargeIntent';
import { GEMROUTER_EVENTS, trackEvent } from '../../helpers/tracking';
import RechargeSelector from '../../components/recharge/RechargeSelector';
import RechargeCheckoutModal from '../../components/recharge/RechargeCheckoutModal';
import {
  calculateRecharge,
  DEFAULT_RECHARGE_CONFIG,
  DEFAULT_RECHARGE_SELECTION,
  paymentMethodSupports,
} from '../../components/recharge/rechargeRules';
import { PageHero, PageShell } from './PageChrome';

export function PlansPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selection, setSelection] = useState(DEFAULT_RECHARGE_SELECTION);
  const [config, setConfig] = useState(DEFAULT_RECHARGE_CONFIG);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [configNotice, setConfigNotice] = useState('');
  const calculation = useMemo(
    () => calculateRecharge(selection, config),
    [selection, config],
  );
  const availableMethods = useMemo(
    () =>
      (config.paymentMethods || []).filter((method) =>
        paymentMethodSupports(method, calculation),
      ),
    [config.paymentMethods, calculation],
  );

  useEffect(() => {
    let active = true;
    API.get('/api/recharge/config', { skipErrorHandler: true })
      .then((response) => {
        if (!active) return;
        const payload = response.data?.data ?? response.data;
        if (!payload?.plans) throw new Error('invalid recharge config');
        setConfig({ ...DEFAULT_RECHARGE_CONFIG, ...payload });
        setConfigNotice('');
      })
      .catch(() => {
        if (active)
          setConfigNotice(
            t(
              '实时充值配置暂未读取成功，当前金额仅作页面预览，进入钱包后将重新确认。',
            ),
          );
      });
    return () => {
      active = false;
    };
  }, [t]);

  const openCheckout = () => {
    trackEvent(GEMROUTER_EVENTS.PRICING_PLAN_CLICK, {
      plan: calculation.planId,
      amount_cents: calculation.amountCents,
    });
    setCheckoutOpen(true);
  };

  return (
    <PageShell className='gr-plans-page'>
      <PageHero
        icon={Layers3}
        eyebrow={t('定价 · 按需充值')}
        title={t('选择适合你的')}
        accent={t('充值方案')}
        description={t(
          '固定套餐与自定义充值使用相同的实时明细。你可以先查看价格，再前往钱包确认支付。',
        )}
      />
      <main className='gr-container gr-recharge-pricing-main'>
        <RechargeSelector
          value={selection}
          onChange={setSelection}
          config={config}
          onContinue={openCheckout}
          continueLabel={t('继续')}
        />
        <p className='gr-plan-note__currency'>
          {t(
            '本次到账仅指本次新增额度，不包含钱包原有金额。自定义充值最低 100 美元，实际可用渠道与单笔限额以钱包确认为准。',
          )}
        </p>
      </main>
      <RechargeCheckoutModal
        open={checkoutOpen}
        calculation={calculation}
        paymentMethods={availableMethods}
        notice={configNotice}
        onCancel={() => setCheckoutOpen(false)}
        onContinue={() => navigate(rechargeWalletPath(selection, calculation))}
      />
    </PageShell>
  );
}

export default PlansPage;
