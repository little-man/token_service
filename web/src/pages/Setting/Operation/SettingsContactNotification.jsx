/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useEffect, useState } from 'react';
import {
  Banner,
  Button,
  Col,
  Form,
  Row,
  Spin,
  Typography,
} from '@douyinfe/semi-ui';
import { useTranslation } from 'react-i18next';
import { API, showError, showSuccess } from '../../../helpers';

const INITIAL_SETTINGS = {
  enabled: false,
  notify_enabled: false,
  feishu_webhook: '',
  feishu_secret: '',
  timeout_seconds: 5,
  max_retries: 3,
};

export default function SettingsContactNotification() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const response = await API.get('/api/contact/setting', {
        skipErrorHandler: true,
      });
      if (response.data?.success) {
        setSettings({ ...INITIAL_SETTINGS, ...response.data.data });
      } else {
        showError(response.data?.message || t('配置读取失败'));
      }
    } catch (error) {
      showError(error?.response?.data?.message || t('配置读取失败'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const update = (field, value) => {
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const response = await API.put('/api/contact/setting', settings, {
        skipErrorHandler: true,
      });
      if (!response.data?.success) {
        showError(response.data?.message || t('保存失败，请重试'));
        return;
      }
      showSuccess(t('保存成功'));
      await loadSettings();
    } catch (error) {
      showError(error?.response?.data?.message || t('保存失败，请重试'));
    } finally {
      setSaving(false);
    }
  };

  const testNotification = async () => {
    setTesting(true);
    try {
      const response = await API.post(
        '/api/contact/setting/test',
        {},
        { skipErrorHandler: true },
      );
      if (response.data?.success) {
        showSuccess(response.data.message || t('测试消息已发送'));
      } else {
        showError(response.data?.message || t('测试消息发送失败'));
      }
    } catch (error) {
      showError(error?.response?.data?.message || t('测试消息发送失败'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Spin spinning={loading}>
      <Form values={settings} style={{ marginBottom: 15 }}>
        <Form.Section text={t('联系我们通知')}>
          <Typography.Text
            type='tertiary'
            style={{ marginBottom: 16, display: 'block' }}
          >
            {t('商务需求提交成功后写入数据库，并异步发送到飞书群自定义机器人。')}
          </Typography.Text>
          <Banner
            type='info'
            description={t('请在飞书群设置中添加自定义机器人，建议开启签名校验。Webhook 和 Secret 仅超级管理员可配置。')}
            style={{ marginBottom: 20 }}
          />
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Switch
                field='enabled'
                label={t('开放在线提交')}
                checkedText='｜'
                uncheckedText='〇'
                onChange={(value) => update('enabled', value)}
              />
            </Col>
            <Col xs={24} md={8}>
              <Form.Switch
                field='notify_enabled'
                label={t('启用飞书通知')}
                checkedText='｜'
                uncheckedText='〇'
                onChange={(value) => update('notify_enabled', value)}
              />
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Input
                field='feishu_webhook'
                label={t('飞书机器人 Webhook')}
                placeholder='https://open.feishu.cn/open-apis/bot/v2/hook/xxxx'
                onChange={(value) => update('feishu_webhook', value)}
                rules={[{ required: settings.notify_enabled, message: t('请填写飞书机器人 Webhook') }]}
              />
            </Col>
            <Col span={24}>
              <Form.Input
                field='feishu_secret'
                type='password'
                label={t('飞书签名 Secret')}
                placeholder={t('机器人开启签名校验后填写；留空表示保留当前密钥')}
                onChange={(value) => update('feishu_secret', value)}
              />
            </Col>
            <Col xs={24} md={8}>
              <Form.InputNumber
                field='timeout_seconds'
                label={t('请求超时时间（秒）')}
                min={2}
                max={30}
                onChange={(value) => update('timeout_seconds', value)}
              />
            </Col>
            <Col xs={24} md={8}>
              <Form.InputNumber
                field='max_retries'
                label={t('失败重试次数')}
                min={0}
                max={5}
                onChange={(value) => update('max_retries', value)}
              />
            </Col>
          </Row>
          <Row>
            <div style={{ display: 'flex', gap: 12 }}>
              <Button theme='solid' loading={saving} onClick={save}>
                {t('保存联系我们设置')}
              </Button>
              <Button loading={testing} onClick={testNotification}>
                {t('发送测试消息')}
              </Button>
            </div>
          </Row>
        </Form.Section>
      </Form>
    </Spin>
  );
}
