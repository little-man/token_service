/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import * as OpenCC from 'opencc-js';
import { HOST_SCRIPTS } from './generated/hostScripts';

function scriptCode(id) {
  const script = HOST_SCRIPTS.find((item) => item.id === id);
  if (!script) throw new Error(`Missing host translation source: ${id}`);
  return script.code;
}

function decodeBase64Json(value) {
  const binary = globalThis.atob(value);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

const hostCode = scriptCode('i18n');
const hostMatch = hostCode.match(/B64\s*=\s*(['"])([^'"]+)\1/);
if (!hostMatch) throw new Error('Cannot locate the host English dictionary');
export const HOST_EN = decodeBase64Json(hostMatch[2]);

const homeCode = scriptCode('homeZh');
const homeMatch = homeCode.match(/var ZH=(\{[\s\S]*?\});\s*var SKIP/);
if (!homeMatch) throw new Error('Cannot locate the home Chinese dictionary');
export const HOME_ZH = JSON.parse(homeMatch[1]);

const traditional = OpenCC.Converter({ from: 'cn', to: 'tw' });
const simplified = OpenCC.Converter({ from: 'tw', to: 'cn' });
export const toTraditional = (value) => traditional(String(value ?? ''));
export const toSimplified = (value) => simplified(String(value ?? ''));

const HEADING_CONTEXT = {
  用户: 'users',
  你自己: '',
  同: '',
  其余: '',
  接成: '',
  收进: '',
  对齐: '',
  与团队: '',
  就能跑: '',
  标价即你: 'You pay',
  一张账: 'your own bill',
  实际付的钱: 'the listed price',
  用量管理: 'usage control',
  多少量: 'how much usage you get',
  不该有感知: 'never notice.',
  才敢放量: 'then ship at scale.',
  一条接口: 'one endpoint',
  一块控制台: 'one console',
  一张目录表: 'one catalog',
  什么时候换: 'when to switch',
};

const DYNAMIC_RULES = [
  [/^共\s*(\d+)\s*个模型（示例数据）$/, '$1 models (sample data)'],
  [
    /^第\s*(\d+)\s*\/\s*(\d+)\s*页\s*·\s*每页\s*(\d+)\s*个$/,
    'Page $1 / $2 · $3 per page',
  ],
  [/^(\d+)\s*个$/, '$1'],
  [/^(\d+)\s*家$/, '$1'],
  [/^(\d+)\s*个在用\s*·\s*(\d+)\s*个限额$/, '$1 active · $2 capped'],
];

export function normalizeText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hostEnglish(value, heading = false) {
  const key = normalizeText(value);
  if (!key) return null;
  if (heading && Object.hasOwn(HEADING_CONTEXT, key)) {
    return HEADING_CONTEXT[key];
  }
  if (Object.hasOwn(HOST_EN, key)) return HOST_EN[key];
  const quoted = key.match(/^([“"「『])([^“”"「」『』]*)([”"」』])$/);
  if (quoted && Object.hasOwn(HOST_EN, quoted[2])) {
    return quoted[1] + HOST_EN[quoted[2]] + quoted[3];
  }
  for (const [pattern, replacement] of DYNAMIC_RULES) {
    if (pattern.test(key)) return key.replace(pattern, replacement);
  }
  const numbered = key.match(/^(\d{1,2}(?:[.、)]|\s))\s*(.+)$/);
  if (numbered && Object.hasOwn(HOST_EN, numbered[2])) {
    return `${numbered[1]} ${HOST_EN[numbered[2]]}`;
  }
  const leadingSeparator = key.match(/^[·•]\s*(.+)$/);
  if (leadingSeparator && Object.hasOwn(HOST_EN, leadingSeparator[1])) {
    return ` · ${HOST_EN[leadingSeparator[1]]}`;
  }
  const trailingSeparator = key.match(/(.+?)\s*[·•]$/);
  if (trailingSeparator && Object.hasOwn(HOST_EN, trailingSeparator[1])) {
    return `${HOST_EN[trailingSeparator[1]]} · `;
  }
  const middleSeparator = key.match(/^([^·•]{1,40})\s*[·•]\s*(.+)$/);
  if (middleSeparator && Object.hasOwn(HOST_EN, middleSeparator[2])) {
    return `${middleSeparator[1]} · ${HOST_EN[middleSeparator[2]]}`;
  }
  return null;
}

function reverseDictionary(dictionary, transform = (value) => value) {
  const reversed = new Map();
  for (const [source, target] of Object.entries(dictionary)) {
    const normalized = normalizeText(transform(target));
    if (normalized && !reversed.has(normalized))
      reversed.set(normalized, source);
  }
  return reversed;
}

const HOST_SOURCES = reverseDictionary(HOST_EN);
const HOME_SOURCES = reverseDictionary(HOME_ZH);
const HOME_TRADITIONAL_SOURCES = reverseDictionary(HOME_ZH, toTraditional);

export function canonicalSource(value, kind) {
  const key = normalizeText(value);
  if (!key) return String(value ?? '');
  if (kind === 'home') {
    return HOME_SOURCES.get(key) || HOME_TRADITIONAL_SOURCES.get(key) || value;
  }
  if (kind === 'host') return HOST_SOURCES.get(key) || toSimplified(value);
  return toSimplified(value);
}

export function translateChartOption(option, language) {
  if (!option || typeof option !== 'object') return;
  const translate = (value) => {
    if (typeof value !== 'string') return value;
    if (language === 'zh-TW') return toTraditional(value);
    if (language === 'en') return hostEnglish(value) ?? value;
    return value;
  };
  for (const series of option.series || []) {
    if (series && typeof series.name === 'string')
      series.name = translate(series.name);
  }
  const legends = Array.isArray(option.legend)
    ? option.legend
    : [option.legend];
  for (const legend of legends) {
    if (legend && Array.isArray(legend.data)) {
      legend.data = legend.data.map((item) =>
        typeof item === 'string'
          ? translate(item)
          : { ...item, name: translate(item.name) },
      );
    }
  }
  for (const key of ['xAxis', 'yAxis']) {
    const axes = !option[key]
      ? []
      : Array.isArray(option[key])
        ? option[key]
        : [option[key]];
    for (const axis of axes) {
      if (axis && typeof axis.name === 'string')
        axis.name = translate(axis.name);
    }
  }
  const titles = !option.title
    ? []
    : Array.isArray(option.title)
      ? option.title
      : [option.title];
  for (const title of titles) {
    if (title && typeof title.text === 'string')
      title.text = translate(title.text);
  }
}
