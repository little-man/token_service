/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { HOME_TEXT_ZH } from './generated/prototypeTranslations';

const originals = new WeakMap();
const dynamicChinese = new WeakMap();

export function localizeHomeText(original, language, i18n) {
  const source = String(original || '');
  const key = source.trim();
  const chinese = HOME_TEXT_ZH[key];
  if (language === 'zh' || language?.startsWith('zh')) {
    if (language !== 'zh-CN' && chinese && i18n?.exists(chinese)) {
      return i18n.t(chinese);
    }
    return chinese || source;
  }
  if (!language || language === 'en' || language.startsWith('en')) {
    return source;
  }
  if (chinese && i18n?.exists(chinese)) return i18n.t(chinese);
  return source;
}

export function setHomeText(element, original, language, i18n, chinese) {
  if (!element) return;
  element.textContent = original;
  if (element.firstChild?.nodeType === Node.TEXT_NODE) {
    const node = element.firstChild;
    originals.set(node, original);
    if (chinese) dynamicChinese.set(node, chinese);
    const localized = language?.startsWith('zh')
      ? language !== 'zh-CN' && chinese && i18n?.exists(chinese)
        ? i18n.t(chinese)
        : chinese || localizeHomeText(original, language, i18n)
      : localizeHomeText(original, language, i18n);
    node.nodeValue = localized;
  }
}

export function applyHomeLanguage(root, language, i18n) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentNode;
    if (!parent || /^(SCRIPT|STYLE|CANVAS|NOSCRIPT)$/i.test(parent.nodeName)) {
      continue;
    }
    if (!originals.has(node)) originals.set(node, node.nodeValue);
    const original = originals.get(node);
    const lead = original.match(/^\s*/)?.[0] || '';
    const tail = original.match(/\s*$/)?.[0] || '';
    const chinese = language?.startsWith('zh') && dynamicChinese.get(node);
    const translated = (
      language !== 'zh-CN' && chinese && i18n?.exists(chinese)
        ? i18n.t(chinese)
        : chinese || localizeHomeText(original, language, i18n)
    ).trim();
    node.nodeValue = lead + translated + tail;
  }

  const languageText = root.querySelector('#langTxt');
  if (languageText) {
    languageText.textContent = language?.startsWith('zh')
      ? '中文'
      : language?.startsWith('en')
        ? 'EN'
        : String(language || 'en')
            .slice(0, 2)
            .toUpperCase();
  }
  root.querySelectorAll('#langMenu [data-lang]').forEach((button) => {
    const value = button.getAttribute('data-lang');
    const active =
      value === language || (value === 'zh' && language?.startsWith('zh'));
    button.classList.toggle('cur', active);
  });
  document.documentElement.setAttribute(
    'lang',
    language === 'zh' ? 'zh-CN' : language || 'en',
  );
}
