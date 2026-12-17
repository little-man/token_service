/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 * Unit tasks for module gemrouter-host (node --test).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  money,
  esc,
  priceOf,
  categoryOf,
  vendorOf,
  RANK_PERIODS,
  RANK_CATEGORIES,
  QUOTA_PER_DOLLAR,
} from '../../web/src/components/host/hostMath.js';
import {
  CONSOLE_SUB_BY_PATH,
  CONSOLE_PATH_BY_SUB,
} from '../../web/src/helpers/prototypeConsole.js';

test('TC-P0-001 priceOf converts ratio pricing to USD per 1M', () => {
  const m = { quota_type: 0, model_ratio: 0.5, completion_ratio: 4 };
  assert.deepEqual(priceOf(m), { input: 1, output: 4 });
  const free = { quota_type: 0, model_ratio: 0, completion_ratio: 2 };
  assert.deepEqual(priceOf(free), { input: 0, output: 0 });
  const perCall = { quota_type: 1, model_price: 0.25 };
  assert.deepEqual(priceOf(perCall), { input: 0.5, output: 0.5 });
});

test('TC-P0-002 money converts quota to dollars without NaN', () => {
  assert.equal(money(QUOTA_PER_DOLLAR), '$1.00');
  assert.equal(money(0), '$0.00');
  assert.equal(money(null), '$0.00');
  assert.equal(money(undefined), '$0.00');
  assert.ok(!money(123456).includes('NaN'));
});

test('TC-P0-003 admin console routes are not taken over by prototype map', () => {
  const adminPaths = [
    '/console/channel',
    '/console/user',
    '/console/models',
    '/console/performance',
    '/console/invoice-admin',
    '/console/distributor/admin',
  ];
  for (const p of adminPaths) {
    assert.equal(CONSOLE_SUB_BY_PATH[p], undefined, `${p} must stay real`);
  }
  assert.equal(CONSOLE_SUB_BY_PATH['/console'], 'dashboard');
});

test('TC-P1-004 console sub path map supports direct URL landing', () => {
  assert.equal(CONSOLE_SUB_BY_PATH['/console/token'], 'token');
  assert.equal(CONSOLE_SUB_BY_PATH['/console/topup'], 'topup');
  assert.equal(CONSOLE_SUB_BY_PATH['/console/setting'], 'personal');
});

test('TC-P1-005 console sub reverse map supports hash navigation', () => {
  assert.equal(CONSOLE_PATH_BY_SUB.topup, '/console/topup');
  assert.equal(CONSOLE_PATH_BY_SUB.token, '/console/token');
  assert.equal(CONSOLE_PATH_BY_SUB.dashboard, '/console');
});

test('TC-P1-006 formatting helpers never emit NaN or undefined text', () => {
  for (const value of [null, undefined, 0, -5, 1e9]) {
    const out = money(value);
    assert.ok(!/NaN|undefined/.test(out), out);
  }
});

test('TC-P1-007 esc neutralizes markup injection', () => {
  assert.equal(esc('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.equal(esc('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(esc(null), '');
});

test('TC-P1-008 host app stops prototype i18n observer on unmount', () => {
  const source = readFileSync(
    new URL('../../web/src/components/host/GemrouterHostApp.jsx', import.meta.url),
    'utf8',
  );
  assert.ok(source.includes('window.__grI18nStop?.()'), 'unmount must stop observer');
  const generator = readFileSync(
    new URL('../../web/scripts/generate-gemrouter-host.mjs', import.meta.url),
    'utf8',
  );
  assert.ok(generator.includes('__grI18nStop'), 'generator must expose stop hook');
});

test('TC-P2-009 prototype shell uses a constrained scroll container', () => {
  const source = readFileSync(
    new URL('../../web/src/components/layout/PageLayout.jsx', import.meta.url),
    'utf8',
  );
  assert.ok(source.includes("height: isPrototypeShell ? '100dvh' : undefined"));
  assert.ok(source.includes("overflowY: isPrototypeShell"));
});

test('TC-P2-010 ranking period and category mappings are complete', () => {
  assert.deepEqual(RANK_PERIODS, ['today', 'week', 'month', 'year']);
  assert.deepEqual(RANK_CATEGORIES, ['all', 'text', 'image', 'video']);
});

test('TC-P0-001 category and vendor inference stay deterministic', () => {
  assert.equal(categoryOf({ model_name: 'bge-m3' }), 'embed');
  assert.equal(categoryOf({ model_name: 'seedance-2' }), 'video');
  assert.equal(categoryOf({ model_name: 'gpt-5-mini' }), 'text');
  assert.deepEqual(vendorOf({ icon: 'DeepSeek.Color' }), {
    key: 'deepseek',
    name: 'DeepSeek',
  });
  assert.equal(vendorOf({}).name, 'Other');
});
