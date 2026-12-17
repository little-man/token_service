/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { beforeEach, describe, expect, test } from 'bun:test';
import {
  CONSOLE_PATH_BY_SUB,
  CONSOLE_SUB_BY_PATH,
  getConsoleExperience,
} from './prototypeConsole';

beforeEach(() => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
});

describe('prototype console routing and role split', () => {
  test('keeps explicit canonical paths for every prototype sub-page', () => {
    expect(CONSOLE_PATH_BY_SUB.video).toBe('/console/video');
    expect(CONSOLE_PATH_BY_SUB.personal).toBe('/console/personal');
    expect(CONSOLE_PATH_BY_SUB.routing).toBe('/console/route-policy');
    expect(CONSOLE_SUB_BY_PATH['/console/setting']).toBe('personal');
  });

  test('uses the prototype only for authenticated non-admin users', () => {
    expect(getConsoleExperience({ id: 1, role: 1 }).usePrototype).toBe(true);
    expect(getConsoleExperience({ id: 2, role: 5 }).usePrototype).toBe(true);
    expect(getConsoleExperience({ id: 3, role: 10 }).isAdmin).toBe(true);
    expect(getConsoleExperience({ id: 4, role: 100 }).isAdmin).toBe(true);
    expect(getConsoleExperience({ id: 1, role: 1 }).roleKnown).toBe(true);
  });

  test('waits for a known role and redirects users without a session', () => {
    expect(getConsoleExperience(null).signedIn).toBe(false);
    localStorage.setItem('user', JSON.stringify({ id: 8 }));
    const pending = getConsoleExperience(null);
    expect(pending.signedIn).toBe(true);
    expect(pending.roleKnown).toBe(false);
    expect(pending.usePrototype).toBe(false);
  });

  test('uses a cached role before the first self refresh', () => {
    localStorage.setItem('user', JSON.stringify({ id: 9, role: 100 }));
    const experience = getConsoleExperience(null);
    expect(experience.roleKnown).toBe(true);
    expect(experience.isAdmin).toBe(true);
    expect(experience.usePrototype).toBe(false);
  });
});
