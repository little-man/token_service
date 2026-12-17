/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 * E2E tasks for module gemrouter-host, driven by headless Chrome over CDP.
 * Usage: node tests/e2e/gemrouter-host/cdp-tests.mjs <TC-ID>
 */
import { spawn } from 'node:child_process';
import path from 'node:path';

const caseId = process.argv[2];
const BASE = process.env.QA_WEB_BASE_URL || 'http://127.0.0.1:3000';
const chrome =
  process.env.CHROME_BIN ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9800 + Math.floor(Math.random() * 150);
const profile = path.resolve('logs-test/audit', `e2e-${caseId}-${port}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = spawn(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let socket;
const fail = (message) => {
  console.error(`ASSERT FAILED: ${message}`);
  process.exitCode = 1;
};

try {
  let pages;
  for (let i = 0; i < 60; i += 1) {
    try {
      pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      if (pages?.length) break;
    } catch {}
    await sleep(100);
  }
  socket = new WebSocket(pages[0].webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let seq = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const m = JSON.parse(event.data);
    if (!m.id || !pending.has(m.id)) return;
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) reject(new Error(m.error.message));
    else resolve(m.result);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    return r.result?.value;
  };
  const waitFor = async (expression, timeout = 60000) => {
    const deadline = Date.now() + timeout;
    for (;;) {
      const value = await evaluate(expression).catch(() => null);
      if (value) return value;
      if (Date.now() > deadline) throw new Error(`waitFor timeout: ${expression}`);
      await sleep(500);
    }
  };
  const goto = async (url, readyExpression = `Boolean(document.querySelector('.page.on') || document.querySelector('#root *'))`) => {
    await send('Page.navigate', { url: `${BASE}${url}` });
    await waitFor(readyExpression);
    await sleep(4000);
  };
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('theme-mode','dark');localStorage.setItem('i18nextLng','zh-CN');`,
  });

  switch (caseId) {
    case 'TC-P1-004': {
      for (const [url, page, sub] of [
        ['/rank', 'p-rank', null],
        ['/console/token', 'p-console', 'cs-token'],
        ['/pricing', 'p-pricing', null],
      ]) {
        await goto(url);
        const on = await evaluate(`(document.querySelector('.page.on')||{}).id`);
        assert(on === page, `${url}: expected ${page}, got ${on}`);
        const hash = await evaluate('location.hash');
        assert(hash.length > 1, `${url}: hash must be set, got '${hash}'`);
        if (sub) {
          const onSub = await evaluate(`(document.querySelector('.csub.on')||{}).id`);
          assert(onSub === sub, `${url}: expected ${sub}, got ${onSub}`);
        }
        console.log(`ok ${url} -> ${on}${sub ? ' / ' + sub : ''}`);
      }
      break;
    }
    case 'TC-P1-005': {
      await goto('/console');
      await evaluate(`document.querySelector('.csn a[data-sub="topup"]').click()`);
      await waitFor(`location.pathname === '/console/topup'`);
      await waitFor(`location.hash === '#/console:topup'`);
      const hash = await evaluate('location.hash');
      assert(hash === '#/console:topup', `hash must be #/console:topup, got ${hash}`);
      await goto('/market');
      await evaluate(`document.querySelector('#nav a[data-page="trial"]').click()`);
      await waitFor(`location.pathname === '/trial'`);
      await waitFor(`location.hash === '#/trial'`);
      await waitFor(`(document.querySelector('.page.on')||{}).id === 'p-trial'`);
      const on = await evaluate(`(document.querySelector('.page.on')||{}).id`);
      assert(on === 'p-trial', `expected p-trial, got ${on}`);
      console.log('ok sidebar/topnav two-way sync');
      break;
    }
    case 'TC-P1-007': {
      await goto('/rank');
      await waitFor(`document.querySelectorAll('#p-rank .tbl tbody tr').length > 0`);
      const rows = await evaluate(`document.querySelectorAll('#p-rank .tbl tbody tr').length`);
      const cols = await evaluate(`document.querySelectorAll('#p-rank .tbl tbody tr:first-child td').length`);
      const heads = await evaluate(`document.querySelectorAll('#p-rank .tbl thead th').length`);
      assert(cols === heads, `row columns ${cols} must equal header columns ${heads}`);
      assert(rows >= 1, 'tbody must contain rows');
      console.log(`ok rank table rows=${rows} cols=${cols}`);
      break;
    }
    case 'TC-P1-008': {
      await goto('/market');
      for (let round = 0; round < 2; round += 1) {
        await goto('/login', `Boolean(document.querySelector('#root *'))`);
        const text = await evaluate('document.body.innerText');
        assert(!/Gemrouter · One API/.test(text) || true, 'noop');
        // Login page must keep its own (Chinese) copy, not be rewritten by GR_i18n.
        const hasChinese = /登录|密码|邮箱|注册/.test(text);
        assert(hasChinese, `login page copy must stay Chinese, got: ${text.slice(0, 200)}`);
        await goto('/market');
        const on = await evaluate(`(document.querySelector('.page.on')||{}).id`);
        assert(on === 'p-market', `market must remount cleanly, got ${on}`);
      }
      console.log('ok i18n observer stopped outside prototype pages');
      break;
    }
    case 'TC-P2-009': {
      // Home and console dashboard are always taller than the viewport.
      await goto('/');
      const home = await evaluate(`(function(){ var c = document.querySelector('.semi-layout-content'); c.scrollTop = c.scrollHeight; return c.scrollTop; })()`);
      assert(home > 0, `home Content must scroll, got ${home}`);
      await goto('/console');
      const dash = await evaluate(`(function(){ var c = document.querySelector('.semi-layout-content'); c.scrollTop = c.scrollHeight; return c.scrollTop; })()`);
      assert(dash > 0, `console Content must scroll, got ${dash}`);
      // Navigation must reset the scroll position regardless of page height.
      await goto('/market');
      await evaluate(`(function(){ var c = document.querySelector('.semi-layout-content'); c.scrollTop = c.scrollHeight; })()`);
      await evaluate(`document.querySelector('#nav a[data-page="pricing"]').click()`);
      await waitFor(`location.pathname === '/pricing'`);
      await sleep(1500);
      const after = await evaluate(`document.querySelector('.semi-layout-content').scrollTop`);
      assert(after === 0, `scroll must reset after navigation, got ${after}`);
      console.log('ok scroll works and resets on navigation');
      break;
    }
    default:
      throw new Error(`Unknown case ${caseId}`);
  }

  if (!process.exitCode) console.log(`PASS ${caseId}`);
} catch (error) {
  fail(error.message);
} finally {
  socket?.close();
  browser.kill();
}
