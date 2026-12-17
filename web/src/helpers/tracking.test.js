/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { afterEach, describe, expect, test } from 'bun:test';
import { sanitizeTrackingParams, trackEvent } from './tracking';

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

afterEach(() => {
  if (originalWindow) {
    Object.defineProperty(globalThis, 'window', originalWindow);
  } else {
    delete globalThis.window;
  }
});

describe('Gemrouter tracking', () => {
  test('keeps primitive analytics properties and removes sensitive data', () => {
    expect(
      sanitizeTrackingParams({
        locale: 'zh-CN',
        scene: 'chat',
        attempts: 2,
        cached: true,
        email: 'private@example.com',
        api_key: 'secret',
        nested: { unsafe: true },
        invalid: Number.NaN,
      }),
    ).toEqual({ locale: 'zh-CN', scene: 'chat', attempts: 2, cached: true });
  });

  test('uses the analytics providers already injected by the app', () => {
    const umamiCalls = [];
    const gaCalls = [];
    globalThis.window = {
      umami: { track: (...args) => umamiCalls.push(args) },
      gtag: (...args) => gaCalls.push(args),
    };

    expect(trackEvent('nav_click', { destination: '/market' })).toBe(true);
    expect(umamiCalls).toEqual([['nav_click', { destination: '/market' }]]);
    expect(gaCalls).toEqual([
      ['event', 'nav_click', { destination: '/market' }],
    ]);
  });

  test('is a safe no-op when analytics is not configured', () => {
    globalThis.window = {};
    expect(trackEvent('home_view')).toBe(false);
  });
});
