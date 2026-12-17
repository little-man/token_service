/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import { categoryOf, priceOf, vendorOf } from './hostMath';

describe('host data mappings', () => {
  test('keeps explicit zero completion ratio and computes USD prices', () => {
    expect(priceOf({ quota_type: 0, model_ratio: 0.5, completion_ratio: 0 })).toEqual({
      input: 1,
      output: 0,
    });
    expect(priceOf({ quota_type: 0, model_ratio: 0.5, completion_ratio: 2 })).toEqual({
      input: 1,
      output: 2,
    });
  });

  test('keeps distinct model categories', () => {
    expect(categoryOf({ model_name: 'bge-m3' })).toBe('embed');
    expect(categoryOf({ model_name: 'rerank-v2' })).toBe('rerank');
    expect(categoryOf({ model_name: 'whisper-large-v3' })).toBe('transcribe');
    expect(categoryOf({ model_name: 'seedance-2' })).toBe('video');
  });

  test('does not collapse non-ASCII vendors into one vendor', () => {
    expect(vendorOf({ owner_by: '深度求索', vendor_id: 7 }).key).toBe('vendor-7');
    expect(vendorOf({ owner_by: 'OpenAI' }).name).toBe('OpenAI');
  });
});
