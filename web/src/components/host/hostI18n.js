/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { getPrototypeTitle } from '../../helpers/gemrouterRoutes';
import { HostTextTranslator } from './hostTextTranslator';
import { toTraditional, translateChartOption } from './hostTranslationAssets';

const STORAGE_KEY = 'gr-lang-v5';
const REACT_STORAGE_KEY = 'i18nextLng';
const LANGUAGE_CODES = { en: 'EN', zh: 'CN', 'zh-TW': 'TW' };
const REACT_LANGUAGES = { en: 'en', zh: 'zh-CN', 'zh-TW': 'zh-TW' };
const NAVIGATION = {
  market: '模型广场',
  trial: '在线体验',
  docs: '文档',
  contact: '联系我们',
  console: '控制台',
  pricing: '定价',
};
const NAVIGATION_EN = {
  market: 'Models',
  trial: 'Playground',
  docs: 'Docs',
  contact: 'Contact us',
  console: 'Console',
  pricing: 'Pricing',
};

const roots = new Map();
let activeI18n = null;
let syncGeneration = 0;
let currentLanguage = 'zh';

export function normalizeHostLanguage(value) {
  const raw = String(value ?? '').trim();
  const lower = raw.toLowerCase();
  if (lower === 'en' || lower.startsWith('en-')) return 'en';
  if (
    lower === 'zh-tw' ||
    lower === 'zhtw' ||
    lower === 'zh-hk' ||
    lower === 'zh-mo' ||
    lower.startsWith('zh-hant')
  ) {
    return 'zh-TW';
  }
  return 'zh';
}

function readStoredLanguage() {
  try {
    return normalizeHostLanguage(
      localStorage.getItem(REACT_STORAGE_KEY) ||
        localStorage.getItem(STORAGE_KEY),
    );
  } catch {
    return 'zh';
  }
}

function persistLanguage(language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
    localStorage.setItem(REACT_STORAGE_KEY, REACT_LANGUAGES[language]);
  } catch {
    // The current page still works when storage is unavailable.
  }
}

function syncDocumentTitle(language) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const route = window.GR_currentRoute;
  if (!route) return;
  let title = getPrototypeTitle(route, language === 'en' ? 'en' : 'zh');
  if (language === 'zh-TW' && route.page !== 'home')
    title = toTraditional(title);
  document.title = title;
}

function syncChrome(language) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('lang', REACT_LANGUAGES[language]);
  document.documentElement.setAttribute('data-lang', language);
  const label = document.getElementById('langTxt');
  if (label) label.textContent = LANGUAGE_CODES[language];
  const selectedCode =
    language === 'en' ? 'en' : language === 'zh-TW' ? 'zh-Hant' : 'zh';
  document.querySelectorAll('#langList [data-lang]').forEach((option) => {
    const selected = option.getAttribute('data-lang') === selectedCode;
    option.setAttribute('aria-selected', String(selected));
  });
  document
    .querySelectorAll('#nav a[data-page], #mnav a[data-page]')
    .forEach((anchor) => {
      const key = anchor.getAttribute('data-page');
      if (!NAVIGATION[key]) return;
      const text =
        language === 'en'
          ? NAVIGATION_EN[key]
          : language === 'zh-TW'
            ? toTraditional(NAVIGATION[key])
            : NAVIGATION[key];
      const label = anchor.querySelector('.gr2-type');
      if (label) {
        label.textContent = text;
        return;
      }
      const textNode = [...anchor.childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim(),
      );
      if (textNode) textNode.nodeValue = text;
    });
  const signIn = document.getElementById('authEntry');
  if (signIn) {
    signIn.textContent =
      language === 'en' ? 'Sign in' : language === 'zh-TW' ? '登入' : '登录';
  }
}

function prepareDocs(record, language) {
  const document = record.root?.ownerDocument;
  if (!document) return;
  const current = document.documentElement.getAttribute('lang') || 'zh-CN';
  const isEnglish = current.toLowerCase().startsWith('en');
  const wantEnglish = language === 'en';
  if (isEnglish !== wantEnglish) {
    document.getElementById('langBtn')?.click();
  }
}

function translateCharts(language) {
  if (typeof document === 'undefined' || !window.echarts) return;
  for (const element of document.querySelectorAll('.gr-host-app div')) {
    let instance;
    try {
      instance = window.echarts.getInstanceByDom(element);
      if (!instance) continue;
      if (!element.__grHostChartOriginal) {
        element.__grHostChartOriginal = JSON.parse(
          JSON.stringify(instance.getOption()),
        );
      }
      if (element.__grHostChartLanguage === language) continue;
      const option = JSON.parse(JSON.stringify(element.__grHostChartOriginal));
      translateChartOption(option, language);
      instance.setOption(option, true);
      element.__grHostChartLanguage = language;
    } catch {
      // A chart must never block the surrounding text conversion.
    }
  }
}

function applyRecord(record, language) {
  if (!record.root) return;
  if (record.kind === 'docs') prepareDocs(record, language);
  record.translator.apply(record.root, language);
  const document = record.root.ownerDocument;
  document?.documentElement?.setAttribute('lang', REACT_LANGUAGES[language]);
  document?.documentElement?.setAttribute('data-lang', language);
}

function applyToRoots(language) {
  for (const record of roots.values()) applyRecord(record, language);
  translateCharts(language);
}

export function getHostLanguage() {
  return currentLanguage;
}

export function setHostLanguage(value) {
  const language = normalizeHostLanguage(value);
  const changed = language !== currentLanguage;
  currentLanguage = language;
  persistLanguage(language);
  syncChrome(language);
  applyToRoots(language);
  syncDocumentTitle(language);
  if (activeI18n) {
    const reactLanguage = REACT_LANGUAGES[language];
    if (activeI18n.language !== reactLanguage) {
      activeI18n.changeLanguage(reactLanguage);
    }
  }
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('gr:lang', { detail: { lang: language } }),
    );
  }
  return language;
}

export function mountHostLanguage(root, kind = 'host') {
  if (!root) return () => {};
  roots.get(root)?.translator.dispose();
  const translator = new HostTextTranslator(root, kind);
  const record = { root, kind, translator };
  roots.set(root, record);
  applyRecord(record, currentLanguage);
  translator.observe();
  return () => {
    if (roots.get(root) !== record) return;
    translator.dispose();
    roots.delete(root);
  };
}

export function installHostLanguageSync(i18n) {
  const generation = ++syncGeneration;
  activeI18n = i18n;
  const onReactLanguage = (language) => setHostLanguage(language);
  i18n.on('languageChanged', onReactLanguage);
  setHostLanguage(readStoredLanguage());
  return () => {
    i18n.off('languageChanged', onReactLanguage);
    if (generation === syncGeneration && activeI18n === i18n) {
      activeI18n = null;
    }
  };
}

if (typeof window !== 'undefined') {
  window.GR_applyLanguage = setHostLanguage;
  window.GR_i18n = {
    get lang() {
      return currentLanguage === 'en' ? 'en' : 'zh';
    },
    set: setHostLanguage,
    refresh: () => applyToRoots(currentLanguage),
  };
}
