/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

export const CONTACT_FIELD_ORDER = [
  'company',
  'contact',
  'email',
  'region',
  'budget',
  'scene',
  'requirements',
  'privacy',
];

export const CONTACT_INITIAL_VALUES = {
  company: '',
  contact: '',
  email: '',
  region: '',
  budget: '',
  scene: '',
  requirements: '',
  privacy: false,
};

export function validateContactField(field, value) {
  const text = typeof value === 'string' ? value.trim() : '';

  switch (field) {
    case 'company':
      if (!text) return '请输入公司名称';
      if (text.length < 2) return '公司名称至少需要 2 个字符';
      return '';
    case 'contact':
      if (!text) return '请输入联系人姓名';
      if (text.length < 2) return '联系人姓名至少需要 2 个字符';
      return '';
    case 'email':
      if (!text) return '请输入工作邮箱';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        return '请输入有效的邮箱地址';
      }
      return '';
    case 'region':
      return text ? '' : '请选择所在地区';
    case 'budget':
      return text ? '' : '请输入预算范围，尚未确定可填写“待评估”';
    case 'scene':
      return text ? '' : '请选择主要使用场景';
    case 'requirements':
      if (!text) return '请描述您的需求';
      if (text.length < 10) return '需求描述至少需要 10 个字符';
      return '';
    case 'privacy':
      return value === true ? '' : '请确认隐私政策与信息使用说明';
    default:
      return '';
  }
}

export function validateContactForm(values) {
  return CONTACT_FIELD_ORDER.reduce((errors, field) => {
    const error = validateContactField(field, values[field]);
    if (error) errors[field] = error;
    return errors;
  }, {});
}
