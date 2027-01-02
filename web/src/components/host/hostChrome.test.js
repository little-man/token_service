/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, spyOn, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { OVERLAYS_HTML, PAGES_HTML } from './generated/hostMarkup';
import {
  isolateClosedAuthFormsMarkup,
  mountConsolePasswordFields,
  protectMarketSearchMarkup,
  unmountConsolePasswordFields,
} from './hostMarkupSafety';
import { syncConsoleSidebar } from './hostUI';
import { API } from '../../helpers/apiClient';
import { copyTokenKey, initHostConsole } from './hostConsole';
import {
  isGemrouterPrototypePath,
  isGemrouterShellPath,
  isGemrouterStandalonePath,
} from '../../helpers/publicSite';
import { parseHomeAnchor } from '../../helpers/gemrouterRoutes';

function readSource(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

describe('Gemrouter password autofill isolation', () => {
  test('hardens the actual generated search and auth markup before mounting', () => {
    const searchTag = protectMarketSearchMarkup(PAGES_HTML).match(
      /<input\b[^>]*\bid="mkxQ"[^>]*>/,
    )?.[0];
    expect(searchTag).toContain('value=""');
    expect(searchTag).toContain('readonly');
    expect(searchTag).toContain('autocomplete="one-time-code"');
    expect(protectMarketSearchMarkup(PAGES_HTML)).not.toContain('type="password"');

    const overlays = isolateClosedAuthFormsMarkup(OVERLAYS_HTML);
    const templateStart = overlays.indexOf('<template id="authFormsTemplate">');
    const templateEnd = overlays.indexOf('</template>', templateStart);
    expect(templateStart).toBeGreaterThan(-1);
    expect(templateEnd).toBeGreaterThan(templateStart);
    expect(overlays.slice(0, templateStart)).not.toContain('type="password"');
    expect(overlays.slice(templateEnd)).not.toContain('type="password"');
  });

  test('creates console password fields only for the personal settings route', () => {
    const dom = new Window();
    dom.document.body.innerHTML = protectMarketSearchMarkup(PAGES_HTML);
    const root = dom.document.getElementById('cs-personal');
    expect(root.querySelectorAll('.st-pw input')).toHaveLength(0);

    mountConsolePasswordFields(root);
    expect(root.querySelectorAll('.st-pw input[type="password"]')).toHaveLength(3);
    mountConsolePasswordFields(root);
    expect(root.querySelectorAll('.st-pw input')).toHaveLength(3);

    unmountConsolePasswordFields(root);
    expect(root.querySelectorAll('.st-pw input')).toHaveLength(0);
  });

  test('mounts credentials only while the auth dialog is open', () => {
    const dom = new Window();
    dom.document.body.innerHTML = isolateClosedAuthFormsMarkup(OVERLAYS_HTML);
    const runAuth = new Function(
      'window',
      'document',
      'localStorage',
      'setInterval',
      'setTimeout',
      readSource('../../../reference/gemrouter/host/scripts/authJs.js'),
    );
    runAuth(
      dom,
      dom.document,
      dom.localStorage,
      () => 0,
      (callback) => {
        callback();
        return 0;
      },
    );

    const modal = dom.document.getElementById('authModal');
    expect(modal.querySelectorAll('.ath-pane')).toHaveLength(0);
    expect(modal.querySelector('input[type="password"]')).toBeNull();

    dom.GR_authOpen('login');
    expect(modal.hidden).toBe(false);
    expect(modal.hasAttribute('inert')).toBe(false);
    expect(modal.querySelectorAll('.ath-pane')).toHaveLength(2);
    expect(modal.querySelector('[data-pane="login"]').hidden).toBe(false);
    expect(modal.querySelector('[data-pane="signup"]').hidden).toBe(true);

    dom.GR_authClose();
    expect(modal.hidden).toBe(true);
    expect(modal.hasAttribute('inert')).toBe(true);
    expect(modal.querySelectorAll('.ath-pane')).toHaveLength(0);

    dom.GR_authOpen('signup');
    expect(modal.querySelectorAll('.ath-pane')).toHaveLength(2);
    expect(modal.querySelector('[data-pane="signup"]').hidden).toBe(false);
    dom.GR_authClose();
  });

  test('unlocks search only through an explicit user interaction', () => {
    const features = readSource('./hostFeatures.js');
    const runtime = readSource('./hostRuntime.js');
    expect(features).toContain("bag.listen(input, 'pointerdown', unlock)");
    expect(features).toContain("bag.listen(input, 'focus', unlock)");
    expect(features).toContain("bag.listen(input, 'keydown', unlock)");
    expect(runtime).toContain('authJs: authJsSource');
  });

  test('keeps quick-start copy feedback above the modal backdrop', () => {
    const features = readSource('./hostFeatures.js');
    expect(features).toContain("toastElement.style.zIndex = '10000'");
  });
});

describe('Gemrouter console sidebar visibility', () => {
  const moduleCases = [
    ['dashboard', 'console', 'detail'],
    ['token', 'console', 'token'],
    ['log', 'console', 'log'],
    ['midjourney', 'console', 'midjourney'],
    ['task', 'console', 'task'],
    ['playground', 'chat', 'playground'],
    ['video', 'video', 'minimax-h3'],
    ['topup', 'personal', 'topup'],
    ['invoice', 'personal', 'invoice'],
    ['personal', 'personal', 'personal'],
    ['routing', 'personal', 'route_policy'],
  ];

  function enabledConfig() {
    return {
      console: {
        enabled: true,
        detail: true,
        token: true,
        log: true,
        midjourney: true,
        task: true,
      },
      chat: { enabled: true, playground: true },
      video: { enabled: true, 'minimax-h3': true },
      personal: {
        enabled: true,
        topup: true,
        invoice: true,
        personal: true,
        route_policy: true,
      },
    };
  }

  test('maps every prototype console entry to its admin module switch', () => {
    const dom = new Window();
    dom.document.body.innerHTML = PAGES_HTML;

    for (const [sub, section, module] of moduleCases) {
      const config = enabledConfig();
      config[section][module] = false;
      syncConsoleSidebar(config, dom.document);
      expect(
        dom.document.querySelector(`.csn a[data-sub="${sub}"]`).hidden,
      ).toBe(true);
    }
  });

  test('hides empty groups and restores entries when switches are re-enabled', () => {
    const dom = new Window();
    dom.document.body.innerHTML = PAGES_HTML;
    const config = enabledConfig();
    config.console.enabled = false;
    config.chat.enabled = false;
    config.video.enabled = false;
    config.personal.enabled = false;

    syncConsoleSidebar(config, dom.document);
    const groups = dom.document.querySelectorAll('.csn .csg');
    expect([...groups].every((group) => group.hidden)).toBe(true);

    syncConsoleSidebar(enabledConfig(), dom.document);
    expect([...groups].every((group) => !group.hidden)).toBe(true);
    const links = dom.document.querySelectorAll('.csn a[data-sub]');
    expect([...links].every((link) => !link.hidden)).toBe(true);
  });

  test('applies status config with the same defaults as the React sidebar', () => {
    const features = readSource('./hostFeatures.js');
    expect(features).toContain(
      'syncConsoleSidebar(resolveAdminSidebarConfig(status));',
    );
    expect(features).toContain('return mergeAdminConfig(null);');
  });
});

describe('Gemrouter shared chrome ownership', () => {
  test('keeps one persistent chrome outside route content', () => {
    const layout = readSource('../layout/PageLayout.jsx');
    const host = readSource('./GemrouterHostApp.jsx');
    const chrome = readSource('./HostChrome.jsx');
    const home = readSource('../home/gemrouter/GemrouterHome.jsx');

    expect((layout.match(/<HostChrome\b/g) || []).length).toBe(1);
    expect(layout).toContain('<HostChrome standalone={isStandaloneShell} />');
    expect(layout.indexOf('<HostChrome standalone={isStandaloneShell} />')).toBeLessThan(
      layout.indexOf('<App />', layout.indexOf('<HostChrome standalone={isStandaloneShell} />')),
    );
    expect(chrome).toContain("data-gr-host-chrome=''");
    expect(chrome).toContain("root?.addEventListener('click', onLinkClick, true)");
    expect(host).not.toContain('HEADER_HTML');
    expect(host).not.toContain('OVERLAYS_HTML');
    expect(host).not.toContain("document.addEventListener('click', onLinkClick");
    expect(home).not.toContain('HostChrome');

    const standalone = chrome.slice(
      chrome.indexOf('export function GemrouterStandaloneShell'),
      chrome.indexOf('export default function HostChrome'),
    );
    const shared = chrome.slice(chrome.indexOf('export default function HostChrome'));
    expect(standalone).not.toContain('<HostChrome');
    expect(standalone).toContain('ensureHostScripts()');
    expect(shared).not.toContain('ensureHostScripts()');
  });

  test('collapses the persistent account menu until the trigger opens it', () => {
    const styles = readSource('../layout/public/public-layout.css');
    const session = readSource('./hostSession.js');

    expect(styles).toMatch(
      /\.gr-host-chrome \.account:not\(\.open\) \.account-pop\s*\{\s*display: none;/,
    );
    expect(styles).toMatch(
      /\.gr-host-chrome \.account\.open \.account-pop\s*\{\s*display: block;/,
    );
    expect(styles).toContain('.gr-host-chrome #accountMenu[hidden]');
    expect(session).toContain("account?.classList.toggle('open', open)");
    expect(session).toContain(
      "trigger?.setAttribute('aria-expanded', open ? 'true' : 'false')",
    );
  });

  test('keeps repeated route transitions on the same chrome invariant', () => {
    const layout = readSource('../layout/PageLayout.jsx');
    const chrome = readSource('./HostChrome.jsx');

    for (let iteration = 0; iteration < 20; iteration += 1) {
      for (const path of ['/', '/contact', '/trial']) {
        expect(isGemrouterPrototypePath(path)).toBe(true);
        expect(isGemrouterShellPath(path)).toBe(true);
        expect(isGemrouterStandalonePath(path)).toBe(false);
        expect((layout.match(/<HostChrome\b/g) || []).length).toBe(1);
        expect((chrome.match(/data-gr-host-chrome=''/) || []).length).toBe(1);
      }
      expect(isGemrouterPrototypePath('/login')).toBe(false);
      expect(isGemrouterStandalonePath('/login')).toBe(true);
    }
  });
});

describe('Gemrouter iframe navigation ownership', () => {
  test('uses hostFrames instead of the legacy generated grHost listener', () => {
    const runtime = readSource('./hostRuntime.js');
    const frames = readSource('./hostFrames.js');
    const host = readSource('./GemrouterHostApp.jsx');

    expect(runtime).toContain("'grHost'");
    expect(runtime).toContain('LEGACY_LANGUAGE_SCRIPTS.has(script.id)');
    expect((frames.match(/window\.GR_goPath\(data\.grGo\)/g) || []).length).toBe(1);
    expect((host.match(/initHostFrames\(\{/g) || []).length).toBe(1);
  });

  test('keeps home service and capability actions on smooth anchors', () => {
    const host = readSource('./GemrouterHostApp.jsx');
    const frames = readSource('./hostFrames.js');

    for (const id of ['integration', 'routing', 'ecosystem', 'cost', 'compliance']) {
      expect(parseHomeAnchor(`#${id}`)).toBe(id);
      expect(frames).toContain(`'${id}'`);
    }
    expect(host).toContain("path === '/contact' && locationRef.current.pathname === '/'");
    expect(host).toContain("navigateHomeAnchor('integration')");
    expect(host).toContain('onHomeAnchor: navigateHomeAnchor');
    expect(host).toContain("behavior = 'smooth'");
    expect(host).toContain("sendHomeAnchor(frame, location.hash, 'smooth')");
    expect(frames).toContain('a[href^="#"]');
    expect(frames).toContain('onHomeAnchor?.(id)');
    expect(frames).toContain('event.preventDefault()');
  });

  test('keeps the brand logo scrolling to the top inside the frame', () => {
    const frames = readSource('./hostFrames.js');

    // srcdoc 里原生 #top 锚点会按父页面 base URL 重新加载宿主应用，
    // 必须拦截为 iframe 内部滚动，且不能走 onHomeAnchor 路由导航。
    expect(frames).toContain("if (id === 'top')");
    expect(frames).toContain(
      "frameDocument.defaultView?.scrollTo({ top: 0, behavior: 'smooth' })",
    );
    const topBranch = frames.slice(frames.indexOf("if (id === 'top')"));
    expect(topBranch.indexOf('event.preventDefault()')).toBeLessThan(
      topBranch.indexOf('if (!HOME_SCROLL_ANCHORS.has(id))'),
    );
  });
});

describe('Gemrouter token creation', () => {
  test('creates a token and copies its complete API key', async () => {
    const dom = new Window({ url: 'http://localhost:3000/console/token' });
    const globals = [
      'window',
      'document',
      'localStorage',
      'navigator',
      'DOMParser',
      'MutationObserver',
      'Node',
      'Element',
      'Option',
    ];
    const originals = new Map(globals.map((key) => [key, globalThis[key]]));
    const requests = [];
    const copied = [];
    const rawKey = 'a'.repeat(48);
    let getSpy;
    let requestSpy;
    let clipboardSpy;
    try {
      Object.assign(globalThis, {
        window: dom,
        document: dom.document,
        localStorage: dom.localStorage,
        navigator: dom.navigator,
        DOMParser: dom.DOMParser,
        MutationObserver: dom.MutationObserver,
        Node: dom.Node,
        Element: dom.Element,
        Option: dom.Option,
      });
      getSpy = spyOn(API, 'get').mockImplementation(async () => ({
        data: { success: true, data: { items: [] } },
      }));
      requestSpy = spyOn(API, 'request').mockImplementation(async (config) => {
        requests.push(config);
        return {
          data: config.url === '/api/token/7/key'
            ? { success: true, data: { key: rawKey } }
            : { success: true },
        };
      });
      clipboardSpy = spyOn(dom.navigator.clipboard, 'writeText').mockImplementation(
        async (value) => { copied.push(value); },
      );
      document.body.innerHTML = PAGES_HTML;
      localStorage.setItem('user', JSON.stringify({ id: 1, role: 1 }));
      const bag = {
        listeners: [],
        listen(target, type, handler, options) {
          target?.addEventListener(type, handler, options);
        },
      };
      initHostConsole(bag);
      const create = [...document.querySelectorAll('#cs-token button')].find(
        (button) => /新建密钥/.test(button.textContent),
      );
      create.click();
      const dialog = document.querySelector('.gr-operation-modal');
      expect(dialog).not.toBeNull();
      dialog.querySelector('input[name="name"]').value = '测试密钥';
      dialog.querySelector('input[name="quota"]').value = '100';
      dialog.querySelector('input[name="days"]').value = '30';
      dialog.querySelector('input[name="group"]').value = '测试';
      dialog.querySelector('.btn-solid').click();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({ method: 'post', url: '/api/token/' });
      expect(requests[0].data).toMatchObject({
        name: '测试密钥',
        remain_quota: 50000000,
        unlimited_quota: false,
        group: '测试',
      });
      expect(requests[0].data.expired_time).toBeGreaterThan(
        Math.floor(Date.now() / 1000) + 29 * 86400,
      );

      const fullKey = await copyTokenKey({ id: 7 });
      expect(fullKey).toBe(`sk-${rawKey}`);
      expect(requests[1]).toMatchObject({ method: 'post', url: '/api/token/7/key' });
      expect(copied).toEqual([`sk-${rawKey}`]);
      expect(copied[0]).toHaveLength(51);
    } finally {
      getSpy?.mockRestore();
      requestSpy?.mockRestore();
      clipboardSpy?.mockRestore();
      for (const [key, value] of originals) {
        if (typeof value === 'undefined') delete globalThis[key];
        else globalThis[key] = value;
      }
      await dom.close();
    }
  });

  test('wires the masked key column to the one-click copy handler', () => {
    const data = readSource('./hostData.js');
    const console = readSource('./hostConsole.js');
    expect(data).toContain('class="mono gr-token-key"');
    expect(data).toContain('data-token-copy="${t.id}"');
    expect(data).toContain('title="点击复制完整密钥"');
    expect(data).toContain('sk-••••••••${esc(String(t.key || ');
    expect(console).toContain("target.closest?.('[data-token-copy]')");
    expect(console).toContain('await copyTokenKey(token);');
    expect(console).toContain("notify('完整密钥已复制')");
  });
});
