/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Pure helpers shared by the prototype data bridge and unit tests.
 * DOM-free: safe to import from Node test runners.
 */

import { computeChannelBillingRates } from '../../helpers/billingFormula';
import { getUsedGroupContext } from '../../helpers/utils';

export const QUOTA_PER_DOLLAR = 500000;

export const money = (quota) =>
  '$' +
  (Number(quota || 0) / QUOTA_PER_DOLLAR).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const usd = (value) =>
  '$' +
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );

export function categoryOf(model) {
  const text = `${model.model_name} ${model.tags || ''}`.toLowerCase();
  if (/rerank/.test(text)) return 'rerank';
  if (/embed|bge/.test(text)) return 'embed';
  if (/whisper|transcribe|asr/.test(text)) return 'transcribe';
  if (/tts|voice|speech/.test(text)) return 'voice';
  if (/audio|music|suno/.test(text)) return 'audio';
  if (/video|seedance|veo|sora|kling/.test(text)) return 'video';
  if (/image|vision|seedream|dall|flux|sd|midjourney|vl/.test(text))
    return 'image';
  return 'text';
}

export function vendorOf(model) {
  const icon = String(model.icon || '')
    .split('.')[0]
    .trim();
  const name = model.owner_by || model.vendor || icon || 'Other';
  const normalized = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return {
    key: normalized || `vendor-${model.vendor_id || 'other'}`,
    name,
  };
}

// Backend service.GetRankingsSnapshot accepts: today | week | month | year.
export const RANK_PERIODS = ['today', 'week', 'month', 'year'];
export const RANK_CATEGORIES = ['all', 'text', 'image', 'video'];

/** Official input/output USD prices for a pricing entry (per 1M tokens or per call). */
export function priceOf(model) {
  const perCall = model.quota_type === 1;
  const input = perCall ? model.model_price : model.model_ratio * 2;
  const output = perCall ? input : input * (model.completion_ratio ?? 1);
  return { input, output };
}

/** Channel sale prices and global official prices for the market cards. */
export function channelPriceOf(model, groupRatio = {}) {
  const official = priceOf(model);
  const { usedGroupRatio } = getUsedGroupContext(
    model,
    'all',
    groupRatio || {},
  );
  const officialPrices = {
    officialInput: official.input,
    officialOutput: official.output,
  };
  const channel = Array.isArray(model.channel_list)
    ? model.channel_list[0]
    : null;
  if (!channel) {
    return {
      input: official.input * usedGroupRatio,
      output: official.output * usedGroupRatio,
      ...officialPrices,
    };
  }

  const rates = computeChannelBillingRates({
    channelModelRatio: channel.model_ratio,
    channelCompletionRatio: channel.completion_ratio,
    channelCacheRatio: channel.cache_ratio,
    channelCreateCacheRatio: channel.create_cache_ratio,
    channelModelPrice: channel.model_price,
    priceDiscountPercent: channel.price_discount_percent,
    markupDiscountPercent: channel.markup_discount_rate,
    globalModelRatio: model.model_ratio,
    globalModelPrice: model.model_price,
    globalCompletionRatio: model.completion_ratio,
    globalCacheRatio: model.cache_ratio,
    globalCreateCacheRatio: model.create_cache_ratio,
  });
  const perCall = (channel.quota_type ?? model.quota_type) === 1;
  if (perCall) {
    const input =
      rates.effModelPrice >= 0
        ? rates.effModelPrice * usedGroupRatio
        : official.input * usedGroupRatio;
    return { input, output: input, ...officialPrices };
  }
  return {
    input: rates.inputRatioPrice * usedGroupRatio,
    output: rates.completionRatioPrice * usedGroupRatio,
    ...officialPrices,
  };
}
