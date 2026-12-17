/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useId, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Building2,
  ChartNoAxesCombined,
  Check,
  CircleDollarSign,
  Code2,
  FileKey2,
  FlaskConical,
  GitBranch,
  Globe2,
  Headphones,
  KeyRound,
  MapPinned,
  Network,
  Rocket,
  Route,
  ScrollText,
  Share2,
  ShieldCheck,
  SquareTerminal,
  UsersRound,
  WalletCards,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getSystemName } from '../../../helpers/appBasics';
import { GEMROUTER_EVENTS, trackEvent } from '../../../helpers/tracking';
import RoutingDiagram from './RoutingDiagram';

function SectionHeading({ id, eyebrow, title, description, centered = false }) {
  return (
    <div className={`gr-section-heading${centered ? ' gr-centered' : ''}`}>
      <div className='gr-eyebrow'>{eyebrow}</div>
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

export function TrustStrip() {
  const { t } = useTranslation();
  const items = [
    [Boxes, t('模型'), t('前沿模型统一接入')],
    [GitBranch, t('路由'), t('多节点选择与故障切换')],
    [SquareTerminal, t('控制台'), t('API 密钥与配额管理')],
    [Network, t('生态'), t('工程师协同交付')],
    [Headphones, t('支持'), t('清晰的对接与响应渠道')],
  ];
  return (
    <section className='gr-trust' aria-label={t('平台服务能力')}>
      <div className='gr-wrap gr-trust-grid'>
        {items.map(([Icon, title, description]) => (
          <div className='gr-trust-item' key={title}>
            <Icon size={40} strokeWidth={1.1} aria-hidden='true' />
            <div>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Capabilities() {
  const { t } = useTranslation();
  const cards = [
    {
      number: '01 / ROUTING',
      title: t('智能路由'),
      description: t('围绕任务、成本与可用性，为每次请求选择合适的调用路径。'),
      icon: Route,
      color: 'blue',
      to: '/console',
    },
    {
      number: '02 / COST',
      title: t('成本管理'),
      description: t('按 API 密钥和项目归集调用，让用量与费用更容易核对。'),
      icon: ChartNoAxesCombined,
      color: 'green',
      to: '/pricing',
    },
    {
      number: '03 / SECURITY',
      title: t('安全与风险'),
      description: t(
        '在请求入口统一落实密钥、配额和访问策略，降低治理复杂度。',
      ),
      icon: ShieldCheck,
      color: 'purple',
      to: '/console',
    },
  ];
  return (
    <section
      className='gr-section gr-capabilities'
      aria-labelledby='gr-cap-title'
    >
      <div className='gr-wrap'>
        <SectionHeading
          id='gr-cap-title'
          eyebrow={t('平台能力')}
          title={
            <>
              {t('从第一次请求开始，')}
              <span>{t('构建你的 AI 服务')}</span>
            </>
          }
          description={t(
            '把不同供应商的协议、账单与故障策略收敛到同一层，让团队专注于产品而不是重复适配。',
          )}
          centered
        />
        <div className='gr-cap-grid'>
          {cards.map(({ icon: Icon, ...card }) => (
            <article
              className={`gr-cap-card gr-cap-${card.color}`}
              key={card.number}
            >
              <div className='gr-cap-art' aria-hidden='true'>
                <i />
                <i />
                <i />
                <span />
              </div>
              <div className='gr-cap-number'>{card.number}</div>
              <Icon
                className='gr-cap-icon'
                size={26}
                strokeWidth={1.5}
                aria-hidden='true'
              />
              <h3>{card.title}</h3>
              <p>{card.description}</p>
              <Link to={card.to} aria-label={`${card.title}：${t('了解更多')}`}>
                {t('了解更多')}
                <ArrowUpRight size={16} aria-hidden='true' />
              </Link>
            </article>
          ))}
        </div>
        <div className='gr-assurance'>
          <ShieldCheck size={19} aria-hidden='true' />
          <b>{t('服务边界清晰')}</b>
          <span>{t('并发、吞吐与响应目标以双方确认的服务合同为准。')}</span>
        </div>
      </div>
    </section>
  );
}

export function RoutingSection() {
  const { t } = useTranslation();
  return (
    <section
      className='gr-section gr-routing'
      aria-labelledby='gr-route-section-title'
    >
      <div className='gr-wrap'>
        <SectionHeading
          id='gr-route-section-title'
          eyebrow={t('01 / 智能路由')}
          title={
            <>
              {t('一次请求，')}
              <span>{t('五项决策')}</span>
            </>
          }
          description={t(
            '从网关到响应，每一次路由选择都保留可追踪的决策路径，便于团队复盘与调整。',
          )}
          centered
        />
        <RoutingDiagram />
      </div>
    </section>
  );
}

const COST_SCENARIOS = [
  { id: 'support', fixed: 6480, routed: 250 },
  { id: 'batch', fixed: 4320, routed: 180 },
  { id: 'long', fixed: 9840, routed: 390 },
  { id: 'code', fixed: 7560, routed: 320 },
];

export function CostComparison() {
  const { t } = useTranslation();
  const [scenario, setScenario] = useState('support');
  const labels = {
    support: t('客户支持'),
    batch: t('批量标注'),
    long: t('长文档处理'),
    code: t('代码辅助'),
  };
  const current = COST_SCENARIOS.find((item) => item.id === scenario);
  const savings = Math.round((1 - current.routed / current.fixed) * 100);
  const money = (value) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(value);
  return (
    <section className='gr-section gr-cost' aria-labelledby='gr-cost-title'>
      <div className='gr-wrap gr-cost-grid'>
        <div className='gr-cost-summary'>
          <div className='gr-eyebrow'>{t('02 / 成本管理')}</div>
          <h2 id='gr-cost-title'>
            {t('相同工作量，')}
            <span>{t('更合理地控制成本')}</span>
          </h2>
          <div className='gr-cost-number'>{savings}%</div>
          <b>{t('示例配置下的相对节省')}</b>
          <p>
            {t(
              '对比同一工作量使用固定模型与按任务路由的营销示例，结果不构成报价或节省承诺。',
            )}
          </p>
        </div>
        <div className='gr-cost-panel'>
          <div className='gr-cost-panel-head'>
            <div>
              <h3>{t('月度成本对比')}</h3>
              <p>{t('示例配置：每月 1 亿 Token，输入占 80%，输出占 20%')}</p>
            </div>
            <span>{t('以实际计费为准')}</span>
          </div>
          <div className='gr-cost-tabs' aria-label={t('成本对比场景')}>
            {COST_SCENARIOS.map((item) => (
              <button
                key={item.id}
                type='button'
                aria-pressed={scenario === item.id}
                onClick={() => setScenario(item.id)}
              >
                {labels[item.id]}
              </button>
            ))}
          </div>
          <div className='gr-cost-result' aria-live='polite'>
            <div className='gr-cost-row'>
              <div>
                <b>{t('固定模型')}</b>
                <span>{t('全部请求使用同一旗舰模型')}</span>
                <strong>{money(current.fixed)}</strong>
              </div>
              <div className='gr-cost-bar'>
                <i style={{ width: '100%' }} />
              </div>
            </div>
            <div className='gr-cost-row gr-cost-routed'>
              <div>
                <b>{t('按任务路由')}</b>
                <span>{t('识别任务后选择更匹配的模型与节点')}</span>
                <strong>{money(current.routed)}</strong>
              </div>
              <div className='gr-cost-bar'>
                <i
                  style={{
                    width: `${Math.max(2, (current.routed / current.fixed) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
          <p className='gr-cost-disclaimer'>
            {t(
              '说明：以上金额仅用于展示对比交互，不是实时价格；模型单价、折扣与实际用量请以计费页面和账单为准。',
            )}
          </p>
        </div>
      </div>
    </section>
  );
}

export function Compliance() {
  const { t } = useTranslation();
  const cards = [
    [
      Building2,
      t('企业落地材料'),
      t('根据项目情况提供企业主体与服务流程材料，便于采购团队开展内部评估。'),
    ],
    [
      ScrollText,
      t('运营与授权材料'),
      t('围绕运营资质与模型授权整理可用文件，具体范围以实际提供的材料为准。'),
    ],
    [
      MapPinned,
      t('区域路由与数据保留'),
      t('可讨论区域路由和数据保留策略，并按数据分类明确配置与责任边界。'),
    ],
    [
      FileKey2,
      t('可协商数据处理协议'),
      t('支持法务团队沟通数据处理条款，以及安全评估所需的补充说明。'),
    ],
  ];
  return (
    <section
      className='gr-section gr-compliance'
      aria-labelledby='gr-compliance-title'
    >
      <div className='gr-wrap'>
        <SectionHeading
          id='gr-compliance-title'
          eyebrow={t('03 / 安全与合规')}
          title={
            <>
              {t('合规工作，')}
              <span>{t('从网关开始')}</span>
            </>
          }
          description={t(
            '针对跨境传输、模型授权与日志留存，协助团队梳理项目所需的证据与流程。',
          )}
        />
        <div className='gr-compliance-grid'>
          {cards.map(([Icon, title, description]) => (
            <article key={title}>
              <Icon size={25} strokeWidth={1.5} aria-hidden='true' />
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
        <p className='gr-compliance-note'>
          {t(
            '上述内容描述可协同的工作事项，不代表已获得特定认证；实际能力、资质与责任以合同及审核结果为准。',
          )}
        </p>
      </div>
    </section>
  );
}

export function BudgetEstimator() {
  const { t } = useTranslation();
  const id = useId();
  const [useCase, setUseCase] = useState('support');
  const [level, setLevel] = useState('standard');
  const cases = [
    ['support', t('客户支持')],
    ['content', t('内容生成')],
    ['coding', t('代码助手')],
    ['long', t('长文档分析')],
    ['batch', t('批量标注')],
    ['agents', t('AI 智能体')],
    ['multi', t('多模态分析')],
  ];
  const levels = [
    ['light', t('轻度'), t('试点验证')],
    ['standard', t('标准'), t('日常使用')],
    ['heavy', t('高频'), t('高业务量')],
  ];
  return (
    <section className='gr-section gr-budget' aria-labelledby='gr-budget-title'>
      <div className='gr-wrap'>
        <SectionHeading
          id='gr-budget-title'
          eyebrow={t('预算估算')}
          title={
            <>
              {t('规划你的')}
              <span>{t('AI 使用预算')}</span>
            </>
          }
          description={t(
            '先选择使用场景和月度用量档位。估算服务接入后，可在此生成与实际计费规则一致的结果。',
          )}
        />
        <div className='gr-budget-grid'>
          <form
            className='gr-budget-form'
            onSubmit={(event) => event.preventDefault()}
          >
            <fieldset>
              <legend>
                <span>01 /</span>
                {t('你正在构建什么？')}
              </legend>
              <div className='gr-budget-options'>
                {cases.map(([value, label]) => (
                  <label
                    key={value}
                    className={useCase === value ? 'gr-selected' : ''}
                  >
                    <input
                      type='radio'
                      name={`${id}-case`}
                      value={value}
                      checked={useCase === value}
                      onChange={() => setUseCase(value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>
                <span>02 /</span>
                {t('预计使用频率如何？')}
              </legend>
              <div className='gr-budget-levels'>
                {levels.map(([value, label, note]) => (
                  <label
                    key={value}
                    className={level === value ? 'gr-selected' : ''}
                  >
                    <input
                      type='radio'
                      name={`${id}-level`}
                      value={value}
                      checked={level === value}
                      onChange={() => setLevel(value)}
                    />
                    <b>{label}</b>
                    <span>{note}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className='gr-budget-note'>
              {t(
                '当前选择仅保存在页面状态中，不会提交用量，也不会调用估算接口。',
              )}
            </p>
          </form>
          <div className='gr-budget-result' role='status' aria-live='polite'>
            <div className='gr-budget-result-label'>
              <CircleDollarSign size={19} aria-hidden='true' />
              {t('建议充值金额')}
            </div>
            <div className='gr-budget-empty'>—</div>
            <strong>{t('估算服务尚未接入，当前不生成金额结果')}</strong>
            <dl>
              <div>
                <dt>{t('覆盖的 Token 量')}</dt>
                <dd>—</dd>
              </div>
              <div>
                <dt>{t('可用模型')}</dt>
                <dd>—</dd>
              </div>
              <div>
                <dt>{t('路由方式')}</dt>
                <dd>—</dd>
              </div>
              <div>
                <dt>{t('结算单价')}</dt>
                <dd>—</dd>
              </div>
            </dl>
            <button
              type='button'
              disabled
              aria-describedby={`${id}-unavailable`}
            >
              {t('生成预算估算')}
            </button>
            <p id={`${id}-unavailable`}>
              {t('请勿将页面中的营销示例金额视为预算估算结果。')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Ecosystem() {
  const { t, i18n } = useTranslation();
  const systemName = getSystemName(i18n.language);
  const items = useMemo(
    () => [
      {
        title: t('内容生成'),
        description: t('通过统一 API 将文本与多模态能力嵌入内容工作流。'),
        icon: Code2,
        to: '/console/playground',
      },
      {
        title: t('内容分发'),
        description: t('围绕业务用量、项目与团队配额组织持续交付。'),
        icon: Share2,
        to: '/pricing',
      },
      {
        title: 'GEO',
        description: t('规划中的生态能力，当前仅展示方向，不开放跳转。'),
        icon: Globe2,
        planned: true,
      },
    ],
    [t],
  );
  return (
    <section className='gr-section gr-ecosystem' aria-labelledby='gr-eco-title'>
      <div className='gr-wrap'>
        <div className='gr-eco-head'>
          <SectionHeading
            id='gr-eco-title'
            eyebrow={t('生态时间轴')}
            title={
              <>
                {t('在同一个 AI 网关上')}
                <span>{t('持续构建')}</span>
              </>
            }
            description={t(
              '从首个应用到更完整的业务生态，保持统一的接口与治理基础。',
            )}
          />
          <Link className='gr-text-link' to='/contact'>
            {t('探索生态合作')}
            <ArrowRight size={16} aria-hidden='true' />
          </Link>
        </div>
        <div className='gr-eco-timeline'>
          {items.map(({ icon: Icon, ...item }, index) => {
            const content = (
              <>
                <div className='gr-eco-node'>
                  {String(index + 1).padStart(2, '0')}
                </div>
                <Icon size={25} strokeWidth={1.5} aria-hidden='true' />
                <div className='gr-eco-card-title'>
                  <h3>{item.title}</h3>
                  {item.planned && <span>{t('规划中')}</span>}
                </div>
                <p>{item.description}</p>
                {!item.planned && (
                  <span className='gr-eco-more'>
                    {t('查看入口')}
                    <ArrowUpRight size={15} aria-hidden='true' />
                  </span>
                )}
              </>
            );
            return item.planned ? (
              <article
                className='gr-eco-card gr-planned'
                aria-label={`${item.title}，${t('规划中')}`}
                key={item.title}
              >
                {content}
              </article>
            ) : (
              <Link className='gr-eco-card' to={item.to} key={item.title}>
                {content}
              </Link>
            );
          })}
        </div>
        <div className='gr-eco-convergence'>
          <svg
            viewBox='0 0 900 100'
            preserveAspectRatio='none'
            aria-hidden='true'
          >
            <path d='M150 0 C150 65 390 42 450 82' />
            <path d='M450 0 V82' />
            <path d='M750 0 C750 65 510 42 450 82' />
          </svg>
          <div>
            <Network size={20} aria-hidden='true' />
            {t('{{systemName}} AI Gateway', { systemName })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Plans() {
  const { t } = useTranslation();
  const plans = [
    {
      id: 'self-service',
      icon: WalletCards,
      name: t('按量充值'),
      subtitle: t('适合验证与灵活扩展'),
      price: t('以实时报价为准'),
      features: [
        t('按实际用量计费'),
        t('统一模型接入'),
        t('控制台用量查询'),
        t('按需配置调用密钥'),
      ],
      cta: t('查看定价'),
      to: '/pricing',
    },
    {
      id: 'team',
      icon: UsersRound,
      name: t('团队 / 企业'),
      subtitle: t('适合多项目与组织协作'),
      price: t('联系商务'),
      features: [
        t('团队配额与费用归集'),
        t('路由策略沟通'),
        t('采购与合同对接'),
        t('服务边界按需确认'),
      ],
      cta: t('联系商务'),
      to: '/contact',
      featured: true,
    },
    {
      id: 'fde',
      icon: Headphones,
      name: 'FDE services',
      subtitle: t('面向复杂场景的工程协同'),
      price: t('联系商务'),
      features: [
        t('需求梳理与方案设计'),
        t('接入联调支持'),
        t('评估指标共同定义'),
        t('交付范围按项目确认'),
      ],
      cta: t('了解服务流程'),
      to: '/contact',
    },
  ];
  return (
    <section className='gr-section gr-plans' aria-labelledby='gr-plans-title'>
      <div className='gr-wrap'>
        <SectionHeading
          id='gr-plans-title'
          eyebrow={t('服务方案')}
          title={
            <>
              {t('选择适合你的')}
              <span>{t('合作方式')}</span>
            </>
          }
          description={t(
            '从按量使用到团队采购与工程协同，费用、权益和交付范围以实时报价及双方确认为准。',
          )}
          centered
        />
        <div className='gr-plan-grid'>
          {plans.map(({ icon: Icon, ...plan }) => (
            <article
              className={`gr-plan-card${plan.featured ? ' gr-plan-featured' : ''}`}
              key={plan.name}
            >
              {plan.featured && (
                <span className='gr-plan-badge'>{t('适合团队协作')}</span>
              )}
              <Icon size={28} strokeWidth={1.4} aria-hidden='true' />
              <h3>{plan.name}</h3>
              <p>{plan.subtitle}</p>
              <div className='gr-plan-price'>{plan.price}</div>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check size={15} aria-hidden='true' />
                    {feature}
                  </li>
                ))}
              </ul>
              <Link
                className={`gr-button ${plan.featured ? 'gr-button-primary' : 'gr-button-secondary'}`}
                to={plan.to}
                onClick={() =>
                  trackEvent(GEMROUTER_EVENTS.PRICING_PLAN_CLICK, {
                    plan: plan.id,
                    plan_name: plan.name,
                  })
                }
              >
                {plan.cta}
                <ArrowRight size={16} aria-hidden='true' />
              </Link>
            </article>
          ))}
        </div>
        <p className='gr-plans-note'>
          {t(
            '页面不预设充值赠送或固定套餐价格；最终币种、税费与服务内容以报价和合同为准。',
          )}
        </p>
      </div>
    </section>
  );
}

export function Steps() {
  const { t } = useTranslation();
  const steps = [
    {
      icon: KeyRound,
      title: t('创建密钥'),
      description: t('注册账号，在控制台创建 API 密钥并确认调用范围。'),
      link: t('创建密钥'),
      to: '/console/token',
    },
    {
      icon: FlaskConical,
      title: t('发起测试'),
      description: t('使用统一接口完成首次调用，验证模型与业务参数。'),
      link: t('在线体验'),
      to: '/trial',
    },
    {
      icon: Rocket,
      title: t('上线运行'),
      description: t('配置配额和路由策略，结合用量记录持续观察与调整。'),
      link: t('打开控制台'),
      to: '/console',
    },
  ];
  return (
    <section className='gr-section gr-steps' aria-labelledby='gr-steps-title'>
      <div className='gr-wrap'>
        <SectionHeading
          id='gr-steps-title'
          eyebrow={t('三步上线')}
          title={
            <>
              {t('从接入到运行，')}
              <span>{t('路径清晰')}</span>
            </>
          }
          description={t(
            '保留熟悉的开发方式，用三个步骤验证并接入生产工作流。',
          )}
          centered
        />
        <ol className='gr-steps-list'>
          {steps.map(({ icon: Icon, ...step }, index) => (
            <li key={step.title}>
              <div className='gr-step-marker'>
                {String(index + 1).padStart(2, '0')}
              </div>
              <Icon size={24} strokeWidth={1.5} aria-hidden='true' />
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <Link className='gr-text-link' to={step.to}>
                {step.link}
                <ArrowRight size={15} aria-hidden='true' />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function CallToAction() {
  const { t } = useTranslation();
  return (
    <section
      className='gr-section gr-cta-section'
      aria-labelledby='gr-cta-title'
    >
      <div className='gr-wrap'>
        <div className='gr-cta'>
          <div className='gr-cta-art' aria-hidden='true'>
            <svg viewBox='0 0 600 340'>
              <ellipse
                cx='350'
                cy='170'
                rx='250'
                ry='82'
                transform='rotate(-18 350 170)'
              />
              <ellipse
                cx='350'
                cy='170'
                rx='190'
                ry='130'
                transform='rotate(24 350 170)'
              />
              <circle cx='350' cy='170' r='95' />
              <path d='M70 260 L205 90 L350 170 L510 70 M205 90 L250 290 L510 70' />
              <circle className='gr-cta-dot' cx='205' cy='90' r='5' />
              <circle className='gr-cta-dot' cx='510' cy='70' r='5' />
              <circle className='gr-cta-dot' cx='250' cy='290' r='5' />
            </svg>
          </div>
          <div className='gr-cta-copy'>
            <div className='gr-eyebrow'>{t('准备开始')}</div>
            <h2 id='gr-cta-title'>
              {t('一个伙伴连接 API 服务')}
              <span>{t('与企业级 AI')}</span>
            </h2>
            <p>{t('从一次真实调用开始，验证统一接入、路由与控制台工作流。')}</p>
            <div className='gr-actions'>
              <Link
                className='gr-button gr-button-primary'
                to='/trial'
                onClick={() =>
                  trackEvent(GEMROUTER_EVENTS.HERO_CTA_CLICK, {
                    target: 'footer_trial',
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
                    target: 'footer_console',
                  })
                }
              >
                {t('打开控制台')}
                <ArrowRight size={17} aria-hidden='true' />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
