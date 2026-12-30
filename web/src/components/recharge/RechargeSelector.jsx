/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { useMemo, useRef } from 'react';
import { Button } from '@douyinfe/semi-ui';
import { useTranslation } from 'react-i18next';
import {
  calculateRecharge,
  centsToInputValue,
  DEFAULT_RECHARGE_CONFIG,
  formatRechargeMoney,
  paymentMethodSupports,
} from './rechargeRules';
import './recharge.css';

function errorText(error, calculation, t) {
  switch (error) {
    case 'empty':
      return t('请输入充值金额');
    case 'minimum':
      return t('自定义充值最低为 100 美元');
    case 'maximum':
      return t('本次最多可充 {{amount}}', {
        amount: formatRechargeMoney(calculation.maximumCents),
      });
    case 'format':
      return t('请输入正确的美元金额，最多保留两位小数');
    default:
      return '';
  }
}

export default function RechargeSelector({
  value,
  onChange,
  config = DEFAULT_RECHARGE_CONFIG,
  onContinue,
  continueLabel,
  actions = null,
}) {
  const { t } = useTranslation();
  const customInputRef = useRef(null);
  const calculation = useMemo(
    () => calculateRecharge(value, config),
    [value, config],
  );
  const methods = config.paymentMethods || [];
  const eligibleMethods = methods.filter((method) =>
    paymentMethodSupports(method, calculation),
  );
  const noEligibleMethod = methods.length > 0 && eligibleMethods.length === 0;
  const plans = config.plans || DEFAULT_RECHARGE_CONFIG.plans;
  const customPlan = plans.find((plan) => plan.id === 'custom');

  const selectPlan = (planId) => onChange({ ...value, planId });
  const selectCustomAmount = (cents) => {
    onChange({ planId: 'custom', customText: centsToInputValue(cents) });
    customInputRef.current?.focus();
  };

  return (
    <div className='gr-recharge-selector'>
      <div
        className='gr-recharge-plan-grid'
        role='group'
        aria-label={t('选择充值套餐')}
      >
        {plans
          .filter((plan) => plan.id !== 'custom')
          .map((plan) => (
            <button
              key={plan.id}
              type='button'
              className={`gr-recharge-plan-card ${value.planId === plan.id ? 'is-selected' : ''}`}
              aria-pressed={value.planId === plan.id}
              onClick={() => selectPlan(plan.id)}
            >
              <h3>{t(plan.name)}</h3>
              <strong className='gr-recharge-plan-price'>
                {formatRechargeMoney(plan.amountCents)}
              </strong>
              <span className='gr-recharge-plan-meta'>
                {plan.bonusRate > 0
                  ? t('赠送 {{rate}}% · 到账 {{amount}}', {
                      rate: plan.bonusRate,
                      amount: formatRechargeMoney(
                        plan.amountCents +
                          Math.round((plan.amountCents * plan.bonusRate) / 100),
                      ),
                    })
                  : t('不赠送 · 实付多少到账多少')}
              </span>
            </button>
          ))}
        <article
          className={`gr-recharge-plan-card ${value.planId === 'custom' ? 'is-selected' : ''}`}
          onClick={() => selectPlan('custom')}
        >
          <h3>{t(customPlan?.name || '自定义充值')}</h3>
          <strong className='gr-recharge-plan-price'>
            {calculation.planId === 'custom' && calculation.valid
              ? formatRechargeMoney(calculation.amountCents)
              : '—'}
          </strong>
          <span className='gr-recharge-plan-meta'>
            {t('100 美元起充，整笔按档赠送')}
          </span>
          <input
            ref={customInputRef}
            className='gr-recharge-custom-input'
            type='text'
            inputMode='decimal'
            autoComplete='off'
            value={value.customText}
            aria-label={t('自定义充值金额')}
            aria-invalid={value.planId === 'custom' && !calculation.valid}
            onFocus={() => selectPlan('custom')}
            onChange={(event) =>
              onChange({ planId: 'custom', customText: event.target.value })
            }
            onClick={(event) => event.stopPropagation()}
          />
        </article>
      </div>

      <div className='gr-recharge-quick-row' aria-label={t('快捷充值金额')}>
        {(config.quickAmountsCents || []).map((cents) => (
          <button
            key={cents}
            type='button'
            className={`gr-recharge-choice ${
              value.planId === 'custom' &&
              calculation.valid &&
              calculation.amountCents === cents
                ? 'is-selected'
                : ''
            }`}
            aria-pressed={
              value.planId === 'custom' &&
              calculation.valid &&
              calculation.amountCents === cents
            }
            onClick={() => selectCustomAmount(cents)}
          >
            {formatRechargeMoney(cents)}
          </button>
        ))}
      </div>
      <div className='gr-recharge-quick-row' aria-label={t('充值赠送档位')}>
        {(config.tiers || [])
          .slice()
          .reverse()
          .map((tier) => (
            <button
              key={tier.minimumCents}
              type='button'
              className={`gr-recharge-choice ${
                value.planId === 'custom' &&
                calculation.valid &&
                calculation.tierMinimumCents === tier.minimumCents
                  ? 'is-selected'
                  : ''
              }`}
              onClick={() => selectCustomAmount(tier.minimumCents)}
            >
              {t('充 {{amount}} 赠 {{rate}}%', {
                amount: formatRechargeMoney(tier.minimumCents),
                rate: tier.bonusRate,
              })}
            </button>
          ))}
      </div>

      <p className='gr-recharge-error' role='status' aria-live='polite'>
        {value.planId === 'custom'
          ? errorText(calculation.error, calculation, t)
          : ''}
        {noEligibleMethod ? t('当前金额没有可用的支付渠道，请修改金额') : ''}
      </p>

      <div className='gr-recharge-summary' aria-live='polite'>
        <div>
          <span>{t('当前选择')}</span>
          <strong>{t(calculation.planName)}</strong>
        </div>
        <div>
          <span>{t('平台赠送')}</span>
          <strong>
            {calculation.valid
              ? `+${formatRechargeMoney(calculation.bonusCents)}`
              : '—'}
          </strong>
        </div>
        <div>
          <span>{t('本次到账')}</span>
          <strong>
            {calculation.valid
              ? formatRechargeMoney(calculation.creditCents)
              : '—'}
          </strong>
        </div>
        <div>
          <span>{t('本次支付')}</span>
          <strong>
            {calculation.valid
              ? formatRechargeMoney(calculation.amountCents)
              : '—'}
          </strong>
        </div>
      </div>

      <div className='gr-recharge-actions'>
        {actions || (
          <Button
            type='primary'
            theme='solid'
            disabled={!calculation.valid || noEligibleMethod}
            onClick={() => onContinue?.(calculation)}
          >
            {continueLabel || t('继续')}
          </Button>
        )}
      </div>
    </div>
  );
}
