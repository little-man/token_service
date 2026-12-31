/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useEffect, useState } from 'react';
import {
  Banner,
  Button,
  Select,
  SideSheet,
  Spin,
  TextArea,
  Typography,
} from '@douyinfe/semi-ui';
import {
  CONTACT_NOTIFY_OPTIONS,
  CONTACT_REGION_LABELS,
  CONTACT_SCENE_LABELS,
  CONTACT_STATUS_OPTIONS,
} from '../../../../constants/contact.constants';

function DetailItem({ label, value }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <Typography.Text type='tertiary'>{label}</Typography.Text>
      <div style={{ marginTop: 4, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {value || '—'}
      </div>
    </div>
  );
}

export default function ContactDetailModal({
  detail,
  visible,
  onClose,
  loading,
  saving,
  resendingId,
  saveDetail,
  resend,
  t,
}) {
  const [status, setStatus] = useState('new');
  const [adminNote, setAdminNote] = useState('');

  useEffect(() => {
    setStatus(detail?.status || 'new');
    setAdminNote(detail?.admin_note || '');
  }, [detail]);

  const notifyLabel = CONTACT_NOTIFY_OPTIONS.find(
    ([value]) => value === detail?.notify_status,
  )?.[1];

  return (
    <SideSheet
      title={detail ? `${t('商务线索')} #${detail.id}` : t('商务线索')}
      visible={visible}
      onCancel={onClose}
      width={560}
      placement='right'
    >
      <Spin spinning={loading}>
        {detail && (
          <>
            <DetailItem label={t('公司')} value={detail.company} />
            <DetailItem label={t('联系人')} value={detail.contact} />
            <DetailItem label={t('邮箱')} value={detail.email} />
            <DetailItem
              label={t('地区')}
              value={t(CONTACT_REGION_LABELS[detail.region] || detail.region)}
            />
            <DetailItem label={t('预算')} value={detail.budget} />
            <DetailItem
              label={t('场景')}
              value={t(CONTACT_SCENE_LABELS[detail.scene] || detail.scene)}
            />
            <DetailItem label={t('需求')} value={detail.requirements} />
            <DetailItem
              label={t('提交时间')}
              value={new Date(detail.created_at * 1000).toLocaleString()}
            />
            <DetailItem label={t('客户端 IP')} value={detail.client_ip} />
            <DetailItem label={t('User Agent')} value={detail.user_agent} />
            <DetailItem
              label={t('通知状态')}
              value={`${notifyLabel ? t(notifyLabel) : detail.notify_status} · ${t('尝试次数')}: ${detail.notify_attempts}`}
            />
            {detail.notify_error && (
              <Banner
                type='danger'
                description={detail.notify_error}
                style={{ marginBottom: 16 }}
              />
            )}
            <div style={{ marginBottom: 16 }}>
              <Typography.Text>{t('跟进状态')}</Typography.Text>
              <Select
                value={status}
                onChange={setStatus}
                style={{ width: '100%', marginTop: 6 }}
              >
                {CONTACT_STATUS_OPTIONS.map(([value, label]) => (
                  <Select.Option key={value} value={value}>
                    {t(label)}
                  </Select.Option>
                ))}
              </Select>
            </div>
            <div style={{ marginBottom: 20 }}>
              <Typography.Text>{t('管理员备注')}</Typography.Text>
              <TextArea
                value={adminNote}
                onChange={setAdminNote}
                rows={5}
                maxCount={5000}
                placeholder={t('记录沟通结果、负责人和下一步安排')}
                style={{ marginTop: 6 }}
              />
            </div>
            <div className='flex gap-2'>
              <Button
                theme='solid'
                loading={saving}
                onClick={() => saveDetail(status, adminNote)}
              >
                {t('保存跟进信息')}
              </Button>
              <Button
                loading={resendingId === detail.id}
                onClick={() => resend(detail.id)}
              >
                {t('重新发送通知')}
              </Button>
            </div>
          </>
        )}
      </Spin>
    </SideSheet>
  );
}
