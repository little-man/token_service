/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * User-facing console paths served by the prototype host (GemrouterHostApp).
 * Admin and operational console routes are intentionally absent so they keep
 * rendering the real Semi application.
 */

export const CONSOLE_SUB_BY_PATH = {
  '/console': 'dashboard',
  '/console/token': 'token',
  '/console/log': 'log',
  '/console/midjourney': 'midjourney',
  '/console/task': 'task',
  '/console/playground': 'playground',
  '/console/video': 'video',
  '/console/topup': 'topup',
  '/console/invoice': 'invoice',
  '/console/personal': 'personal',
  '/console/setting': 'personal',
  '/console/route-policy': 'routing',
};

export const CONSOLE_PATH_BY_SUB = {
  dashboard: '/console',
  token: '/console/token',
  log: '/console/log',
  midjourney: '/console/midjourney',
  task: '/console/task',
  playground: '/console/playground',
  video: '/console/video',
  topup: '/console/topup',
  invoice: '/console/invoice',
  personal: '/console/personal',
  routing: '/console/route-policy',
};

export function readConsoleUser(contextUser) {
  if (contextUser && contextUser.id != null) return contextUser;
  try {
    const cached = JSON.parse(localStorage.getItem('user') || 'null');
    return cached && typeof cached === 'object' ? cached : null;
  } catch {
    return null;
  }
}

export function getConsoleExperience(contextUser) {
  const user = readConsoleUser(contextUser);
  const signedIn = Boolean(user);
  const role = Number(user?.role);
  const roleKnown =
    user != null && user.role != null && Number.isFinite(role);
  return {
    signedIn,
    roleKnown,
    isAdmin: roleKnown && role >= 10,
    usePrototype: signedIn && roleKnown && role < 10,
  };
}

export function isPrototypeConsolePath(pathname) {
  return Boolean(CONSOLE_SUB_BY_PATH[pathname]);
}
