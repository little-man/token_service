/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React from 'react';
import { Card, Pagination, Typography } from '@douyinfe/semi-ui';
import { useContactData } from '../../../hooks/contact/useContactData';
import ContactFilters from './ContactFilters';
import ContactTable from './ContactTable';
import ContactDetailModal from './modals/ContactDetailModal';

export default function ContactPage() {
  const data = useContactData();
  const { t } = data;

  return (
    <div className='mt-[60px] px-2'>
      <Card style={{ marginTop: 10 }}>
        <Typography.Title heading={4} style={{ marginBottom: 6 }}>
          {t('商务线索')}
        </Typography.Title>
        <Typography.Text type='tertiary'>
          {t('查看联系我们表单提交记录，跟进商务需求并处理飞书通知失败记录。')}
        </Typography.Text>
        <div style={{ marginTop: 20 }}>
          <ContactFilters {...data} />
          <ContactTable {...data} />
          <div className='flex justify-end mt-4'>
            <Pagination
              currentPage={data.activePage}
              pageSize={data.pageSize}
              total={data.total}
              showSizeChanger
              pageSizeOpts={[10, 20, 50, 100]}
              onPageChange={data.handlePageChange}
              onPageSizeChange={data.handlePageSizeChange}
              showQuickJumper
            />
          </div>
        </div>
      </Card>
      <ContactDetailModal
        {...data}
        loading={data.detailLoading}
        visible={data.detailVisible}
        onClose={() => data.setDetailVisible(false)}
      />
    </div>
  );
}
