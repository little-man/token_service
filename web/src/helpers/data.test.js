/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { beforeEach, describe, expect, test } from 'bun:test';
import { mergeSelfResponseIntoLocalUser } from './data';

const values = new Map();
let dispatched = null;

beforeEach(() => {
  values.clear();
  dispatched = null;
  globalThis.localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  globalThis.sessionStorage = {
    getItem: (key) => values.get(`session:${key}`) || null,
    setItem: (key, value) => values.set(`session:${key}`, String(value)),
    removeItem: (key) => values.delete(`session:${key}`),
  };
});

describe('user self merge session guards', () => {
  test('never recreates a logged-out user from a late response', () => {
    mergeSelfResponseIntoLocalUser({ id: 1, username: 'old-user' }, dispatch);
    expect(localStorage.getItem('user')).toBeNull();
    expect(dispatched).toBeNull();
  });

  test('does not let a previous account overwrite a newly logged-in account', () => {
    localStorage.setItem('user', JSON.stringify({ id: 2, username: 'current' }));
    mergeSelfResponseIntoLocalUser({ id: 1, username: 'stale' }, dispatch);
    expect(JSON.parse(localStorage.getItem('user')).id).toBe(2);
    expect(dispatched).toBeNull();
  });

  test('rejects self merges after the tab session was revoked', () => {
    localStorage.setItem('user', JSON.stringify({ id: 1, username: 'stale' }));
    sessionStorage.setItem('gr-session-revoked', '1');
    mergeSelfResponseIntoLocalUser({ id: 1, role: 100 }, dispatch);
    expect(JSON.parse(localStorage.getItem('user')).role).toBeUndefined();
    expect(dispatched).toBeNull();
  });

  test('merges the same active account and publishes the update', () => {
    localStorage.setItem('user', JSON.stringify({ id: 1, username: 'current' }));
    mergeSelfResponseIntoLocalUser({ id: 1, role: 10 }, dispatch);
    expect(JSON.parse(localStorage.getItem('user')).role).toBe(10);
    expect(dispatched).toMatchObject({ type: 'login', payload: { id: 1, role: 10 } });
  });
});

function dispatch(action) {
  dispatched = action;
}
