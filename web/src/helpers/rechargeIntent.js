/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import {
  centsToInputValue,
  DEFAULT_RECHARGE_SELECTION,
  RECHARGE_PLAN_IDS,
} from '../components/recharge/rechargeRules';

export function parseRechargeIntent(searchParams) {
  const planId = searchParams.get('plan_id');
  const amountCents = Number(searchParams.get('amount_cents'));
  const currency = searchParams.get('currency') || 'USD';
  if (!RECHARGE_PLAN_IDS.includes(planId)) return null;
  if (
    !Number.isSafeInteger(amountCents) ||
    amountCents <= 0 ||
    currency !== 'USD'
  ) {
    return null;
  }
  return {
    planId,
    customText: planId === 'custom' ? centsToInputValue(amountCents) : '500',
  };
}

export function rechargeSearchParams(selection, calculation, currentParams) {
  const params = new URLSearchParams(currentParams);
  params.delete('show_history');
  if (!calculation?.valid) {
    params.delete('plan_id');
    params.delete('amount_cents');
    params.delete('currency');
    return params;
  }
  params.set('plan_id', calculation.planId);
  params.set('amount_cents', String(calculation.amountCents));
  params.set('currency', 'USD');
  return params;
}

export function rechargeWalletPath(selection, calculation) {
  const params = rechargeSearchParams(
    selection,
    calculation,
    new URLSearchParams(),
  );
  return `/console/topup?${params.toString()}`;
}

export function createRechargeRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `recharge-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export { DEFAULT_RECHARGE_SELECTION };
