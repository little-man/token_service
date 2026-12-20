/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { afterEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { normalizeHostLanguage } from './hostI18n';
import { HostTextTranslator } from './hostTextTranslator';

const windows = new Set();
function createDocument() {
  const window = new Window();
  windows.add(window);
  return window.document;
}

afterEach(() => {
  for (const window of windows) window.close();
  windows.clear();
});

describe('Gemrouter host language normalization', () => {
  test('keeps three canonical languages and reads legacy values', () => {
    expect(normalizeHostLanguage('en-US')).toBe('en');
    expect(normalizeHostLanguage('zh')).toBe('zh');
    expect(normalizeHostLanguage('zh-CN')).toBe('zh');
    expect(normalizeHostLanguage('zh-Hans')).toBe('zh');
    expect(normalizeHostLanguage('zh-TW')).toBe('zh-TW');
    expect(normalizeHostLanguage('zh-Hant')).toBe('zh-TW');
    expect(normalizeHostLanguage('')).toBe('zh');
  });
});

describe('Gemrouter reversible text translation', () => {
  test('round-trips host copy without translating the language menu or code', () => {
    const document = createDocument();
    document.body.innerHTML = `
      <div id="lang"><button>English</button><button>简体中文</button><button>繁體中文</button></div>
      <p id="copy">在线体验</p>
      <input id="field" placeholder="输入">
      <pre id="code">图片生成</pre>
    `;
    const translator = new HostTextTranslator(document.body);
    const menu = document.getElementById('lang').innerHTML;
    const code = document.getElementById('code').textContent;

    translator.apply(document.body, 'en');
    expect(document.getElementById('copy').textContent).toBe('Playground');
    expect(document.getElementById('field').getAttribute('placeholder')).toBe(
      'Input',
    );
    expect(document.getElementById('lang').innerHTML).toBe(menu);
    expect(document.getElementById('code').textContent).toBe(code);

    translator.apply(document.body, 'zh-TW');
    expect(document.getElementById('copy').textContent).toBe('在線體驗');
    expect(document.getElementById('lang').innerHTML).toBe(menu);
    expect(document.getElementById('code').textContent).toBe(code);

    translator.apply(document.body, 'zh');
    expect(document.getElementById('copy').textContent).toBe('在线体验');
    translator.apply(document.body, 'en');
    expect(document.getElementById('copy').textContent).toBe('Playground');
    translator.dispose();
  });

  test('uses the English home source for simplified and traditional output', () => {
    const document = createDocument();
    document.body.innerHTML = '<h1>One API gateway</h1>';
    const translator = new HostTextTranslator(document.body, 'home');
    const heading = document.querySelector('h1');

    translator.apply(document.body, 'zh');
    expect(heading.textContent).toBe('一站式 API 网关');
    translator.apply(document.body, 'zh-TW');
    expect(heading.textContent).toBe('一站式 API 網關');
    translator.apply(document.body, 'en');
    expect(heading.textContent).toBe('One API gateway');
    translator.dispose();
  });

  test('applies the same language to fresh DOM and follows dynamic updates', async () => {
    const document = createDocument();
    const first = document.createElement('p');
    first.textContent = '图片生成';
    document.body.appendChild(first);
    const firstTranslator = new HostTextTranslator(document.body);
    firstTranslator.apply(document.body, 'en');
    expect(first.textContent).toBe('Image generation');
    firstTranslator.dispose();

    document.body.innerHTML = '<p id="dynamic">图片生成</p>';
    const translator = new HostTextTranslator(document.body);
    translator.apply(document.body, 'en');
    expect(document.getElementById('dynamic').textContent).toBe(
      'Image generation',
    );
    translator.observe();

    const added = document.createElement('p');
    added.textContent = '视频生成';
    document.body.appendChild(added);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(added.textContent).toBe('Video generation');

    const dynamic = document.getElementById('dynamic').firstChild;
    dynamic.nodeValue = '音乐生成';
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(document.getElementById('dynamic').textContent).toBe(
      'Music generation',
    );
    translator.apply(document.body, 'zh');
    expect(document.getElementById('dynamic').textContent).toBe('音乐生成');
    translator.dispose();
  });
});
