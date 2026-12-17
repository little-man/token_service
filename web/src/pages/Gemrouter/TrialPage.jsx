/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@douyinfe/semi-ui';
import {
  ArrowRight,
  AudioLines,
  FlaskConical,
  Image,
  MessageSquareText,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { UserContext } from '../../context/User';
import Playground from '../Playground';
import { PageHero, PageShell } from './PageChrome';

export const buildTrialPath = (search, nextScene) => {
  const current = new URLSearchParams(search);
  const retained = new URLSearchParams();
  const model = current.get('model');
  const scene = nextScene || current.get('scene');

  if (model) retained.set('model', model);
  if (scene) retained.set('scene', scene);

  const query = retained.toString();
  return `/trial${query ? `?${query}` : ''}`;
};

export const buildAuthPath = (path, search, scene) =>
  `${path}?redirect=${encodeURIComponent(buildTrialPath(search, scene))}`;

export function TrialPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [userState] = useContext(UserContext);
  const isLoggedIn = Boolean(userState?.user);
  const loginPath = useMemo(
    () => buildAuthPath('/login', location.search),
    [location.search],
  );
  const registerPath = useMemo(
    () => buildAuthPath('/register', location.search),
    [location.search],
  );

  if (isLoggedIn) {
    return <Playground />;
  }

  const scenes = [
    {
      id: 'text',
      Icon: MessageSquareText,
      title: t('文本'),
      subtitle: t('对话、推理与知识处理'),
      description: t('选择账号可用文本模型，验证提示词、参数与真实响应。'),
    },
    {
      id: 'image',
      Icon: Image,
      title: t('图片'),
      subtitle: t('图像生成与视觉理解'),
      description: t(
        '根据可用模型探索图像输入或生成能力，并查看真实返回结果。',
      ),
    },
    {
      id: 'video',
      Icon: Video,
      title: t('视频'),
      subtitle: t('视频任务与素材输入'),
      description: t(
        '在账号和模型支持时配置视频任务，使用现有任务状态与结果展示。',
      ),
    },
    {
      id: 'audio',
      Icon: AudioLines,
      title: t('音频'),
      subtitle: t('音频理解与语音场景'),
      description: t(
        '梳理音频相关模型的接入场景，实际能力以账号可用模型为准。',
      ),
    },
  ];

  return (
    <PageShell className='gr-trial-page'>
      <PageHero
        icon={FlaskConical}
        eyebrow={t('模型体验 · 真实操练场')}
        title={t('先理解场景，')}
        accent={t('再开始一次真实调用')}
        description={t(
          '登录后直接进入现有操练场，使用账号可用模型、参数、素材与调试能力。公开介绍不生成模拟回复，也不会伪造发送成功状态。',
        )}
        actions={
          <>
            <Button
              className='gr-button gr-button--primary'
              theme='solid'
              type='primary'
              icon={<ArrowRight size={17} aria-hidden='true' />}
              onClick={() => navigate(loginPath)}
            >
              {t('登录并进入操练场')}
            </Button>
            <Button
              className='gr-button gr-button--secondary'
              theme='borderless'
              onClick={() => navigate(registerPath)}
            >
              {t('注册账号')}
            </Button>
          </>
        }
      />

      <section
        className='gr-container gr-trial-scenes'
        aria-label={t('体验场景')}
      >
        <div className='gr-section-heading'>
          <span className='gr-section-kicker'>{t('四类模型场景')}</span>
          <h2>{t('带着具体问题进入操练场')}</h2>
          <p>
            {t('场景介绍用于明确体验方向，不代表所有账号均已开通对应模型。')}
          </p>
        </div>
        <div className='gr-scene-grid'>
          {scenes.map(({ Icon, ...scene }) => (
            <article key={scene.id} className='gr-scene-card'>
              <div className='gr-scene-card__icon'>
                <Icon size={24} aria-hidden='true' />
              </div>
              <span>{scene.subtitle}</span>
              <h3>{scene.title}</h3>
              <p>{scene.description}</p>
              <button
                type='button'
                className='gr-scene-card__link'
                onClick={() =>
                  navigate(buildAuthPath('/login', location.search, scene.id))
                }
              >
                {t('登录后体验{{scene}}', { scene: scene.title })}
                <ArrowRight size={15} aria-hidden='true' />
              </button>
            </article>
          ))}
        </div>
      </section>

      <aside className='gr-container gr-trial-note'>
        <ShieldCheck size={21} aria-hidden='true' />
        <div>
          <strong>{t('真实结果，从登录后开始')}</strong>
          <p>
            {t(
              '登录链接仅保留站内 /trial 路径以及 model、scene 参数。返回后沿用当前地址查询参数，实际模型与生成结果取决于账号权限和上游服务。',
            )}
          </p>
        </div>
      </aside>
    </PageShell>
  );
}

export default TrialPage;
