/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React from 'react';
import { useTranslation } from 'react-i18next';

class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[gemrouter-route] render failed', error, info);
  }

  render() {
    if (this.state.error) return this.props.fallback;
    return this.props.children;
  }
}

export default function RouteErrorBoundary({ children }) {
  const { t } = useTranslation();
  const fallback = (
    <section className='gr-route-error' role='alert'>
      <div className='gr-route-error__card'>
        <h2>{t('页面加载失败')}</h2>
        <p>{t('页面资源加载或渲染时出现问题，请重新加载后再试。')}</p>
        <div className='gr-route-error__actions'>
          <button type='button' onClick={() => window.location.reload()}>
            {t('重新加载')}
          </button>
          <a href='/'>{t('返回首页')}</a>
        </div>
      </div>
    </section>
  );

  return <ErrorBoundary fallback={fallback}>{children}</ErrorBoundary>;
}
