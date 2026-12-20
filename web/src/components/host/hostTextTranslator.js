/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import {
  canonicalSource,
  HOME_ZH,
  hostEnglish,
  normalizeText,
  toTraditional,
} from './hostTranslationAssets';

const TRANSLATABLE_ATTRIBUTES = [
  'placeholder',
  'title',
  'aria-label',
  'alt',
  'data-toast',
];
const EXCLUDED_ANCESTOR = [
  '#lang',
  '#navigation',
  '#authEntry',
  '.lang',
  '.lang-menu',
  '[data-no-translate]',
  'pre',
  'code',
  'script',
  'style',
  'textarea',
  'svg',
  'iframe',
  '[contenteditable="true"]',
  '[contenteditable=""]',
].join(',');

function isExcluded(node) {
  const element = node?.nodeType === 1 ? node : node?.parentElement;
  return Boolean(element?.closest?.(EXCLUDED_ANCESTOR));
}

function sourceAndWhitespace(value) {
  const source = String(value ?? '');
  return {
    lead: source.match(/^\s*/)?.[0] || '',
    tail: source.match(/\s*$/)?.[0] || '',
    source,
  };
}

export class HostTextTranslator {
  constructor(root, kind = 'host') {
    this.root = root;
    this.kind = kind;
    this.language = 'zh';
    this.originalText = new WeakMap();
    this.originalAttributes = new WeakMap();
    this.writtenText = new WeakMap();
    this.writtenAttributes = new WeakMap();
    this.pendingText = new Set();
    this.pendingAttributes = new Set();
    this.pendingRoots = new Set();
    this.frame = null;
    this.observer = null;
    this.flush = this.flush.bind(this);
  }

  translatedValue(original, language, heading = false) {
    if (this.kind === 'home') {
      if (language === 'en') return original;
      const key = normalizeText(original);
      const chinese = HOME_ZH[key] ?? key;
      return language === 'zh-TW' ? toTraditional(chinese) : chinese;
    }
    if (language === 'en') {
      if (this.kind === 'docs') return original;
      return hostEnglish(original, heading) ?? original;
    }
    if (language === 'zh') return original;
    return toTraditional(normalizeText(original));
  }

  writeText(node, value) {
    if (node.nodeValue === value) {
      this.writtenText.set(node, value);
      return;
    }
    this.writtenText.set(node, value);
    node.nodeValue = value;
  }

  applyText(node, language = this.language) {
    if (!node || node.nodeType !== 3 || isExcluded(node)) return;
    const current = node.nodeValue;
    if (!current || !current.trim()) return;
    const previousWrite = this.writtenText.get(node);
    if (!this.originalText.has(node) || previousWrite !== current) {
      this.originalText.set(node, canonicalSource(current, this.kind));
    }
    const original = this.originalText.get(node);
    const { lead, tail } = sourceAndWhitespace(original);
    const heading = Boolean(node.parentElement?.closest?.('h1,h2,h3,h4'));
    const translated = this.translatedValue(original, language, heading);
    const output =
      translated === original ? original : `${lead}${translated}${tail}`;
    this.writeText(node, output);
  }

  applyAttributes(element, language = this.language) {
    if (!element || element.nodeType !== 1 || isExcluded(element)) return;
    let originals = this.originalAttributes.get(element);
    if (!originals) {
      originals = {};
      this.originalAttributes.set(element, originals);
    }
    let writes = this.writtenAttributes.get(element);
    if (!writes) {
      writes = {};
      this.writtenAttributes.set(element, writes);
    }
    for (const attribute of TRANSLATABLE_ATTRIBUTES) {
      const current = element.getAttribute(attribute);
      if (current === null || !current.trim()) continue;
      if (
        !Object.hasOwn(originals, attribute) ||
        writes[attribute] !== current
      ) {
        originals[attribute] = canonicalSource(current, this.kind);
      }
      const translated = this.translatedValue(originals[attribute], language);
      if (current !== translated) element.setAttribute(attribute, translated);
      writes[attribute] = translated;
    }
  }

  apply(root = this.root, language = this.language) {
    if (!root) return;
    this.language = language;
    if (root.nodeType === 3) {
      this.applyText(root, language);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) this.applyAttributes(root, language);
    const document = root.ownerDocument || (root.nodeType === 9 ? root : null);
    if (!document) return;
    const view = document.defaultView || globalThis;
    const walker = document.createTreeWalker(
      root,
      view.NodeFilter.SHOW_TEXT,
      null,
    );
    let node = walker.nextNode();
    while (node) {
      this.applyText(node, language);
      node = walker.nextNode();
    }
    const elements = root.querySelectorAll?.('*') || [];
    for (const element of elements) this.applyAttributes(element, language);
  }

  flush() {
    this.frame = null;
    const roots = [...this.pendingRoots];
    const text = [...this.pendingText];
    const attributes = [...this.pendingAttributes];
    this.pendingRoots.clear();
    this.pendingText.clear();
    this.pendingAttributes.clear();
    for (const root of roots) this.apply(root);
    for (const node of text) {
      if (this.writtenText.get(node) !== node.nodeValue) this.applyText(node);
    }
    for (const element of attributes) this.applyAttributes(element);
  }

  schedule() {
    if (this.frame !== null) return;
    const view = this.root?.ownerDocument?.defaultView || globalThis;
    this.frame = view.requestAnimationFrame(this.flush);
  }

  observe() {
    if (this.observer || !this.root) return;
    const view = this.root.ownerDocument?.defaultView || globalThis;
    if (!view.MutationObserver) return;
    this.observer = new view.MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          const node = mutation.target;
          if (this.writtenText.get(node) !== node.nodeValue) {
            this.pendingText.add(node);
          }
        } else if (mutation.type === 'attributes') {
          const element = mutation.target;
          const writes = this.writtenAttributes.get(element);
          if (
            writes?.[mutation.attributeName] !==
            element.getAttribute(mutation.attributeName)
          ) {
            this.pendingAttributes.add(element);
          }
        } else {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === 3) this.pendingText.add(node);
            else if (node.nodeType === 1 && !isExcluded(node)) {
              this.pendingRoots.add(node);
            }
          }
        }
      }
      if (
        this.pendingText.size ||
        this.pendingAttributes.size ||
        this.pendingRoots.size
      ) {
        this.schedule();
      }
    });
    this.observer.observe(this.root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATABLE_ATTRIBUTES,
    });
  }

  dispose() {
    this.observer?.disconnect();
    this.observer = null;
    if (this.frame !== null) {
      const view = this.root?.ownerDocument?.defaultView || globalThis;
      view.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    this.pendingText.clear();
    this.pendingAttributes.clear();
    this.pendingRoots.clear();
  }
}
