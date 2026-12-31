/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

export const CONTACT_STATUS_OPTIONS = [
  ['new', '待跟进'],
  ['processing', '跟进中'],
  ['closed', '已完成'],
];

export const CONTACT_NOTIFY_OPTIONS = [
  ['pending', '等待通知'],
  ['success', '通知成功'],
  ['failed', '通知失败'],
  ['skipped', '未发送'],
];

export const CONTACT_STATUS_COLORS = {
  new: 'amber',
  processing: 'blue',
  closed: 'green',
};

export const CONTACT_NOTIFY_COLORS = {
  pending: 'amber',
  success: 'green',
  failed: 'red',
  skipped: 'grey',
};

export const CONTACT_REGION_LABELS = {
  'mainland-china': '中国大陆',
  'hong-kong-macao-taiwan': '港澳台',
  'asia-pacific': '亚太其他地区',
  europe: '欧洲',
  'north-america': '北美',
  other: '其他地区',
};

export const CONTACT_SCENE_LABELS = {
  text: '文本与知识处理',
  image: '图片生成与理解',
  video: '视频生成与理解',
  audio: '音频与语音',
  multimodal: '多模态应用',
  other: '其他场景',
};
