/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { API, showError, showSuccess } from '../../helpers';

const EMPTY_FILTERS = {
  keyword: '',
  status: '',
  notify_status: '',
  start_time: 0,
  end_time: 0,
};

export function useContactData() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activePage, setActivePage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [detail, setDetail] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resendingId, setResendingId] = useState(0);

  const load = useCallback(async (page, size, currentFilters) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        p: String(page),
        page_size: String(size),
      });
      Object.entries(currentFilters).forEach(([key, value]) => {
        if (value !== '' && value !== 0 && value != null) {
          params.set(key, String(value));
        }
      });
      const response = await API.get(`/api/contact/admin/list?${params}`, {
        skipErrorHandler: true,
      });
      if (!response.data?.success) {
        showError(response.data?.message || t('线索读取失败'));
        return;
      }
      const data = response.data.data || {};
      setItems(data.items || []);
      setTotal(data.total || 0);
      setActivePage(data.page || page);
      setPageSize(data.page_size || size);
    } catch (error) {
      showError(error?.response?.data?.message || t('线索读取失败'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load(1, 20, EMPTY_FILTERS);
  }, [load]);

  const search = (nextFilters) => {
    setFilters(nextFilters);
    setActivePage(1);
    load(1, pageSize, nextFilters);
  };

  const reset = () => search({ ...EMPTY_FILTERS });

  const openDetail = async (id) => {
    setDetailVisible(true);
    setDetailLoading(true);
    try {
      const response = await API.get(`/api/contact/admin/detail?id=${id}`, {
        skipErrorHandler: true,
      });
      if (response.data?.success) {
        setDetail(response.data.data);
      } else {
        showError(response.data?.message || t('线索详情读取失败'));
      }
    } catch (error) {
      showError(error?.response?.data?.message || t('线索详情读取失败'));
    } finally {
      setDetailLoading(false);
    }
  };

  const saveDetail = async (status, adminNote) => {
    if (!detail) return;
    setSaving(true);
    try {
      const response = await API.post(
        '/api/contact/admin/update',
        { id: detail.id, status, admin_note: adminNote },
        { skipErrorHandler: true },
      );
      if (!response.data?.success) {
        showError(response.data?.message || t('保存失败，请重试'));
        return;
      }
      showSuccess(t('保存成功'));
      setDetail((current) => ({ ...current, status, admin_note: adminNote }));
      await load(activePage, pageSize, filters);
    } catch (error) {
      showError(error?.response?.data?.message || t('保存失败，请重试'));
    } finally {
      setSaving(false);
    }
  };

  const resend = async (id) => {
    setResendingId(id);
    try {
      const response = await API.post(
        '/api/contact/admin/resend',
        { id },
        { skipErrorHandler: true },
      );
      if (!response.data?.success) {
        showError(response.data?.message || t('通知发送失败'));
        return;
      }
      showSuccess(response.data.message || t('通知已发送'));
      if (detail?.id === id) await openDetail(id);
      await load(activePage, pageSize, filters);
    } catch (error) {
      showError(error?.response?.data?.message || t('通知发送失败'));
    } finally {
      setResendingId(0);
    }
  };

  return {
    t,
    items,
    loading,
    activePage,
    pageSize,
    total,
    filters,
    detail,
    detailVisible,
    detailLoading,
    saving,
    resendingId,
    setDetailVisible,
    search,
    reset,
    openDetail,
    saveDetail,
    resend,
    handlePageChange: (page) => {
      setActivePage(page);
      load(page, pageSize, filters);
    },
    handlePageSizeChange: (size) => {
      setPageSize(size);
      setActivePage(1);
      load(1, size, filters);
    },
    refresh: () => load(activePage, pageSize, filters),
  };
}
