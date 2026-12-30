/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
  isGemrouterPrototypePath,
  isGemrouterShellPath,
  isGemrouterStandalonePath,
} from '../../helpers/publicSite';
import { parseHomeAnchor } from '../../helpers/gemrouterRoutes';

function readSource(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

describe('Gemrouter shared chrome ownership', () => {
  test('keeps one persistent chrome outside route content', () => {
    const layout = readSource('../layout/PageLayout.jsx');
    const host = readSource('./GemrouterHostApp.jsx');
    const chrome = readSource('./HostChrome.jsx');
    const home = readSource('../home/gemrouter/GemrouterHome.jsx');

    expect((layout.match(/<HostChrome\b/g) || []).length).toBe(1);
    expect(layout).toContain('<HostChrome standalone={isStandaloneShell} />');
    expect(
      layout.indexOf('<HostChrome standalone={isStandaloneShell} />'),
    ).toBeLessThan(
      layout.indexOf(
        '<App />',
        layout.indexOf('<HostChrome standalone={isStandaloneShell} />'),
      ),
    );
    expect(chrome).toContain("data-gr-host-chrome=''");
    expect(chrome).toContain(
      "root?.addEventListener('click', onLinkClick, true)",
    );
    expect(host).not.toContain('HEADER_HTML');
    expect(host).not.toContain('OVERLAYS_HTML');
    expect(host).not.toContain(
      "document.addEventListener('click', onLinkClick",
    );
    expect(home).not.toContain('HostChrome');

    const standalone = chrome.slice(
      chrome.indexOf('export function GemrouterStandaloneShell'),
      chrome.indexOf('export default function HostChrome'),
    );
    const shared = chrome.slice(
      chrome.indexOf('export default function HostChrome'),
    );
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
      for (const path of ['/contact', '/trial']) {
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
    expect(
      (frames.match(/window\.GR_goPath\(data\.grGo\)/g) || []).length,
    ).toBe(1);
    expect((host.match(/initHostFrames\(\{/g) || []).length).toBe(1);
  });

  test('keeps home service and capability actions on smooth anchors', () => {
    const host = readSource('./GemrouterHostApp.jsx');
    const frames = readSource('./hostFrames.js');

    for (const id of [
      'integration',
      'routing',
      'ecosystem',
      'cost',
      'compliance',
    ]) {
      expect(parseHomeAnchor(`#${id}`)).toBe(id);
      expect(frames).toContain(`'${id}'`);
    }
    expect(host).toContain(
      "path === '/contact' && locationRef.current.pathname === '/'",
    );
    expect(host).toContain("navigateHomeAnchor('integration')");
    expect(host).toContain('onHomeAnchor: navigateHomeAnchor');
    expect(host).toContain("behavior = 'smooth'");
    expect(host).toContain("sendHomeAnchor(frame, location.hash, 'smooth')");
    expect(frames).toContain('a[href^="#"]');
    expect(frames).toContain('onHomeAnchor?.(id)');
    expect(frames).toContain('event.preventDefault()');
  });
});
