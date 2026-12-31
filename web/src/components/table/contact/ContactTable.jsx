/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React from 'react';
import { Table } from '@douyinfe/semi-ui';
import { getContactColumns } from './ContactColumnDefs';

export default function ContactTable({
  items,
  loading,
  openDetail,
  resend,
  resendingId,
  t,
}) {
  return (
    <Table
      rowKey='id'
      loading={loading}
      columns={getContactColumns({ t, openDetail, resend, resendingId })}
      dataSource={items}
      pagination={false}
      scroll={{ x: 1400 }}
      empty={t('暂无商务线索')}
    />
  );
}
