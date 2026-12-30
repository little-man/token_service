/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import {
  getModelMarketPath,
  getRankingsPath,
  isGemrouterPrototypePath,
  isGemrouterShellPath,
  isGemrouterStandalonePath,
  normalizePublicSiteVersion,
} from './publicSite';

describe('public site version and routes', () => {
  test('only legacy selects the legacy site', () => {
    expect(normalizePublicSiteVersion('legacy')).toBe('legacy');
    expect(normalizePublicSiteVersion(' LEGACY ')).toBe('legacy');
    expect(normalizePublicSiteVersion('gemrouter')).toBe('gemrouter');
    expect(normalizePublicSiteVersion(undefined)).toBe('gemrouter');
  });

  test('uses version-specific model and ranking routes', () => {
    expect(getModelMarketPath('?model=deepseek', 'gemrouter')).toBe(
      '/market?model=deepseek',
    );
    expect(getModelMarketPath('?model=deepseek', 'legacy')).toBe(
      '/pricing?model=deepseek',
    );
    expect(getRankingsPath('', 'gemrouter')).toBe('/rank');
    expect(getRankingsPath('', 'legacy')).toBe('/rankings');
    expect(isGemrouterShellPath('/market/', 'gemrouter')).toBe(true);
    expect(isGemrouterShellPath('/market/', 'legacy')).toBe(false);
    expect(isGemrouterShellPath('/console/user', 'gemrouter')).toBe(false);
    expect(isGemrouterPrototypePath('/', 'gemrouter')).toBe(false);
    expect(isGemrouterPrototypePath('/pricing', 'gemrouter')).toBe(false);
    expect(isGemrouterPrototypePath('/docs/', 'gemrouter')).toBe(true);
    expect(isGemrouterPrototypePath('/console', 'gemrouter')).toBe(false);
    expect(isGemrouterPrototypePath('/', 'legacy')).toBe(false);
  });

  test('uses the standalone Gemrouter shell for auth and legal pages', () => {
    for (const path of [
      '/login',
      '/register',
      '/reset',
      '/user/reset',
      '/user-agreement',
      '/privacy-policy',
    ]) {
      expect(isGemrouterStandalonePath(path, 'gemrouter')).toBe(true);
      expect(isGemrouterShellPath(path, 'gemrouter')).toBe(true);
      expect(isGemrouterStandalonePath(path, 'legacy')).toBe(false);
    }
    expect(isGemrouterStandalonePath('/console', 'gemrouter')).toBe(false);
  });
});
