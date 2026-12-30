/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

const GEMROUTER_PROTOTYPE_PATHS = new Set([
  '/market',
  '/pricing',
  '/trial',
  '/contact',
  '/docs',
  '/rank',
]);

const GEMROUTER_SHELL_PATHS = new Set([
  '/',
  '/market',
  '/pricing',
  '/trial',
  '/contact',
  '/rank',
  '/rankings',
  '/about',
  '/user-agreement',
  '/privacy-policy',
  '/login',
  '/register',
  '/reset',
  '/user/reset',
]);

const GEMROUTER_STANDALONE_PATHS = new Set([
  '/login',
  '/register',
  '/reset',
  '/user/reset',
  '/user-agreement',
  '/privacy-policy',
]);

export function normalizePublicSiteVersion(value) {
  return String(value || '')
    .trim()
    .toLowerCase() === 'legacy'
    ? 'legacy'
    : 'gemrouter';
}

export const publicSiteVersion = normalizePublicSiteVersion(
  import.meta.env.VITE_PUBLIC_SITE_VERSION,
);

export const isGemrouterSite = publicSiteVersion === 'gemrouter';

export function isGemrouterShellPath(pathname, version = publicSiteVersion) {
  if (normalizePublicSiteVersion(version) !== 'gemrouter') return false;
  const normalized = String(pathname || '/').replace(/\/+$/, '') || '/';
  return GEMROUTER_SHELL_PATHS.has(normalized);
}

export function isGemrouterStandalonePath(
  pathname,
  version = publicSiteVersion,
) {
  if (normalizePublicSiteVersion(version) !== 'gemrouter') return false;
  const normalized = String(pathname || '/').replace(/\/+$/, '') || '/';
  return GEMROUTER_STANDALONE_PATHS.has(normalized);
}

export function isGemrouterPrototypePath(
  pathname,
  version = publicSiteVersion,
) {
  if (normalizePublicSiteVersion(version) !== 'gemrouter') return false;
  const normalized = String(pathname || '/').replace(/\/+$/, '') || '/';
  return GEMROUTER_PROTOTYPE_PATHS.has(normalized);
}

export function getModelMarketPath(search = '', version = publicSiteVersion) {
  if (normalizePublicSiteVersion(version) === 'gemrouter') {
    return `/market${search}`;
  }
  return `/pricing${search}`;
}

export function getRankingsPath(search = '', version = publicSiteVersion) {
  if (normalizePublicSiteVersion(version) === 'gemrouter') {
    return `/rank${search}`;
  }
  return `/rankings${search}`;
}
