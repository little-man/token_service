/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { supportedLanguages } from './language';

const webRoot = path.resolve(import.meta.dir, '../..');
const ts = createRequire(path.join(webRoot, 'package.json'))('typescript');
const sourceRoots = [
  'src/components/home/gemrouter',
  'src/components/layout/public',
  'src/pages/Gemrouter',
];

function collectTranslationKeys() {
  const keys = new Set();
  for (const root of sourceRoots) {
    const names = fs.readdirSync(path.join(webRoot, root), {
      recursive: true,
    });
    for (const name of names) {
      if (!/\.(js|jsx)$/.test(name) || name.endsWith('.test.js')) continue;
      const filename = path.join(webRoot, root, name);
      const source = ts.createSourceFile(
        filename,
        fs.readFileSync(filename, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        name.endsWith('x') ? ts.ScriptKind.JSX : ts.ScriptKind.JS,
      );
      const visit = (node) => {
        if (ts.isCallExpression(node)) {
          const callee = node.expression;
          const isTranslationCall =
            (ts.isIdentifier(callee) && callee.text === 't') ||
            (ts.isPropertyAccessExpression(callee) && callee.name.text === 't');
          const firstArg = node.arguments[0];
          if (
            isTranslationCall &&
            firstArg &&
            (ts.isStringLiteral(firstArg) ||
              ts.isNoSubstitutionTemplateLiteral(firstArg))
          ) {
            keys.add(firstArg.text);
          }
        }
        if (
          name === 'contactValidation.js' &&
          ts.isStringLiteral(node) &&
          /[\u3400-\u9fff]/.test(node.text)
        ) {
          keys.add(node.text);
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  }
  return [...keys].sort();
}

const translationKeys = collectTranslationKeys();
const placeholderPattern = /{{\s*[\w.-]+\s*}}/g;

describe('Gemrouter locale completeness', () => {
  test('the source scan covers the new interface', () => {
    expect(translationKeys.length).toBeGreaterThan(300);
    expect(translationKeys).toContain('一个 API 网关');
    expect(translationKeys).toContain('请确认隐私政策与信息使用说明');
  });

  for (const language of supportedLanguages) {
    test(`${language} has every key with non-empty text and intact placeholders`, () => {
      const locale = JSON.parse(
        fs.readFileSync(
          path.join(webRoot, 'src/i18n/locales', `${language}.json`),
          'utf8',
        ),
      );
      const missing = [];
      const empty = [];
      const placeholderMismatch = [];

      for (const key of translationKeys) {
        if (!Object.hasOwn(locale, key)) {
          missing.push(key);
          continue;
        }
        const value = locale[key];
        if (typeof value !== 'string' || !value.trim()) empty.push(key);
        if (typeof value !== 'string') continue;
        const sourcePlaceholders = key.match(placeholderPattern) || [];
        const translatedPlaceholders = value.match(placeholderPattern) || [];
        if (
          sourcePlaceholders.length !== translatedPlaceholders.length ||
          sourcePlaceholders.some(
            (placeholder) => !translatedPlaceholders.includes(placeholder),
          )
        ) {
          placeholderMismatch.push(key);
        }
      }

      expect({ missing, empty, placeholderMismatch }).toEqual({
        missing: [],
        empty: [],
        placeholderMismatch: [],
      });
    });
  }
});
