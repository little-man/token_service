/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Pure helpers shared by the prototype data bridge and unit tests.
 * DOM-free: safe to import from Node test runners.
 */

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
    (c) => ({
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
  const icon = String(model.icon || '').split('.')[0].trim();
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

/** Input/output USD prices for a pricing entry (per 1M tokens or per call). */
export function priceOf(model) {
  const perCall = model.quota_type === 1;
  const input = perCall ? model.model_price * 2 : model.model_ratio * 2;
  const output = perCall ? input : input * (model.completion_ratio ?? 1);
  return { input, output };
}
