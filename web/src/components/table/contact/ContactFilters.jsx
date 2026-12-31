/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useState } from 'react';
import { DatePicker, Input, Select } from '@douyinfe/semi-ui';
import {
  CONTACT_NOTIFY_OPTIONS,
  CONTACT_STATUS_OPTIONS,
} from '../../../constants/contact.constants';
import ContactActions from './ContactActions';

export default function ContactFilters({
  filters,
  search,
  reset,
  refresh,
  loading,
  t,
}) {
  const [draft, setDraft] = useState(filters);
  const update = (field, value) =>
    setDraft((current) => ({ ...current, [field]: value }));
  const dateRange =
    draft.start_time && draft.end_time
      ? [new Date(draft.start_time * 1000), new Date(draft.end_time * 1000)]
      : [];

  return (
    <div className='flex flex-wrap items-center gap-2 mb-4'>
      <Input
        value={draft.keyword}
        onChange={(value) => update('keyword', value)}
        placeholder={t('搜索公司、联系人、邮箱或需求')}
        style={{ width: 240 }}
        showClear
        onEnterPress={() => search(draft)}
      />
      <Select
        value={draft.status}
        onChange={(value) => update('status', value || '')}
        placeholder={t('跟进状态')}
        style={{ width: 130 }}
      >
        <Select.Option value=''>{t('全部跟进状态')}</Select.Option>
        {CONTACT_STATUS_OPTIONS.map(([value, label]) => (
          <Select.Option key={value} value={value}>
            {t(label)}
          </Select.Option>
        ))}
      </Select>
      <Select
        value={draft.notify_status}
        onChange={(value) => update('notify_status', value || '')}
        placeholder={t('通知状态')}
        style={{ width: 130 }}
      >
        <Select.Option value=''>{t('全部通知状态')}</Select.Option>
        {CONTACT_NOTIFY_OPTIONS.map(([value, label]) => (
          <Select.Option key={value} value={value}>
            {t(label)}
          </Select.Option>
        ))}
      </Select>
      <DatePicker
        type='dateTimeRange'
        value={dateRange}
        onChange={(dates) => {
          const range = Array.isArray(dates) ? dates : [];
          setDraft((current) => ({
            ...current,
            start_time: range[0] ? Math.floor(new Date(range[0]).getTime() / 1000) : 0,
            end_time: range[1] ? Math.floor(new Date(range[1]).getTime() / 1000) : 0,
          }));
        }}
        placeholder={[t('开始时间'), t('结束时间')]}
        style={{ width: 300 }}
      />
      <ContactActions
        onSearch={() => search(draft)}
        onReset={() => {
          const empty = {
            keyword: '',
            status: '',
            notify_status: '',
            start_time: 0,
            end_time: 0,
          };
          setDraft(empty);
          reset();
        }}
        onRefresh={refresh}
        loading={loading}
        t={t}
      />
    </div>
  );
}
