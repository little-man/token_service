/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import {
  getPrototypeTitle,
  HOME_ANCHOR_IDS,
  parseHomeAnchor,
  parseLegacyPrototypeHash,
  parsePrototypePath,
  pathForPrototypeRoute,
} from './gemrouterRoutes';

describe('Gemrouter pathname routing', () => {
  test('uses canonical public and console paths', () => {
    expect(parsePrototypePath('/market')).toMatchObject({ page: 'market', path: '/market' });
    expect(parsePrototypePath('/console/video')).toMatchObject({ page: 'console', sub: 'video' });
    expect(parsePrototypePath('/console/setting')).toMatchObject({ page: 'console', sub: 'personal', path: '/console/setting' });
    expect(pathForPrototypeRoute('console', 'personal')).toBe('/console/personal');
    expect(pathForPrototypeRoute('unknown')).toBeNull();
  });

  test('converts only legacy route hashes', () => {
    expect(parseLegacyPrototypeHash('/market', '#/market')).toMatchObject({ path: '/market' });
    expect(parseLegacyPrototypeHash('/', '#/console:token')).toMatchObject({ path: '/console/token', sub: 'token' });
    expect(parseLegacyPrototypeHash('/docs', '#api')).toBeNull();
    expect(parseLegacyPrototypeHash('/market', '#/unknown')).toBeNull();
  });

  test('accepts only known home module anchors', () => {
    expect(HOME_ANCHOR_IDS).toHaveLength(12);
    expect(parseHomeAnchor('#home-quick-start')).toBe('home-quick-start');
    expect(parseHomeAnchor('#home-footer')).toBe('home-footer');
    expect(parseHomeAnchor('#home-quick%2Dstart')).toBe('home-quick-start');
    expect(parseHomeAnchor('#/market')).toBeNull();
    expect(parseHomeAnchor('#unknown')).toBeNull();
    expect(parseHomeAnchor('')).toBeNull();
  });

  test('localizes page titles without changing canonical routes', () => {
    expect(getPrototypeTitle({ page: 'market' }, 'zh')).toBe('模型广场 · gemrouter');
    expect(getPrototypeTitle({ page: 'console', sub: 'video' }, 'en')).toBe('AI Video · gemrouter');
  });
});
