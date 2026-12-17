/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Checkbox, Input, Select, TextArea } from '@douyinfe/semi-ui';
import {
  Building2,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Mail,
  Send,
  Waypoints,
} from 'lucide-react';
import { API } from '../../helpers';
import { GEMROUTER_EVENTS, trackEvent } from '../../helpers/tracking';
import { PageHero, PageShell } from './PageChrome';
import {
  CONTACT_FIELD_ORDER as FIELD_ORDER,
  CONTACT_INITIAL_VALUES as INITIAL_VALUES,
  validateContactField as validateField,
  validateContactForm as validateForm,
} from './contactValidation';

const CONTACT_API_ENABLED = import.meta.env.VITE_CONTACT_API_ENABLED === 'true';

export function ContactPage() {
  const { t } = useTranslation();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [hasSubmitAttempt, setHasSubmitAttempt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState({ type: 'idle', message: '' });
  const errorSummaryRef = useRef(null);

  const fieldLabels = useMemo(
    () => ({
      company: t('公司'),
      contact: t('联系人'),
      email: t('邮箱'),
      region: t('地区'),
      budget: t('预算'),
      scene: t('场景'),
      requirements: t('需求'),
      privacy: t('隐私确认'),
    }),
    [t],
  );

  const visibleErrorFields = FIELD_ORDER.filter(
    (field) => errors[field] && (hasSubmitAttempt || touched[field]),
  );

  const updateError = (field, nextValues) => {
    const error = validateField(field, nextValues[field]);
    setErrors((current) => {
      const next = { ...current };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  };

  const handleChange = (field, value) => {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    if (touched[field] || hasSubmitAttempt) updateError(field, nextValues);
    if (submitState.type !== 'idle') {
      setSubmitState({ type: 'idle', message: '' });
    }
  };

  const handleBlur = (field) => {
    setTouched((current) => ({ ...current, [field]: true }));
    updateError(field, values);
  };

  const focusField = (event, field) => {
    event.preventDefault();
    document.getElementById(`contact-${field}`)?.focus();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!CONTACT_API_ENABLED || submitting) return;

    setHasSubmitAttempt(true);
    setSubmitState({ type: 'idle', message: '' });
    const nextErrors = validateForm(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setSubmitting(true);
    let submitResult = 'error';
    try {
      const res = await API.post(
        '/api/contact',
        {
          company: values.company.trim(),
          contact: values.contact.trim(),
          email: values.email.trim(),
          region: values.region,
          budget: values.budget.trim(),
          scene: values.scene,
          requirements: values.requirements.trim(),
          privacy_accepted: values.privacy,
        },
        { skipErrorHandler: true },
      );

      if (res.data?.success) {
        submitResult = 'success';
        setSubmitState({
          type: 'success',
          message: res.data.message || t('需求已提交，我们会尽快与您联系。'),
        });
      } else {
        setSubmitState({
          type: 'error',
          message: res.data?.message || t('提交失败，请稍后重试。'),
        });
      }
    } catch (error) {
      setSubmitState({
        type: 'error',
        message:
          error?.response?.data?.message || t('网络请求失败，请稍后重试。'),
      });
    } finally {
      trackEvent(GEMROUTER_EVENTS.CONTACT_SUBMIT, { status: submitResult });
      setSubmitting(false);
    }
  };

  const fieldError = (field) => {
    if (!errors[field] || (!hasSubmitAttempt && !touched[field])) return null;
    return (
      <span id={`contact-${field}-error`} className='gr-field__error'>
        {t(errors[field])}
      </span>
    );
  };

  const errorProps = (field) => ({
    'aria-invalid': Boolean(
      errors[field] && (hasSubmitAttempt || touched[field]),
    ),
    'aria-describedby':
      errors[field] && (hasSubmitAttempt || touched[field])
        ? `contact-${field}-error`
        : undefined,
  });

  const preparationItems = [
    t('目标业务场景与当前所处阶段'),
    t('计划使用的模型类型与大致调用需求'),
    t('期望的接入方式、协作边界与项目时间'),
  ];

  return (
    <PageShell className='gr-contact-page'>
      <PageHero
        icon={Waypoints}
        eyebrow={t('企业联系 · 需求梳理')}
        title={t('把业务目标讲清楚，')}
        accent={t('再定义合适的接入路径')}
        description={t(
          '无论是团队接入、企业合作还是 FDE 工程服务，都可以先整理公司背景、使用场景与交付需求。表单只收集本次业务沟通所需的信息。',
        )}
      />

      <div className='gr-container gr-contact-layout'>
        <aside className='gr-contact-aside'>
          <span className='gr-section-kicker'>{t('一次有效的需求沟通')}</span>
          <h2>{t('从真实约束出发，而不是从固定套餐出发')}</h2>
          <p>
            {t(
              '团队与企业服务会围绕实际场景讨论；FDE 服务则需要进一步明确业务现场、系统集成和交付边界。',
            )}
          </p>
          <div className='gr-contact-preparation'>
            <ClipboardCheck size={21} aria-hidden='true' />
            <div>
              <strong>{t('沟通前可以准备')}</strong>
              <ul>
                {preparationItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className='gr-contact-privacy-note'>
            <Mail size={18} aria-hidden='true' />
            <span>
              {t('本页不展示未经验证的邮箱、公司或联系人作为真实联系方式。')}
            </span>
          </div>
        </aside>

        <section
          className='gr-contact-card'
          aria-labelledby='gr-contact-form-title'
        >
          <div className='gr-contact-card__heading'>
            <Building2 size={23} aria-hidden='true' />
            <div>
              <h2 id='gr-contact-form-title'>{t('企业需求表')}</h2>
              <p>{t('带 * 的字段需要填写或确认')}</p>
            </div>
          </div>

          <div
            className={`gr-availability ${CONTACT_API_ENABLED ? 'is-enabled' : ''}`}
            role='status'
          >
            <CircleAlert size={19} aria-hidden='true' />
            <div>
              <strong>
                {CONTACT_API_ENABLED
                  ? t('在线提交服务已启用')
                  : t('在线提交服务尚未接入')}
              </strong>
              <p>
                {CONTACT_API_ENABLED
                  ? t(
                      '提交后由服务端确认接收结果；未收到成功确认前，请勿视为提交成功。',
                    )
                  : t('当前表单仅用于梳理需求，不会发送或保存您填写的内容。')}
              </p>
            </div>
          </div>

          {visibleErrorFields.length > 0 ? (
            <div
              ref={errorSummaryRef}
              className='gr-error-summary'
              role='alert'
              tabIndex={-1}
              aria-labelledby='gr-error-summary-title'
            >
              <strong id='gr-error-summary-title'>{t('请检查以下信息')}</strong>
              <ul>
                {visibleErrorFields.map((field) => (
                  <li key={field}>
                    <a
                      href={`#contact-${field}`}
                      onClick={(event) => focusField(event, field)}
                    >
                      {fieldLabels[field]}：{t(errors[field])}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <form className='gr-contact-form' noValidate onSubmit={handleSubmit}>
            <div className='gr-contact-form__grid'>
              <div className='gr-field'>
                <label htmlFor='contact-company'>
                  {t('公司')} <span aria-hidden='true'>*</span>
                </label>
                <Input
                  id='contact-company'
                  value={values.company}
                  onChange={(value) => handleChange('company', value)}
                  onBlur={() => handleBlur('company')}
                  placeholder={t('请输入公司或组织名称')}
                  autoComplete='organization'
                  maxLength={120}
                  aria-required={true}
                  {...errorProps('company')}
                />
                {fieldError('company')}
              </div>

              <div className='gr-field'>
                <label htmlFor='contact-contact'>
                  {t('联系人')} <span aria-hidden='true'>*</span>
                </label>
                <Input
                  id='contact-contact'
                  value={values.contact}
                  onChange={(value) => handleChange('contact', value)}
                  onBlur={() => handleBlur('contact')}
                  placeholder={t('请输入联系人姓名')}
                  autoComplete='name'
                  maxLength={80}
                  aria-required={true}
                  {...errorProps('contact')}
                />
                {fieldError('contact')}
              </div>

              <div className='gr-field'>
                <label htmlFor='contact-email'>
                  {t('邮箱')} <span aria-hidden='true'>*</span>
                </label>
                <Input
                  id='contact-email'
                  type='email'
                  value={values.email}
                  onChange={(value) => handleChange('email', value)}
                  onBlur={() => handleBlur('email')}
                  placeholder={t('请输入用于业务沟通的工作邮箱')}
                  autoComplete='email'
                  maxLength={160}
                  aria-required={true}
                  {...errorProps('email')}
                />
                {fieldError('email')}
              </div>

              <div className='gr-field'>
                <label htmlFor='contact-region'>
                  {t('地区')} <span aria-hidden='true'>*</span>
                </label>
                <Select
                  id='contact-region'
                  value={values.region}
                  onChange={(value) => handleChange('region', value)}
                  onBlur={() => handleBlur('region')}
                  placeholder={t('请选择所在地区')}
                  aria-required={true}
                  {...errorProps('region')}
                >
                  <Select.Option value='mainland-china'>
                    {t('中国大陆')}
                  </Select.Option>
                  <Select.Option value='hong-kong-macao-taiwan'>
                    {t('港澳台')}
                  </Select.Option>
                  <Select.Option value='asia-pacific'>
                    {t('亚太其他地区')}
                  </Select.Option>
                  <Select.Option value='europe'>{t('欧洲')}</Select.Option>
                  <Select.Option value='north-america'>
                    {t('北美')}
                  </Select.Option>
                  <Select.Option value='other'>{t('其他地区')}</Select.Option>
                </Select>
                {fieldError('region')}
              </div>

              <div className='gr-field'>
                <label htmlFor='contact-budget'>
                  {t('预算')} <span aria-hidden='true'>*</span>
                </label>
                <Input
                  id='contact-budget'
                  value={values.budget}
                  onChange={(value) => handleChange('budget', value)}
                  onBlur={() => handleBlur('budget')}
                  placeholder={t('请输入预算范围，尚未确定可填写“待评估”')}
                  maxLength={120}
                  aria-required={true}
                  {...errorProps('budget')}
                />
                {fieldError('budget')}
              </div>

              <div className='gr-field'>
                <label htmlFor='contact-scene'>
                  {t('场景')} <span aria-hidden='true'>*</span>
                </label>
                <Select
                  id='contact-scene'
                  value={values.scene}
                  onChange={(value) => handleChange('scene', value)}
                  onBlur={() => handleBlur('scene')}
                  placeholder={t('请选择主要使用场景')}
                  aria-required={true}
                  {...errorProps('scene')}
                >
                  <Select.Option value='text'>
                    {t('文本与知识处理')}
                  </Select.Option>
                  <Select.Option value='image'>
                    {t('图片生成与理解')}
                  </Select.Option>
                  <Select.Option value='video'>
                    {t('视频生成与理解')}
                  </Select.Option>
                  <Select.Option value='audio'>{t('音频与语音')}</Select.Option>
                  <Select.Option value='multimodal'>
                    {t('多模态应用')}
                  </Select.Option>
                  <Select.Option value='other'>{t('其他场景')}</Select.Option>
                </Select>
                {fieldError('scene')}
              </div>

              <div className='gr-field gr-field--full'>
                <label htmlFor='contact-requirements'>
                  {t('需求')} <span aria-hidden='true'>*</span>
                </label>
                <TextArea
                  id='contact-requirements'
                  value={values.requirements}
                  onChange={(value) => handleChange('requirements', value)}
                  onBlur={() => handleBlur('requirements')}
                  placeholder={t(
                    '请描述业务目标、需要接入的模型、当前问题以及期望的协作方式（至少 10 个字符）',
                  )}
                  rows={6}
                  maxLength={3000}
                  aria-required={true}
                  {...errorProps('requirements')}
                />
                {fieldError('requirements')}
              </div>

              <div className='gr-field gr-field--full gr-field--privacy'>
                <div className='gr-privacy-check'>
                  <Checkbox
                    id='contact-privacy'
                    checked={values.privacy}
                    onChange={(event) =>
                      handleChange('privacy', event.target.checked)
                    }
                    onBlur={() => handleBlur('privacy')}
                    aria-required={true}
                    {...errorProps('privacy')}
                  >
                    {t('我确认所填信息可用于本次业务沟通，并已阅读')}
                  </Checkbox>
                  <Link to='/privacy-policy'>{t('隐私政策')}</Link>
                </div>
                {fieldError('privacy')}
              </div>
            </div>

            {submitState.type !== 'idle' ? (
              <div
                className={`gr-submit-status gr-submit-status--${submitState.type}`}
                role={submitState.type === 'error' ? 'alert' : 'status'}
              >
                {submitState.type === 'success' ? (
                  <CheckCircle2 size={19} aria-hidden='true' />
                ) : (
                  <CircleAlert size={19} aria-hidden='true' />
                )}
                <span>{submitState.message}</span>
              </div>
            ) : null}

            <div className='gr-contact-form__footer'>
              <p>
                {CONTACT_API_ENABLED
                  ? t('只有服务端返回成功状态后，本页才会显示提交成功。')
                  : t('在线提交接口接入前，提交按钮保持不可用。')}
              </p>
              <Button
                className='gr-button gr-button--primary gr-contact-submit'
                theme='solid'
                type='primary'
                htmlType='submit'
                disabled={!CONTACT_API_ENABLED || submitting}
                loading={submitting}
                icon={<Send size={16} aria-hidden='true' />}
              >
                {CONTACT_API_ENABLED
                  ? t('提交企业需求')
                  : t('在线提交尚未接入')}
              </Button>
            </div>
          </form>
        </section>
      </div>
    </PageShell>
  );
}

export default ContactPage;
