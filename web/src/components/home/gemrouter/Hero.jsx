/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { API } from '../../../helpers/apiClient';
import { GEMROUTER_EVENTS, trackEvent } from '../../../helpers/tracking';
import NebulaCanvas from './NebulaCanvas';

const MODEL_POSITIONS = [
  { left: '16%', top: '22%' },
  { left: '62%', top: '12%' },
  { left: '76%', top: '40%' },
  { left: '54%', top: '72%' },
  { left: '18%', top: '67%' },
  { left: '42%', top: '39%' },
  { left: '77%', top: '78%' },
];

function readModelNames(payload) {
  if (!payload?.success || !Array.isArray(payload.data)) return [];
  const names = payload.data
    .map((model) => model?.model_name || model?.name || model?.id)
    .filter((name) => typeof name === 'string' && name.trim())
    .map((name) => name.trim());
  return [...new Set(names)].slice(0, MODEL_POSITIONS.length);
}

export default function Hero({ theme }) {
  const { t } = useTranslation();
  const [models, setModels] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    API.get('/api/pricing', {
      signal: controller.signal,
      skipErrorHandler: true,
    })
      .then((response) => {
        if (!controller.signal.aborted)
          setModels(readModelNames(response.data));
      })
      .catch(() => {
        if (!controller.signal.aborted) setModels([]);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className='gr-hero' aria-labelledby='gr-hero-title'>
      <div className='gr-nebula' aria-label={t('可用模型与智能路由示意图')}>
        <NebulaCanvas theme={theme} />
        {models.length > 0 && (
          <ul className='gr-model-labels' aria-label={t('当前可用模型')}>
            {models.map((model, index) => (
              <li
                key={model}
                style={{
                  left: MODEL_POSITIONS[index].left,
                  top: MODEL_POSITIONS[index].top,
                }}
              >
                <span aria-hidden='true' />
                {model}
              </li>
            ))}
          </ul>
        )}
        <div className='gr-nebula-fade' aria-hidden='true' />
      </div>

      <div className='gr-wrap gr-hero-grid'>
        <div className='gr-hero-copy'>
          <div className='gr-announcement'>
            <Sparkles size={14} aria-hidden='true' />
            <b>{t('最新')}</b>
            <span>{t('模型接入与平台能力持续更新')}</span>
          </div>
          <h1 id='gr-hero-title'>
            {t('一个 API 网关')}
            <span>{t('服务企业级 AI')}</span>
          </h1>
          <p>
            {t(
              '以统一接入、智能路由和可观测工具连接你的业务与前沿模型，让 AI 能力自然融入现有工作流程。',
            )}
          </p>
          <div className='gr-actions'>
            <Link
              className='gr-button gr-button-primary'
              to='/trial'
              onClick={() =>
                trackEvent(GEMROUTER_EVENTS.HERO_CTA_CLICK, {
                  target: 'hero_trial',
                })
              }
            >
              {t('申请免费体验')}
              <ArrowUpRight size={17} aria-hidden='true' />
            </Link>
            <Link
              className='gr-button gr-button-secondary'
              to='/console'
              onClick={() =>
                trackEvent(GEMROUTER_EVENTS.HERO_CTA_CLICK, {
                  target: 'hero_console',
                })
              }
            >
              {t('进入控制台')}
              <ArrowRight size={17} aria-hidden='true' />
            </Link>
          </div>
          <div className='gr-hero-proof'>
            <span>{t('OpenAI 兼容接口')}</span>
            <span>{t('统一密钥与配额')}</span>
            <span>{t('流式响应')}</span>
          </div>
        </div>
        <div className='gr-nebula-caption' aria-hidden='true'>
          {t('路由 · 均衡 · 观测')}
        </div>
      </div>
    </section>
  );
}
