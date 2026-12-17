/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  Braces,
  Check,
  Code2,
  Copy,
  Eye,
  PanelsTopLeft,
  Type,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getModelMarketPath } from '../../../helpers/publicSite';
import { GEMROUTER_EVENTS, trackEvent } from '../../../helpers/tracking';
import { copy } from '../../../helpers/utils';
import { createCodeExamples, getApiBaseURL } from '../landing/code-examples';

const LANGUAGES = [
  { id: 'curl', label: 'cURL' },
  { id: 'python', label: 'Python' },
  { id: 'node', label: 'Node.js' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'go', label: 'Go' },
  { id: 'java', label: 'Java' },
  { id: 'php', label: 'PHP' },
];

function handleRovingKey(event, index, items, select, refs) {
  let next;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
    next = (index + 1) % items.length;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
    next = (index + items.length - 1) % items.length;
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = items.length - 1;
  if (next === undefined) return;
  event.preventDefault();
  select(items[next].id);
  refs.current[next]?.focus();
}

export default function QuickStart({ serverAddress }) {
  const { t } = useTranslation();
  const id = useId();
  const [category, setCategory] = useState('sdk');
  const [language, setLanguage] = useState('python');
  const [copyState, setCopyState] = useState({ target: '', result: '' });
  const categoryRefs = useRef([]);
  const languageRefs = useRef([]);
  const copyTimer = useRef(null);
  const baseURL = useMemo(
    () => getApiBaseURL(serverAddress, window.location.origin),
    [serverAddress],
  );
  const examples = useMemo(() => createCodeExamples(baseURL), [baseURL]);
  const categories = useMemo(
    () => [
      {
        id: 'api',
        label: 'API',
        icon: Braces,
        note: t('使用标准 HTTP 接口发起请求'),
      },
      {
        id: 'sdk',
        label: 'OpenAI SDK',
        icon: PanelsTopLeft,
        note: t('保留现有 SDK，只替换接口地址与密钥'),
      },
      {
        id: 'text',
        label: t('文本'),
        icon: Type,
        note: t('构建对话与文本生成应用'),
      },
      {
        id: 'vision',
        label: t('视觉'),
        icon: Eye,
        note: t('为应用接入多模态理解能力'),
      },
      {
        id: 'voice',
        label: t('语音'),
        icon: AudioLines,
        note: t('按模型能力接入语音工作流'),
      },
      {
        id: 'code',
        label: t('代码'),
        icon: Code2,
        note: t('构建代码生成与辅助工具'),
      },
    ],
    [t],
  );

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const resetCopyLater = () => {
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(
      () => setCopyState({ target: '', result: '' }),
      1600,
    );
  };

  const copyText = async (target, value) => {
    clearTimeout(copyTimer.current);
    const succeeded = await copy(value);
    setCopyState({ target, result: succeeded ? 'copied' : 'error' });
    trackEvent(GEMROUTER_EVENTS.COPY_CLICK, {
      target,
      result: succeeded ? 'success' : 'error',
    });
    resetCopyLater();
  };

  const selectCategory = (value) => {
    setCategory(value);
    setLanguage(value === 'api' ? 'curl' : value === 'sdk' ? 'python' : 'node');
    setCopyState({ target: '', result: '' });
  };
  const selectLanguage = (value) => {
    setLanguage(value);
    setCopyState({ target: '', result: '' });
  };
  const currentCategory = categories.find((item) => item.id === category);
  const statusMessage =
    copyState.result === 'copied'
      ? t('复制成功')
      : copyState.result === 'error'
        ? t('复制失败，请手动选择后复制')
        : '';

  return (
    <section className='gr-section gr-quick' aria-labelledby={`${id}-title`}>
      <div className='gr-wrap'>
        <div className='gr-section-heading'>
          <div className='gr-eyebrow'>{t('快速开始')}</div>
          <h2 id={`${id}-title`}>
            {t('一个网关，')}
            <span>{t('连接所有模型')}</span>
          </h2>
          <p>
            {t(
              '使用统一的接口地址、API 密钥和账单接入模型。切换模型字段，即可保留现有 SDK 与调用约定。',
            )}
          </p>
        </div>

        <div className='gr-category-bar'>
          <div
            className='gr-category-tabs'
            role='tablist'
            aria-label={t('接入场景')}
          >
            {categories.map((item, index) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    categoryRefs.current[index] = node;
                  }}
                  type='button'
                  role='tab'
                  id={`${id}-category-${item.id}`}
                  aria-selected={category === item.id}
                  aria-controls={`${id}-quick-panel`}
                  tabIndex={category === item.id ? 0 : -1}
                  onClick={() => selectCategory(item.id)}
                  onKeyDown={(event) =>
                    handleRovingKey(
                      event,
                      index,
                      categories,
                      selectCategory,
                      categoryRefs,
                    )
                  }
                >
                  <Icon size={17} aria-hidden='true' />
                  {item.label}
                </button>
              );
            })}
          </div>
          <Link
            className='gr-text-link gr-category-link'
            to={getModelMarketPath()}
          >
            {t('查看完整模型目录')}
            <ArrowRight size={15} aria-hidden='true' />
          </Link>
        </div>

        <div
          className='gr-quick-grid'
          id={`${id}-quick-panel`}
          role='tabpanel'
          aria-labelledby={`${id}-category-${category}`}
        >
          <div className='gr-step-card'>
            <div className='gr-step-number'>{t('步骤 01')}</div>
            <h3>{t('创建你的 API 密钥')}</h3>
            <p>{currentCategory?.note}</p>
            <div className='gr-field'>
              <span>{t('API 密钥占位符')}</span>
              <div className='gr-copy-field'>
                <code>YOUR_API_KEY</code>
                <button
                  type='button'
                  onClick={() => copyText('key', 'YOUR_API_KEY')}
                  aria-label={t('复制 API 密钥占位符')}
                >
                  {copyState.target === 'key' &&
                  copyState.result === 'copied' ? (
                    <Check size={15} aria-hidden='true' />
                  ) : (
                    <Copy size={15} aria-hidden='true' />
                  )}
                </button>
              </div>
            </div>
            <div className='gr-field'>
              <span>{t('接口地址')}</span>
              <div className='gr-copy-field'>
                <code>{baseURL}</code>
                <button
                  type='button'
                  onClick={() => copyText('base', baseURL)}
                  aria-label={t('复制接口地址')}
                >
                  {copyState.target === 'base' &&
                  copyState.result === 'copied' ? (
                    <Check size={15} aria-hidden='true' />
                  ) : (
                    <Copy size={15} aria-hidden='true' />
                  )}
                </button>
              </div>
            </div>
            <Link className='gr-text-link' to='/console/token'>
              {t('前往控制台创建与轮换密钥')}
              <ArrowRight size={15} aria-hidden='true' />
            </Link>
          </div>

          <div className='gr-code-step'>
            <div className='gr-step-number'>{t('步骤 02')}</div>
            <h3>{t('发送第一个请求')}</h3>
            <div className='gr-code-panel'>
              <div className='gr-code-toolbar'>
                <div
                  className='gr-language-tabs'
                  role='tablist'
                  aria-label={t('代码语言')}
                >
                  {LANGUAGES.map((item, index) => (
                    <button
                      key={item.id}
                      ref={(node) => {
                        languageRefs.current[index] = node;
                      }}
                      type='button'
                      role='tab'
                      id={`${id}-language-${item.id}`}
                      aria-selected={language === item.id}
                      aria-controls={`${id}-code-panel`}
                      tabIndex={language === item.id ? 0 : -1}
                      onClick={() => selectLanguage(item.id)}
                      onKeyDown={(event) =>
                        handleRovingKey(
                          event,
                          index,
                          LANGUAGES,
                          selectLanguage,
                          languageRefs,
                        )
                      }
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <button
                  className='gr-code-copy'
                  type='button'
                  onClick={() => copyText('code', examples[language])}
                >
                  {copyState.target === 'code' &&
                  copyState.result === 'copied' ? (
                    <Check size={15} aria-hidden='true' />
                  ) : (
                    <Copy size={15} aria-hidden='true' />
                  )}
                  {copyState.target === 'code' && copyState.result === 'copied'
                    ? t('已复制')
                    : t('复制代码')}
                </button>
              </div>
              <div
                className='gr-code-content'
                role='tabpanel'
                id={`${id}-code-panel`}
                aria-labelledby={`${id}-language-${language}`}
                tabIndex={0}
              >
                <pre>
                  <code>{examples[language]}</code>
                </pre>
              </div>
            </div>
            <p className='gr-code-note'>
              {t(
                '请将 YOUR_API_KEY 替换为自己的密钥，并将 YOUR_MODEL_ID 替换为支持聊天接口的真实模型 ID。',
              )}
            </p>
          </div>
        </div>
        <div className='gr-sr-only' role='status' aria-live='polite'>
          {statusMessage}
        </div>
      </div>
    </section>
  );
}
