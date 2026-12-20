/*
Copyright (C) 2025 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/

import { Toast } from '@douyinfe/semi-ui';
import { USER_ROLES } from '../constants/user.constants';
import { normalizeLanguage } from '../i18n/language';
import { isGemrouterSite } from './publicSite';
import { getPrototypeTitle, parsePrototypePath } from './gemrouterRoutes';

// All Semi notifications auto-dismiss within 3 seconds.
Toast.config({ duration: 3 });

export function getSystemName(language) {
  if (isGemrouterSite) {
    return 'gemrouter';
  }
  const lang = normalizeLanguage(
    language || localStorage.getItem('i18nextLng') || 'zh-CN',
  );
  if (lang === 'zh-CN' || lang === 'zh-TW') {
    return localStorage.getItem('system_name') || '词元工厂';
  }
  return (
    localStorage.getItem('system_name_en') ||
    localStorage.getItem('system_name') ||
    'TokenFactory'
  );
}

export const getLogo = () =>
  isGemrouterSite
    ? '/gemrouter/logo.svg'
    : localStorage.getItem('logo') || '/logo.png';

export function applyGemrouterFavicon() {
  if (!isGemrouterSite || typeof document === 'undefined') return;
  let icon = document.head.querySelector("link[rel~='icon']");
  if (!icon) {
    icon = document.createElement('link');
    icon.rel = 'icon';
    document.head.appendChild(icon);
  }
  icon.type = 'image/svg+xml';
  icon.href = '/gemrouter/favicon.svg';
}
export const getFooterHTML = () => localStorage.getItem('footer_html');

const upsertMeta = (attribute, value, content) => {
  let element = document.head.querySelector(`meta[${attribute}="${value}"]`);
  if (!content) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, value);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
};

export function applySeoMetadata(status = {}, language) {
  if (typeof document === 'undefined') return;

  if (isGemrouterSite) {
    applyGemrouterFavicon();
    const lang = normalizeLanguage(language || localStorage.getItem('i18nextLng'));
    const isChinese = lang === 'zh-CN' || lang === 'zh-TW';
    const standaloneTitles = {
      '/login': ['登录', 'Sign in'],
      '/register': ['注册', 'Sign up'],
      '/reset': ['找回密码', 'Password recovery'],
      '/user/reset': ['重置密码', 'Reset password'],
      '/user-agreement': ['用户协议', 'User agreement'],
      '/privacy-policy': ['隐私政策', 'Privacy policy'],
    };
    const standaloneTitle = standaloneTitles[window.location.pathname];
    const prototypeRoute = parsePrototypePath(window.location.pathname);
    const gemTitle = standaloneTitle
      ? `${standaloneTitle[isChinese ? 0 : 1]} · gemrouter`
      : prototypeRoute && prototypeRoute.page !== 'home'
        ? getPrototypeTitle(prototypeRoute, isChinese ? 'zh' : 'en')
        : 'gemrouter · One API gateway for enterprise AI';
    const gemDescription =
      'Unified AI access with intelligent routing, cost controls and enterprise service commitments — one endpoint for every model.';
    document.title = gemTitle;
    document.documentElement.lang = isChinese ? lang : 'en';
    upsertMeta('name', 'description', gemDescription);
    upsertMeta('name', 'keywords', 'Gemrouter, AI gateway, API, enterprise AI');
    upsertMeta('name', 'robots', 'index,follow');
    upsertMeta('property', 'og:title', gemTitle);
    upsertMeta('property', 'og:description', gemDescription);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', gemTitle);
    upsertMeta('name', 'twitter:description', gemDescription);
    return;
  }

  const stored = (key) => localStorage.getItem(key) || '';
  const value = (statusKey, storageKey) =>
    String(status[statusKey] || '').trim() || stored(storageKey);

  const lang = normalizeLanguage(
    language || localStorage.getItem('i18nextLng'),
  );
  const isChinese = lang === 'zh-CN' || lang === 'zh-TW';
  const title =
    (isChinese
      ? value('seo_title', 'seo_title')
      : value('seo_title_en', 'seo_title_en')) ||
    (isChinese ? status.system_name : status.system_name_en) ||
    status.system_name ||
    'TokenFactory';
  const description =
    (isChinese
      ? value('seo_description', 'seo_description')
      : value('seo_description_en', 'seo_description_en')) ||
    (isChinese
      ? value('seo_description_en', 'seo_description_en')
      : value('seo_description', 'seo_description')) ||
    'A unified AI model gateway for personal and enterprise applications.';
  const keywords = value('seo_keywords', 'seo_keywords');
  const robots = value('seo_robots', 'seo_robots') || 'index,follow';

  document.title = title;
  document.documentElement.lang = isChinese ? lang || 'zh-CN' : 'en';
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'keywords', keywords);
  upsertMeta('name', 'robots', robots);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:image', value('seo_og_image', 'seo_og_image'));
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', value('seo_og_image', 'seo_og_image'));

  const canonicalUrl = value('seo_canonical_url', 'seo_canonical_url');
  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (canonicalUrl) {
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  } else if (canonical) {
    canonical.remove();
  }
}

export function getUserIdFromLocalStorage() {
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    return user?.id ?? -1;
  } catch {
    return -1;
  }
}

export const userIsSupplierUser = (user) =>
  Boolean(
    user &&
    user.supplier_id != null &&
    user.supplier_id !== 0 &&
    user.supplier_id !== '0',
  );

export function isAdmin() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')?.role >= 10;
  } catch {
    return false;
  }
}

export const showSuccess = (message) => Toast.success(message);
export const showInfo = (message) => Toast.info(message);

export function showError(error) {
  console.error(error);
  if (error?.message) {
    if (error.name === 'AxiosError') {
      switch (error.response?.status) {
        case 401:
          localStorage.removeItem('user');
          window.location.href = '/login?expired=true';
          break;
        case 429:
          Toast.error('错误：请求次数过多，请稍后再试！');
          break;
        case 500:
          Toast.error('错误：服务器内部错误，请联系管理员！');
          break;
        case 405:
          Toast.info('本站仅作演示之用，无服务端！');
          break;
        default:
          Toast.error('错误：' + error.message);
      }
      return;
    }
    Toast.error('错误：' + error.message);
    return;
  }
  Toast.error('错误：' + error);
}

export const userIsDistributorUser = (user) =>
  Boolean(
    user &&
    (user.is_distributor === 1 ||
      user.is_distributor === true ||
      user.role === USER_ROLES.DISTRIBUTOR),
  );
