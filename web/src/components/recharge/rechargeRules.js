/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

export const RECHARGE_PLAN_IDS = ['trial', 'main', 'group', 'custom'];

export const DEFAULT_RECHARGE_CONFIG = {
  currency: 'USD',
  maxAmountCents: 10000000,
  plans: [
    { id: 'trial', name: '体验版', amountCents: 2000, bonusRate: 0 },
    { id: 'main', name: '主力版', amountCents: 50000, bonusRate: 6 },
    { id: 'group', name: '团队版', amountCents: 200000, bonusRate: 10 },
    { id: 'custom', name: '自定义充值', amountCents: null, bonusRate: null },
  ],
  tiers: [
    { minimumCents: 200000, bonusRate: 10 },
    { minimumCents: 100000, bonusRate: 8 },
    { minimumCents: 50000, bonusRate: 6 },
    { minimumCents: 30000, bonusRate: 5 },
    { minimumCents: 10000, bonusRate: 3 },
  ],
  quickAmountsCents: [10000, 30000, 50000, 100000, 200000],
  paymentMethods: [],
};

export const DEFAULT_RECHARGE_SELECTION = {
  planId: 'main',
  customText: '500',
};

export function getRechargePlan(config, planId) {
  return (config?.plans || DEFAULT_RECHARGE_CONFIG.plans).find(
    (plan) => plan.id === planId,
  );
}

export function parseCustomAmountCents(value, maximumCents) {
  const raw = String(value ?? '').trim();
  if (!raw) return { valid: false, error: 'empty' };
  if (!/^\d+(?:\.\d{0,2})?$/.test(raw) || raw.endsWith('.')) {
    return { valid: false, error: 'format' };
  }
  const [whole, fraction = ''] = raw.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents < 0) {
    return { valid: false, error: 'format' };
  }
  if (cents < 10000) return { valid: false, error: 'minimum', cents };
  if (maximumCents > 0 && cents > maximumCents) {
    return { valid: false, error: 'maximum', cents, maximumCents };
  }
  return { valid: true, cents };
}

export function calculateRecharge(selection, config = DEFAULT_RECHARGE_CONFIG) {
  const planId = RECHARGE_PLAN_IDS.includes(selection?.planId)
    ? selection.planId
    : 'main';
  const plan =
    getRechargePlan(config, planId) || getRechargePlan(config, 'main');
  if (planId !== 'custom') {
    const amountCents = Number(plan.amountCents);
    const bonusRate = Number(plan.bonusRate || 0);
    const bonusCents = Math.round((amountCents * bonusRate) / 100);
    return {
      valid: true,
      planId,
      planName: plan.name,
      amountCents,
      bonusRate,
      bonusCents,
      creditCents: amountCents + bonusCents,
      customCents: null,
      error: null,
    };
  }

  const parsed = parseCustomAmountCents(
    selection?.customText,
    Number(config?.maxAmountCents || 0),
  );
  if (!parsed.valid) {
    return {
      valid: false,
      planId,
      planName: plan.name,
      amountCents: null,
      bonusRate: 0,
      bonusCents: null,
      creditCents: null,
      customCents: parsed.cents ?? null,
      error: parsed.error,
      maximumCents: parsed.maximumCents,
    };
  }

  const tier = (config.tiers || []).find(
    (row) => parsed.cents >= Number(row.minimumCents),
  );
  const bonusRate = Number(tier?.bonusRate || 0);
  const bonusCents = Math.round((parsed.cents * bonusRate) / 100);
  return {
    valid: true,
    planId,
    planName: plan.name,
    amountCents: parsed.cents,
    bonusRate,
    bonusCents,
    creditCents: parsed.cents + bonusCents,
    customCents: parsed.cents,
    tierMinimumCents: tier?.minimumCents ?? null,
    error: null,
  };
}

export function formatRechargeMoney(cents) {
  if (!Number.isFinite(cents)) return '—';
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function centsToInputValue(cents) {
  return (cents / 100)
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1');
}

export function paymentMethodSupports(method, calculation) {
  if (!method || method.enabled === false || !calculation?.valid) return false;
  const amount = calculation.amountCents / 100;
  const minimum = Number(method.min_topup ?? method.minTopUp ?? 0);
  const maximum = Number(method.max_topup ?? method.maxTopUp ?? 0);
  if (Number.isFinite(minimum) && minimum > 0 && amount < minimum) return false;
  if (Number.isFinite(maximum) && maximum > 0 && amount > maximum) return false;
  return true;
}
