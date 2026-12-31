/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React from 'react';
import { Button } from '@douyinfe/semi-ui';

export default function ContactActions({
  onSearch,
  onReset,
  onRefresh,
  loading,
  t,
}) {
  return (
    <div className='flex gap-2'>
      <Button theme='solid' loading={loading} onClick={onSearch}>
        {t('搜索')}
      </Button>
      <Button onClick={onReset}>{t('重置')}</Button>
      <Button onClick={onRefresh}>{t('刷新')}</Button>
    </div>
  );
}
