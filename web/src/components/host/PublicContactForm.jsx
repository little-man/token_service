/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Turnstile from 'react-turnstile';
import { API } from '../../helpers';
import { StatusContext } from '../../context/Status';
import { GEMROUTER_EVENTS, trackEvent } from '../../helpers/tracking';
import {
  CONTACT_INITIAL_VALUES,
  validateContactForm,
} from '../../pages/Gemrouter/contactValidation';

const REGION_OPTIONS = [
  ['mainland-china', '中国大陆'],
  ['hong-kong-macao-taiwan', '港澳台'],
  ['asia-pacific', '亚太其他地区'],
  ['europe', '欧洲'],
  ['north-america', '北美'],
  ['other', '其他地区'],
];

const SCENE_OPTIONS = [
  ['text', '文本与知识处理'],
  ['image', '图片生成与理解'],
  ['video', '视频生成与理解'],
  ['audio', '音频与语音'],
  ['multimodal', '多模态应用'],
  ['other', '其他场景'],
];

export default function PublicContactForm() {
  const { t, i18n } = useTranslation();
  const [statusState] = useContext(StatusContext);
  const status = statusState?.status || {};
  const enabled = status.contact_enabled === true;
  const turnstileEnabled = status.turnstile_check === true;
  const [values, setValues] = useState(CONTACT_INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState({ type: 'idle', message: '' });
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileKey, setTurnstileKey] = useState(0);
  const privacyPolicyLabel = t('隐私政策');
  const [privacyPolicyPrefix, privacyPolicySuffix = ''] = t(
    '我确认所填信息可用于本次业务沟通，并已阅读隐私政策',
  ).split(privacyPolicyLabel);

  const updateValue = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    if (submitState.type !== 'idle') {
      setSubmitState({ type: 'idle', message: '' });
    }
  };

  const fieldError = (field) =>
    errors[field] ? (
      <p
        className='pr-note'
        role='alert'
        style={{ color: '#ff8a80', margin: '5px 0 0' }}
      >
        {t(errors[field])}
      </p>
    ) : null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!enabled || submitting) return;
    const nextErrors = validateContactForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (turnstileEnabled && !turnstileToken) {
      setSubmitState({
        type: 'error',
        message: t('请稍后几秒重试，Turnstile 正在检查用户环境！'),
      });
      return;
    }

    setSubmitting(true);
    setSubmitState({ type: 'idle', message: '' });
    let result = 'error';
    try {
      const query = turnstileEnabled
        ? `?turnstile=${encodeURIComponent(turnstileToken)}`
        : '';
      const response = await API.post(
        `/api/contact${query}`,
        {
          company: values.company.trim(),
          contact: values.contact.trim(),
          email: values.email.trim(),
          region: values.region,
          budget: values.budget.trim(),
          scene: values.scene,
          requirements: values.requirements.trim(),
          privacy_accepted: values.privacy,
          locale: i18n.language,
        },
        { skipErrorHandler: true },
      );
      if (response.data?.success) {
        result = 'success';
        setValues(CONTACT_INITIAL_VALUES);
        setSubmitState({
          type: 'success',
          message:
            response.data.message || t('需求已提交，我们会尽快与您联系。'),
        });
        setTurnstileToken('');
        setTurnstileKey((current) => current + 1);
      } else {
        setSubmitState({
          type: 'error',
          message: response.data?.message || t('提交失败，请稍后重试。'),
        });
      }
    } catch (error) {
      setSubmitState({
        type: 'error',
        message:
          error?.response?.data?.message || t('网络请求失败，请稍后重试。'),
      });
    } finally {
      trackEvent(GEMROUTER_EVENTS.CONTACT_SUBMIT, { status: result });
      setSubmitting(false);
    }
  };

  return (
    <form className='ct-form' noValidate onSubmit={handleSubmit}>
      <div className='row'>
        <div>
          <label htmlFor='ctCo'>{t('公司名称')} *</label>
          <input
            id='ctCo'
            name='organization'
            type='text'
            autoComplete='organization'
            maxLength={120}
            value={values.company}
            onChange={(event) => updateValue('company', event.target.value)}
            placeholder={t('例：某某科技有限公司')}
            aria-invalid={Boolean(errors.company)}
          />
          {fieldError('company')}
        </div>
        <div>
          <label htmlFor='ctName'>{t('联系人')} *</label>
          <input
            id='ctName'
            name='name'
            type='text'
            autoComplete='name'
            maxLength={80}
            value={values.contact}
            onChange={(event) => updateValue('contact', event.target.value)}
            placeholder={t('姓名 / 职务')}
            aria-invalid={Boolean(errors.contact)}
          />
          {fieldError('contact')}
        </div>
      </div>
      <div className='row'>
        <div>
          <label htmlFor='ctMail'>{t('邮箱')} *</label>
          <input
            id='ctMail'
            name='email'
            type='email'
            autoComplete='email'
            maxLength={160}
            value={values.email}
            onChange={(event) => updateValue('email', event.target.value)}
            placeholder='name@company.com'
            aria-invalid={Boolean(errors.email)}
          />
          {fieldError('email')}
        </div>
        <div>
          <label htmlFor='ctRegion'>{t('所在地区')} *</label>
          <select
            id='ctRegion'
            value={values.region}
            onChange={(event) => updateValue('region', event.target.value)}
            aria-invalid={Boolean(errors.region)}
          >
            <option value=''>{t('请选择所在地区')}</option>
            {REGION_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
          {fieldError('region')}
        </div>
      </div>
      <div>
        <label htmlFor='ctBud'>{t('预算档位')} *</label>
        <input
          id='ctBud'
          type='text'
          list='ctBudList'
          autoComplete='off'
          maxLength={120}
          value={values.budget}
          onChange={(event) => updateValue('budget', event.target.value)}
          placeholder={t('选档位，或直接填写金额，例如 80 万 / 年')}
          aria-invalid={Boolean(errors.budget)}
        />
        <datalist id='ctBudList'>
          {[
            '20 万 / 年',
            '50 万 / 年',
            '100 万 / 年',
            '200 万 / 年',
            '500 万 / 年',
            '待评估',
          ].map((option) => (
            <option key={option} value={t(option)} />
          ))}
        </datalist>
        {fieldError('budget')}
      </div>
      <div>
        <label htmlFor='ctUse'>{t('主要用途')} *</label>
        <select
          id='ctUse'
          value={values.scene}
          onChange={(event) => updateValue('scene', event.target.value)}
          aria-invalid={Boolean(errors.scene)}
        >
          <option value=''>{t('请选择主要使用场景')}</option>
          {SCENE_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
        {fieldError('scene')}
      </div>
      <div style={{ marginTop: '12px' }}>
        <label htmlFor='ctMsg'>{t('需求说明')} *</label>
        <textarea
          id='ctMsg'
          rows={6}
          maxLength={3000}
          value={values.requirements}
          onChange={(event) => updateValue('requirements', event.target.value)}
          placeholder={t(
            '接入系统、并发要求、期望上线时间、需要哪些私有化能力',
          )}
          aria-invalid={Boolean(errors.requirements)}
        />
        {fieldError('requirements')}
      </div>
      <div>
        <label
          htmlFor='ctPrivacy'
          style={{ display: 'flex', gap: '8px', alignItems: 'center' }}
        >
          <input
            id='ctPrivacy'
            type='checkbox'
            checked={values.privacy}
            onChange={(event) => updateValue('privacy', event.target.checked)}
            style={{ width: 'auto', margin: 0, flexShrink: 0 }}
          />
          <span>
            {privacyPolicyPrefix}
            <Link
              to='/privacy-policy'
              style={{
                color: '#7cc7ff',
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
              }}
            >
              {privacyPolicyLabel}
            </Link>
            {privacyPolicySuffix}
          </span>
        </label>
        {fieldError('privacy')}
      </div>
      {turnstileEnabled && (
        <Turnstile
          key={turnstileKey}
          sitekey={status.turnstile_site_key}
          onVerify={setTurnstileToken}
          onExpire={() => setTurnstileToken('')}
        />
      )}
      {!enabled && (
        <p className='pr-note' role='status'>
          {t('在线提交服务暂未开放，您填写的内容不会被发送或保存。')}
        </p>
      )}
      {submitState.type !== 'idle' && (
        <p
          className='pr-note'
          role={submitState.type === 'error' ? 'alert' : 'status'}
          style={{
            color: submitState.type === 'error' ? '#ff8a80' : '#7ee2a8',
          }}
        >
          {submitState.message}
        </p>
      )}
      <button
        className='submit'
        type='submit'
        disabled={!enabled || submitting}
      >
        {submitting
          ? t('正在提交…')
          : enabled
            ? t('提交需求')
            : t('在线提交尚未接入')}
      </button>
      <p className='pr-note'>
        {t('提交即表示同意我们仅在本次商务沟通中使用上述信息。')}
      </p>
    </form>
  );
}
