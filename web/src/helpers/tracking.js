/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

export const GEMROUTER_EVENTS = Object.freeze({
  HOME_VIEW: 'home_view',
  HERO_CTA_CLICK: 'hero_cta_click',
  NAV_CLICK: 'nav_click',
  THEME_TOGGLE: 'theme_toggle',
  LANGUAGE_SWITCH: 'lang_switch',
  COPY_CLICK: 'copy_click',
  BUDGET_ESTIMATE: 'budget_estimate',
  PRICING_PLAN_CLICK: 'pricing_plan_click',
  CONTACT_SUBMIT: 'contact_submit',
});

const SENSITIVE_PARAM_PATTERN =
  /(?:email|password|token|api[-_]?key|secret|prompt|message|company|contact|phone|address)/i;

export function sanitizeTrackingParams(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return {};

  return Object.fromEntries(
    Object.entries(params).flatMap(([key, value]) => {
      if (
        SENSITIVE_PARAM_PATTERN.test(key) ||
        !['string', 'number', 'boolean'].includes(typeof value)
      ) {
        return [];
      }
      if (typeof value === 'number' && !Number.isFinite(value)) return [];
      return [[key, typeof value === 'string' ? value.slice(0, 160) : value]];
    }),
  );
}

export function trackEvent(eventName, params = {}) {
  if (typeof window === 'undefined' || !eventName) return false;
  const safeParams = sanitizeTrackingParams(params);
  let dispatched = false;

  if (typeof window.umami?.track === 'function') {
    window.umami.track(eventName, safeParams);
    dispatched = true;
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, safeParams);
    dispatched = true;
  }
  return dispatched;
}
