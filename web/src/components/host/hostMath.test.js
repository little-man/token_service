/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import { categoryOf, channelPriceOf, priceOf, vendorOf } from './hostMath';

describe('host data mappings', () => {
  test('keeps explicit zero completion ratio and computes USD prices', () => {
    expect(
      priceOf({ quota_type: 0, model_ratio: 0.5, completion_ratio: 0 }),
    ).toEqual({
      input: 1,
      output: 0,
    });
    expect(
      priceOf({ quota_type: 0, model_ratio: 0.5, completion_ratio: 2 }),
    ).toEqual({
      input: 1,
      output: 2,
    });
  });

  test('uses channel pricing instead of the global official price', () => {
    expect(
      channelPriceOf(
        {
          quota_type: 0,
          model_ratio: 0.5,
          completion_ratio: 4,
          enable_groups: ['default'],
          channel_list: [
            {
              quota_type: 0,
              model_ratio: 0.4,
              completion_ratio: 4,
              price_discount_percent: 100,
              markup_discount_rate: 0,
            },
          ],
        },
        { default: 1 },
      ),
    ).toEqual({
      input: 0.8,
      output: 3.2,
      officialInput: 1,
      officialOutput: 4,
    });
  });

  test('applies channel discounts, markup and the cheapest group once', () => {
    const model = {
      quota_type: 0,
      model_ratio: 0.5,
      completion_ratio: 4,
      enable_groups: ['default', 'vip'],
      channel_list: [
        {
          quota_type: 0,
          model_ratio: 0.4,
          completion_ratio: 4,
          price_discount_percent: 80,
          markup_discount_rate: 10,
        },
      ],
    };
    const result = channelPriceOf(model, { default: 1, vip: 0.5 });
    expect(result.input).toBeCloseTo(0.37);
    expect(result.output).toBeCloseTo(1.48);
    expect(result.officialInput).toBe(1);
    expect(result.officialOutput).toBe(4);

    const overridden = channelPriceOf(
      { ...model, user_pricing_applied: true },
      { default: 1, vip: 0.5 },
    );
    expect(overridden.input).toBeCloseTo(0.74);
    expect(overridden.output).toBeCloseTo(2.96);
  });

  test('does not double fixed prices and preserves zero output ratios', () => {
    expect(
      channelPriceOf(
        {
          quota_type: 1,
          model_price: 0.02,
          enable_groups: ['default'],
          channel_list: [
            {
              quota_type: 1,
              model_price: 0.01,
              price_discount_percent: 100,
            },
          ],
        },
        { default: 1 },
      ),
    ).toEqual({
      input: 0.01,
      output: 0.01,
      officialInput: 0.02,
      officialOutput: 0.02,
    });

    expect(
      channelPriceOf({
        quota_type: 0,
        model_ratio: 0.5,
        completion_ratio: 0,
        channel_list: [
          {
            quota_type: 0,
            model_ratio: 0.5,
            completion_ratio: 0,
          },
        ],
      }).output,
    ).toBe(0);
  });

  test('falls back to official pricing with the group ratio when no channel exists', () => {
    expect(
      channelPriceOf(
        {
          quota_type: 0,
          model_ratio: 0.5,
          completion_ratio: 4,
          enable_groups: ['default'],
          channel_list: [],
        },
        { default: 2 },
      ),
    ).toEqual({
      input: 2,
      output: 8,
      officialInput: 1,
      officialOutput: 4,
    });
  });

  test('keeps distinct model categories', () => {
    expect(categoryOf({ model_name: 'bge-m3' })).toBe('embed');
    expect(categoryOf({ model_name: 'rerank-v2' })).toBe('rerank');
    expect(categoryOf({ model_name: 'whisper-large-v3' })).toBe('transcribe');
    expect(categoryOf({ model_name: 'seedance-2' })).toBe('video');
  });

  test('does not collapse non-ASCII vendors into one vendor', () => {
    expect(vendorOf({ owner_by: '深度求索', vendor_id: 7 }).key).toBe(
      'vendor-7',
    );
    expect(vendorOf({ owner_by: 'OpenAI' }).name).toBe('OpenAI');
  });
});
