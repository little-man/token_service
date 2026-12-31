/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React from 'react';
import { Button, Tag } from '@douyinfe/semi-ui';
import {
  CONTACT_NOTIFY_COLORS,
  CONTACT_NOTIFY_OPTIONS,
  CONTACT_SCENE_LABELS,
  CONTACT_STATUS_COLORS,
  CONTACT_STATUS_OPTIONS,
} from '../../../constants/contact.constants';

const optionLabel = (options, value, t) => {
  const label = options.find(([key]) => key === value)?.[1];
  return label ? t(label) : value || '—';
};

export function getContactColumns({ t, openDetail, resend, resendingId }) {
  return [
    {
      title: t('提交时间'),
      dataIndex: 'created_at',
      width: 165,
      render: (value) => (value ? new Date(value * 1000).toLocaleString() : '—'),
    },
    { title: t('公司'), dataIndex: 'company', width: 180 },
    { title: t('联系人'), dataIndex: 'contact', width: 110 },
    { title: t('邮箱'), dataIndex: 'email', width: 210 },
    {
      title: t('场景'),
      dataIndex: 'scene',
      width: 150,
      render: (value) => t(CONTACT_SCENE_LABELS[value] || value || '—'),
    },
    {
      title: t('跟进状态'),
      dataIndex: 'status',
      width: 110,
      render: (value) => (
        <Tag color={CONTACT_STATUS_COLORS[value] || 'grey'}>
          {optionLabel(CONTACT_STATUS_OPTIONS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('通知状态'),
      dataIndex: 'notify_status',
      width: 110,
      render: (value) => (
        <Tag color={CONTACT_NOTIFY_COLORS[value] || 'grey'}>
          {optionLabel(CONTACT_NOTIFY_OPTIONS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('操作'),
      dataIndex: 'id',
      fixed: 'right',
      width: 190,
      render: (id, record) => (
        <div className='flex gap-2'>
          <Button size='small' onClick={() => openDetail(id)}>
            {t('查看详情')}
          </Button>
          <Button
            size='small'
            loading={resendingId === id}
            disabled={record.notify_status === 'success'}
            onClick={() => resend(id)}
          >
            {t('重发通知')}
          </Button>
        </div>
      ),
    },
  ];
}
