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

import React, { useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Typography, Tag } from '@douyinfe/semi-ui';
import SkeletonWrapper from '../components/SkeletonWrapper';
import {
  userIsSupplierUser,
  showInfo,
  isAdmin,
} from '../../../helpers/appBasics';
import { isGemrouterSite } from '../../../helpers/publicSite';

/**
 * 管理员控制台顶栏品牌图形标：与 /gemrouter/favicon.svg 同一图形（环形 + 蓝色钻石），
 * 环形改用 currentColor 以适配浅色/深色顶栏；长条 logo.svg 含白色字标，
 * 不能压缩进 32x32 方槽，也不能与旁边的 systemName 文字重复出现。
 */
const GemrouterHeaderMark = () => (
  <svg
    xmlns='http://www.w3.org/2000/svg'
    viewBox='0 0 40 40'
    width='32'
    height='32'
    fill='none'
    aria-hidden='true'
    className='h-full w-full transition-transform duration-200 group-hover:scale-110'
  >
    <g transform='translate(6 6.36) scale(0.682)'>
      <path
        d='M27.7919 2.97172C27.7864 2.73992 27.7423 2.50812 27.6208 2.30944C27.4641 2.07654 27.2511 1.89331 27.0226 1.73436C24.9596 0.647121 22.6383 0.0256813 20.2894 0.00470914C11.8134 -0.186248 3.66292 5.44864 1.11425 13.5682C-2.74684 23.9063 3.8627 35.8859 14.2185 39.0273C15.149 39.3507 16.116 39.577 17.0884 39.7436C26.1925 41.321 35.7437 35.4499 38.799 26.8137C39.3961 25.3313 39.7483 23.7628 39.9657 22.1778C40.213 19.9051 40.1368 17.5452 39.4955 15.3497C39.4061 15.1665 39.246 15.0141 39.054 14.9435C38.8122 14.8375 38.5385 14.8044 38.2813 14.8707L37.8398 15.1069C36.2558 16.4127 34.5052 17.5209 32.9831 18.8973C32.7568 19.1644 32.6442 19.5132 32.6232 19.8598C32.6917 26.7078 26.3945 32.8383 19.5168 32.3868C12.607 32.0789 6.92464 25.5422 7.66308 18.6456C7.74807 17.7847 7.90812 16.9314 8.16862 16.1069C9.8497 9.88149 16.84 5.99502 23.0489 7.62643C23.3392 7.7037 23.6416 7.71915 23.9319 7.62974L24.3735 7.34938C25.5479 6.01268 26.5733 4.55125 27.7213 3.19248L27.7919 2.97172Z'
        fillRule='evenodd'
        clipRule='evenodd'
        fill='currentColor'
      />
      <path
        d='M26.5703 8.19274L30.4888 3.7334H37.1226L41.0521 8.19274L33.7891 16.129L26.5703 8.19274Z'
        fill='#89D8FA'
      />
      <path
        d='M26.5703 8.19274L30.4888 3.7334L30.3895 8.19274H26.5703Z'
        fill='#78C6EB'
      />
      <path
        d='M30.489 3.7334L33.8004 5.59882L30.3896 8.19274L30.489 3.7334Z'
        fill='#B1E9FD'
      />
      <path
        d='M37.1222 3.7334L37.1002 8.19274L33.7998 5.59882L37.1222 3.7334Z'
        fill='#9DDFFA'
      />
      <path
        d='M37.1227 3.7334L41.0522 8.19274H37.1006L37.1227 3.7334Z'
        fill='#70BCE1'
      />
      <path
        d='M33.8004 5.59863L37.1007 8.19256H30.3896L33.8004 5.59863Z'
        fill='#E2F7FF'
      />
      <path
        d='M26.5703 8.19287H41.0521L33.7891 16.1292L26.5703 8.19287Z'
        fill='#387C9F'
      />
      <path
        d='M30.3896 8.19287H37.1007L33.7893 16.1292L30.3896 8.19287Z'
        fill='#63B6DC'
      />
      <path
        d='M37.1005 8.19287H41.0521L33.7891 16.1292L37.1005 8.19287Z'
        fill='#4287AA'
      />
    </g>
  </svg>
);

/**
 * 顶栏申请入口：浅色用 #409EFF 系。
 * 注意：tailwind.config 覆盖了默认 colors，无 blue/zinc 等键，暗色必须用任意值或 semi-color-*，否则 dark: 不会产出 CSS。
 */
const APPLY_BTN_BASE =
  'flex-shrink-0 inline-flex items-center justify-center text-sm font-semibold transition-colors duration-200 rounded-lg px-3.5 py-2 min-h-[2.25rem] border shadow-sm dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-semi-color-primary';
const APPLY_BTN_IDLE =
  'border-[#b3d8ff] bg-[#ecf5ff] text-[#409EFF] hover:bg-[#d9ecff] hover:border-[#409EFF] active:bg-[#c6e2ff] dark:border-[rgba(96,165,250,0.35)] dark:bg-[rgba(59,130,246,0.1)] dark:text-[rgba(147,197,253,0.92)] dark:hover:bg-[rgba(59,130,246,0.15)] dark:hover:border-[rgba(96,165,250,0.48)] dark:active:bg-[rgba(59,130,246,0.12)]';
const APPLY_BTN_ACTIVE =
  'border-[#409EFF] bg-[#d9ecff] text-[#337ecc] shadow-md dark:border-[rgba(96,165,250,0.55)] dark:bg-[rgba(59,130,246,0.18)] dark:text-[rgba(191,219,254,0.95)] dark:shadow-none dark:ring-1 dark:ring-[rgba(96,165,250,0.28)]';

const HeaderLogo = ({
  isMobile,
  isConsoleRoute,
  logo,
  logoLoaded,
  isLoading,
  systemName,
  isSelfUseMode,
  isDemoSiteMode,
  userState,
  t,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const user = userState?.user;

  /** 未登录且已在登录页时：提示先登录，并同步 redirect 到目标申请页 */
  const handleApplyEntryClick = useCallback(
    (applyPath) => (e) => {
      if (user) return;
      if (location.pathname !== '/login') return;
      e.preventDefault();
      showInfo(t('请先登录'));
      navigate(`/login?redirect=${encodeURIComponent(applyPath)}`, {
        replace: true,
      });
    },
    [user, location.pathname, navigate, t],
  );

  if (isMobile && isConsoleRoute) {
    return null;
  }

  const supplierApplyPath = '/console/supplier/apply';

  /** 管理员不展示；已是供应商则隐藏「提供算力」 */
  const hideApplyLinks = isAdmin();
  const showSupplierApply = !hideApplyLinks && !userIsSupplierUser(user);

  const supplierTo = user
    ? supplierApplyPath
    : `/login?redirect=${encodeURIComponent(supplierApplyPath)}`;

  const supplierActive = location.pathname.startsWith(supplierApplyPath);

  return (
    <div className='flex min-w-0 flex-shrink-0 items-center gap-2 min-[1600px]:gap-3'>
      <Link to='/' className='group flex min-w-0 items-center gap-2'>
        <div className='relative w-8 h-8 md:w-8 md:h-8 text-semi-color-text-0'>
          {isGemrouterSite ? (
            <GemrouterHeaderMark />
          ) : (
            <>
              <SkeletonWrapper loading={isLoading || !logoLoaded} type='image' />
              <img
                src={logo}
                alt={`${systemName} logo`}
                width={32}
                height={32}
                className={`absolute inset-0 h-full w-full transition-[transform,opacity] duration-200 group-hover:scale-110 ${!isLoading && logoLoaded ? 'opacity-100' : 'opacity-0'}`}
              />
            </>
          )}
        </div>
        <div className='flex min-w-0 items-center gap-2'>
          <div className='flex min-w-0 items-center gap-2'>
            <SkeletonWrapper
              loading={isLoading}
              type='title'
              width={120}
              height={24}
            >
              <Typography.Title
                heading={4}
                className='!mb-0 max-w-[6rem] truncate !text-sm !font-semibold sm:max-w-[10rem] sm:!text-base min-[1600px]:!text-lg min-[1800px]:max-w-[14rem]'
              >
                {systemName}
              </Typography.Title>
            </SkeletonWrapper>
            {(isSelfUseMode || isDemoSiteMode) && !isLoading && (
              <Tag
                color={isSelfUseMode ? 'purple' : 'blue'}
                className='hidden whitespace-nowrap rounded px-1.5 py-0.5 text-xs shadow-sm min-[1800px]:inline-flex'
                size='small'
                shape='circle'
              >
                {isSelfUseMode ? t('自用模式') : t('演示站点')}
              </Tag>
            )}
          </div>
        </div>
      </Link>
      {/* {showSupplierApply && (
        <div className='hidden flex-shrink-0 items-center gap-2 min-[1600px]:flex'>
          <Link
            to={supplierTo}
            onClick={handleApplyEntryClick(supplierApplyPath)}
            className={`${APPLY_BTN_BASE} ${supplierActive ? APPLY_BTN_ACTIVE : APPLY_BTN_IDLE}`}
          >
            {t('提供算力')}
          </Link>
        </div>
      )} */}
    </div>
  );
};

export default HeaderLogo;
