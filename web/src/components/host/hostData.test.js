/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import { API } from '../../helpers/apiClient';
import {
  getJson,
  getRetryDelay,
  hostErrorMessage,
  isFeatureDisabled,
  withApiKeyPrefix,
} from './hostData';

describe('Gemrouter host request recovery', () => {
  test('adds the API prefix once for display, copying and generated code', () => {
    expect(withApiKeyPrefix('owner1234token5678')).toBe(
      'sk-owner1234token5678',
    );
    expect(withApiKeyPrefix('sk-owner1234token5678')).toBe(
      'sk-owner1234token5678',
    );
    expect(withApiKeyPrefix('')).toBe('');
  });

  test('optionally preserves pricing metadata outside the data array', async () => {
    const originalGet = API.get;
    const payload = {
      success: true,
      data: [{ model_name: 'deepseek-v4.1-flash-1017' }],
      group_ratio: { default: 1 },
    };
    API.get = async () => ({ data: payload });
    try {
      expect(await getJson('/api/pricing')).toEqual(payload.data);
      expect(await getJson('/api/pricing', { rawPayload: true })).toBe(payload);
    } finally {
      API.get = originalGet;
    }
  });

  test('honors Retry-After before exponential backoff', () => {
    const error = {
      response: { status: 429, headers: { 'retry-after': '2' } },
    };
    expect(getRetryDelay(error, 0)).toBe(2000);
    const fallback = getRetryDelay(
      { response: { status: 429, headers: {} } },
      0,
    );
    expect(fallback).toBeGreaterThanOrEqual(525);
    expect(fallback).toBeLessThanOrEqual(875);
  });

  test('distinguishes a disabled feature from other missing resources', () => {
    const disabled = {
      response: { status: 404, data: { feature_enabled: false } },
    };
    expect(isFeatureDisabled(disabled)).toBe(true);
    expect(isFeatureDisabled({ response: { status: 404, data: {} } })).toBe(
      false,
    );
    expect(isFeatureDisabled({ response: { status: 500, data: {} } })).toBe(
      false,
    );
  });

  test('does not expose raw axios status messages to users', () => {
    const error = {
      message: 'Request failed with status code 404',
      response: { status: 404, data: { feature_enabled: false } },
    };
    expect(hostErrorMessage(error)).toBe('当前功能未开放');
    expect(
      hostErrorMessage({
        message: 'Request failed',
        response: { status: 500 },
      }),
    ).toBe('服务暂不可用，请稍后重试');
  });
});
