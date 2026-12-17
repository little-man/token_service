/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { describe, expect, test } from 'bun:test';
import {
  CONTACT_FIELD_ORDER,
  CONTACT_INITIAL_VALUES,
  validateContactField,
  validateContactForm,
} from './contactValidation';

const validValues = {
  company: 'Example Studio',
  contact: 'Alex',
  email: 'alex@example.com',
  region: 'cn',
  budget: '待评估',
  scene: 'text',
  requirements: '需要接入文本模型并评估月度用量。',
  privacy: true,
};

describe('contact form validation', () => {
  test('reports every required field for an empty form', () => {
    const errors = validateContactForm(CONTACT_INITIAL_VALUES);
    expect(Object.keys(errors)).toEqual(CONTACT_FIELD_ORDER);
    expect(errors.email).toBe('请输入工作邮箱');
    expect(errors.privacy).toBe('请确认隐私政策与信息使用说明');
  });

  test('accepts a complete form and trims values', () => {
    const spaced = Object.fromEntries(
      Object.entries(validValues).map(([key, value]) => [
        key,
        typeof value === 'string' ? `  ${value}  ` : value,
      ]),
    );
    expect(validateContactForm(spaced)).toEqual({});
  });

  test('validates email, minimum lengths and privacy independently', () => {
    expect(validateContactField('email', 'invalid')).toBe(
      '请输入有效的邮箱地址',
    );
    expect(validateContactField('company', 'A')).toBe(
      '公司名称至少需要 2 个字符',
    );
    expect(validateContactField('contact', 'A')).toBe(
      '联系人姓名至少需要 2 个字符',
    );
    expect(validateContactField('requirements', '太短')).toBe(
      '需求描述至少需要 10 个字符',
    );
    expect(validateContactField('privacy', false)).toBe(
      '请确认隐私政策与信息使用说明',
    );
  });
});
