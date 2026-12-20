/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Canonical pathname routing for the Gemrouter host. The extracted prototype
 * receives parsed route state and never owns the browser address bar.
 */

import {
  CONSOLE_PATH_BY_SUB,
  CONSOLE_SUB_BY_PATH,
} from './prototypeConsole';

export const PUBLIC_PATH_BY_PAGE = Object.freeze({
  home: '/',
  market: '/market',
  trial: '/trial',
  rank: '/rank',
  pricing: '/pricing',
  contact: '/contact',
  docs: '/docs',
});

export const HOME_ANCHOR_IDS = Object.freeze([
  'top',
  'home',
  'quick',
  'platform',
  'routing',
  'cost',
  'compliance',
  'budget',
  'ecosystem',
  'plans',
  'integration',
  'trial',
]);

export function parseHomeAnchor(hash) {
  const raw = String(hash || '');
  if (!raw.startsWith('#') || raw.startsWith('#/')) return null;
  try {
    const id = decodeURIComponent(raw.slice(1));
    return HOME_ANCHOR_IDS.includes(id) ? id : null;
  } catch {
    return null;
  }
}

const PAGE_BY_PUBLIC_PATH = Object.fromEntries(
  Object.entries(PUBLIC_PATH_BY_PAGE).map(([page, path]) => [path, page]),
);

const LEGACY_PAGE_ALIAS = Object.freeze({
  about: 'contact',
  api: 'docs',
  documentation: 'docs',
});

function normalizePath(pathname) {
  const normalized = String(pathname || '/').replace(/\/+$/, '');
  return normalized || '/';
}

export function pathForPrototypeRoute(page, sub) {
  if (page === 'console') {
    return CONSOLE_PATH_BY_SUB[sub || 'dashboard'] || null;
  }
  return PUBLIC_PATH_BY_PAGE[page] || null;
}

export function parsePrototypePath(pathname) {
  const path = normalizePath(pathname);
  const consoleSub = CONSOLE_SUB_BY_PATH[path];
  if (consoleSub) return { page: 'console', sub: consoleSub, path };
  const page = PAGE_BY_PUBLIC_PATH[path];
  return page ? { page, sub: null, path } : null;
}

export function parseLegacyPrototypeHash(pathname, hash) {
  const value = String(hash || '');
  if (!value.startsWith('#/')) return null;
  const [rawPage, rawSub] = value.slice(2).split(':');
  const page = LEGACY_PAGE_ALIAS[rawPage] || rawPage || 'home';
  const path = pathForPrototypeRoute(page, rawSub);
  return path ? { page, sub: page === 'console' ? rawSub || 'dashboard' : null, path } : null;
}

const TITLE_BY_PAGE = Object.freeze({
  home: { zh: '首页', en: 'Home' },
  market: { zh: '模型广场', en: 'Models' },
  trial: { zh: '在线体验', en: 'Trial' },
  rank: { zh: '模型排行榜', en: 'Rankings' },
  pricing: { zh: '定价', en: 'Pricing' },
  contact: { zh: '联系我们', en: 'Contact' },
  docs: { zh: '文档', en: 'Docs' },
  console: { zh: '控制台', en: 'Console' },
});

const TITLE_BY_CONSOLE_SUB = Object.freeze({
  dashboard: { zh: '数据看板', en: 'Dashboard' },
  token: { zh: '密钥管理', en: 'API Keys' },
  log: { zh: '调用记录', en: 'Logs' },
  midjourney: { zh: '图片记录', en: 'Images' },
  task: { zh: '音视频记录', en: 'Tasks' },
  playground: { zh: '操练场', en: 'Playground' },
  video: { zh: 'AI 视频服务', en: 'AI Video' },
  topup: { zh: '钱包管理', en: 'Wallet' },
  invoice: { zh: '发票管理', en: 'Invoices' },
  personal: { zh: '个人设置', en: 'Settings' },
  routing: { zh: '智能路由', en: 'Routing' },
});

export function getPrototypeTitle(route, language) {
  if (route?.page === 'home') {
    return 'gemrouter · One API gateway for enterprise AI';
  }
  const lang = language === 'en' ? 'en' : 'zh';
  const title = route?.page === 'console'
    ? TITLE_BY_CONSOLE_SUB[route.sub] || TITLE_BY_PAGE.console
    : TITLE_BY_PAGE[route?.page];
  return `${title?.[lang] || TITLE_BY_PAGE.home[lang]} · gemrouter`;
}
