/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { getSystemName } from '../../../helpers/appBasics';

const PROVIDERS = [
  { name: 'DeepSeek', y: 54, color: 'cyan' },
  { name: 'GLM', y: 174, color: 'blue' },
  { name: 'MiniMax', y: 294, color: 'pink' },
];

export default function RoutingDiagram() {
  const { t, i18n } = useTranslation();
  const systemName = getSystemName(i18n.language);
  const id = useId().replaceAll(':', '');
  const lineGradient = `${id}-line`;
  const gatewayGradient = `${id}-gateway`;
  const titleId = `${id}-route-title`;
  const descriptionId = `${id}-route-description`;

  return (
    <div className='gr-route-diagram'>
      <svg
        className='gr-route-svg'
        viewBox='0 0 1200 420'
        role='img'
        aria-labelledby={`${titleId} ${descriptionId}`}
      >
        <title id={titleId}>{t('智能路由决策流程图')}</title>
        <desc id={descriptionId}>
          {t(
            '应用请求进入网关，依次完成任务识别、模型匹配、节点选择和故障切换，再以流式响应返回，并可分发到不同模型供应商。',
          )}
        </desc>
        <defs>
          <linearGradient id={lineGradient} x1='0' x2='1'>
            <stop offset='0' className='gr-route-stop-dim' />
            <stop offset='.5' className='gr-route-stop-bright' />
            <stop offset='1' className='gr-route-stop-dim' />
          </linearGradient>
          <linearGradient id={gatewayGradient} x1='0' y1='0' x2='1' y2='1'>
            <stop offset='0' className='gr-gateway-stop-a' />
            <stop offset='1' className='gr-gateway-stop-b' />
          </linearGradient>
          <marker
            id={`${id}-arrow`}
            viewBox='0 0 10 10'
            refX='8'
            refY='5'
            markerWidth='6'
            markerHeight='6'
            orient='auto-start-reverse'
          >
            <path d='M 0 0 L 10 5 L 0 10 z' className='gr-route-arrow' />
          </marker>
        </defs>

        <g
          className='gr-route-paths'
          fill='none'
          stroke={`url(#${lineGradient})`}
        >
          <path
            id={`${id}-request`}
            d='M220 210 H310'
            markerEnd={`url(#${id}-arrow)`}
          />
          <path
            id={`${id}-response`}
            d='M670 210 H760'
            markerEnd={`url(#${id}-arrow)`}
          />
          <path id={`${id}-fan-a`} d='M930 210 C990 210 970 94 1030 94' />
          <path id={`${id}-fan-b`} d='M930 210 H1030' />
          <path id={`${id}-fan-c`} d='M930 210 C990 210 970 334 1030 334' />
          <path
            className='gr-route-return'
            d='M1100 374 C890 410 500 404 126 280'
          />
        </g>

        <g className='gr-route-packets' aria-hidden='true'>
          {['request', 'response', 'fan-a', 'fan-b', 'fan-c'].map(
            (path, index) => (
              <circle key={path} r='3'>
                <animateMotion
                  dur={`${2.8 + index * 0.45}s`}
                  repeatCount='indefinite'
                  path={
                    path === 'request'
                      ? 'M220 210 H310'
                      : path === 'response'
                        ? 'M670 210 H760'
                        : path === 'fan-a'
                          ? 'M930 210 C990 210 970 94 1030 94'
                          : path === 'fan-b'
                            ? 'M930 210 H1030'
                            : 'M930 210 C990 210 970 334 1030 334'
                  }
                />
              </circle>
            ),
          )}
        </g>

        <g
          className='gr-route-node'
          role='group'
          aria-label={t('应用请求：客户端或 SDK 发起调用')}
        >
          <rect x='30' y='160' width='190' height='100' rx='12' />
          <text className='gr-route-kicker' x='52' y='190'>
            {t('请求')}
          </text>
          <text className='gr-route-name' x='52' y='220'>
            {t('应用请求')}
          </text>
          <text className='gr-route-meta' x='52' y='243'>
            {t('客户端 / SDK')}
          </text>
        </g>

        <g
          className='gr-route-node gr-route-gateway'
          role='group'
          aria-label={t(
            '{{systemName}} 网关：任务识别、模型匹配、节点选择、故障切换与流式响应',
            { systemName },
          )}
        >
          <rect
            x='310'
            y='90'
            width='360'
            height='240'
            rx='16'
            fill={`url(#${gatewayGradient})`}
          />
          <text className='gr-route-kicker' x='338' y='124'>
            {t('智能路由')}
          </text>
          <text className='gr-route-gateway-name' x='338' y='162'>
            {t('{{systemName}} gateway', { systemName })}
          </text>
          <text className='gr-route-meta' x='338' y='188'>
            {t('统一策略 · 全程可追踪')}
          </text>
          {[
            t('识别任务'),
            t('匹配模型'),
            t('选择节点'),
            t('故障切换'),
            t('返回响应'),
          ].map((label, index) => (
            <g key={label}>
              <rect
                className='gr-route-decision-bg'
                x={338 + (index % 3) * 101}
                y={210 + Math.floor(index / 3) * 42}
                width='92'
                height='28'
                rx='14'
              />
              <text
                className='gr-route-decision'
                x={384 + (index % 3) * 101}
                y={229 + Math.floor(index / 3) * 42}
                textAnchor='middle'
              >
                {String(index + 1).padStart(2, '0')} · {label}
              </text>
            </g>
          ))}
        </g>

        <g
          className='gr-route-node'
          role='group'
          aria-label={t('输出：逐 Token 返回的 SSE 流')}
        >
          <rect x='760' y='160' width='170' height='100' rx='12' />
          <text className='gr-route-kicker' x='782' y='190'>
            {t('输出')}
          </text>
          <text className='gr-route-name' x='782' y='220'>
            {t('SSE 响应流')}
          </text>
          <text className='gr-route-meta' x='782' y='243'>
            {t('逐 Token 返回')}
          </text>
        </g>

        {PROVIDERS.map((provider) => (
          <g
            key={provider.name}
            className={`gr-route-node gr-route-provider gr-route-${provider.color}`}
            role='group'
            aria-label={`${provider.name} ${t('下游模型节点')}`}
          >
            <rect x='1030' y={provider.y} width='150' height='80' rx='11' />
            <circle cx='1053' cy={provider.y + 29} r='6' />
            <text className='gr-route-name' x='1070' y={provider.y + 35}>
              {provider.name}
            </text>
            <text className='gr-route-meta' x='1050' y={provider.y + 60}>
              {t('按策略选择')}
            </text>
          </g>
        ))}
      </svg>

      <ol className='gr-route-mobile'>
        {[
          [t('应用请求'), t('客户端或 SDK 发起统一调用')],
          [t('智能网关'), t('识别任务、匹配模型、选择节点并执行故障切换')],
          [t('流式输出'), t('通过 SSE 逐 Token 返回响应')],
          [t('模型节点'), 'DeepSeek / GLM / MiniMax'],
        ].map(([title, description], index) => (
          <li key={title}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <div>
              <b>{title}</b>
              <p>{description}</p>
            </div>
          </li>
        ))}
      </ol>

      <p className='gr-route-disclaimer'>
        {t('流程与节点为示意，实际可用模型与节点以接口为准')}
      </p>

      <div className='gr-route-legend'>
        <span>
          <i className='gr-legend-request' />
          {t('流式请求')}
        </span>
        <span>
          <i className='gr-legend-response' />
          {t('响应流')}
        </span>
        <span>
          <i className='gr-legend-async' />
          {t('异步任务')}
        </span>
      </div>
    </div>
  );
}
