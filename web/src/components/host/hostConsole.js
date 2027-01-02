/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * User-console operations backed by the existing token, log and task APIs.
 */

import DOMPurify from 'dompurify';
import { API } from '../../helpers/apiClient';
import { copy } from '../../helpers/utils';
import {
  getJson,
  writeJson,
  hostErrorMessage,
  withApiKeyPrefix,
  hasHostSession,
  setRows,
  loadConsoleTokens,
  loadConsoleLogs,
} from './hostData';
import { money, esc } from './hostMath';
import { runHostAction } from './hostUI';

function notify(message) {
  if (window.grToast) window.grToast(String(message));
}

function modal(title, content, actions = []) {
  const mask = document.createElement('div');
  mask.className = 'pm-mask open gr-operation-modal';
  mask.style.zIndex = '240';
  const dialog = document.createElement('div');
  dialog.className = 'pm-dlg';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  const heading = document.createElement('div');
  heading.className = 'pm-head';
  const titleElement = document.createElement('h3');
  titleElement.textContent = title;
  const close = document.createElement('button');
  close.className = 'pm-x';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', '关闭');
  heading.append(titleElement, close);
  const body = document.createElement('div');
  body.className = 'form';
  body.style.padding = '18px 0';
  if (typeof content === 'string') {
    body.textContent = content;
  } else if (content) {
    body.appendChild(content);
  }
  const footer = document.createElement('div');
  footer.style.display = 'flex';
  footer.style.justifyContent = 'flex-end';
  footer.style.gap = '10px';
  actions.forEach((action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = action.primary ? 'btn btn-solid' : 'btn';
    button.textContent = action.label;
    button.addEventListener('click', () => action.onClick({ mask, body, button }));
    footer.appendChild(button);
  });
  dialog.append(heading, body, footer);
  mask.appendChild(dialog);
  document.body.appendChild(mask);
  const previousFocus = document.activeElement;
  const closeModal = () => {
    mask.remove();
    document.removeEventListener('keydown', onKey);
    if (previousFocus?.isConnected) previousFocus.focus?.();
  };
  close.addEventListener('click', closeModal);
  mask.addEventListener('click', (event) => {
    if (event.target === mask) closeModal();
  });
  const onKey = (event) => {
    if (event.key === 'Escape' && mask.isConnected) {
      closeModal();
      document.removeEventListener('keydown', onKey);
    }
  };
  document.addEventListener('keydown', onKey);
  setTimeout(() => dialog.querySelector('input,select,textarea,button')?.focus(), 0);
  return { mask, body, close: closeModal };
}

function field(labelText, name, value = '', type = 'text') {
  const label = document.createElement('label');
  label.className = 'ath-fld';
  const caption = document.createElement('span');
  caption.textContent = labelText;
  const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
  if (type !== 'textarea') input.type = type;
  input.name = name;
  input.value = value == null ? '' : String(value);
  label.append(caption, input);
  return { label, input };
}

function tokenForm(token) {
  const form = document.createElement('form');
  form.className = 'form';
  const name = field('密钥名称', 'name', token?.name || '');
  const quota = field(
    '额度（美元，留空表示不限）',
    'quota',
    token?.unlimited_quota ? '' : Number(token?.remain_quota || 0) / 500000,
    'number',
  );
  quota.input.min = '0';
  quota.input.step = '0.01';
  const remainingDays = token?.expired_time > 0
    ? Math.max(0, Math.ceil((token.expired_time * 1000 - Date.now()) / 86400000))
    : 0;
  const days = field('有效天数（0 表示永不过期）', 'days', remainingDays, 'number');
  days.input.min = '0';
  const group = field('分组', 'group', token?.group || 'default');
  form.append(name.label, quota.label, days.label, group.label);
  form.addEventListener('submit', (event) => event.preventDefault());
  return { form, name, quota, days, group };
}

function tokenPayload(token, values) {
  const unlimited = !String(values.quota.input.value).trim();
  const days = Math.max(0, Number(values.days.input.value) || 0);
  return {
    ...(token || {}),
    name: values.name.input.value.trim(),
    remain_quota: unlimited
      ? 0
      : Math.round(Math.max(0, Number(values.quota.input.value) || 0) * 500000),
    unlimited_quota: unlimited,
    expired_time:
      days > 0
        ? Math.floor(Date.now() / 1000) + days * 86400
        : -1,
    group: values.group.input.value.trim() || 'default',
    model_limits_enabled: token?.model_limits_enabled || false,
    model_limits: token?.model_limits || '',
    allow_ips: token?.allow_ips || null,
    cross_group_retry: token?.cross_group_retry || false,
  };
}

export async function copyTokenKey(token) {
  const result = await writeJson('post', `/api/token/${token.id}/key`, {});
  const fullKey = withApiKeyPrefix(result?.key);
  if (!fullKey) throw new Error('未读取到完整密钥');
  if (!(await copy(fullKey))) throw new Error('复制失败，请检查浏览器剪贴板权限');
  return fullKey;
}

function openTokenEditor(token, onSaved) {
  const values = tokenForm(token);
  const result = modal(token ? '编辑密钥' : '新建密钥', values.form, [
    {
      label: token ? '保存' : '创建',
      primary: true,
      onClick: async ({ button }) => {
        if (!values.name.input.value.trim()) {
          notify('请输入密钥名称');
          values.name.input.focus();
          return;
        }
        await runHostAction(button, async () => {
        try {
          const payload = tokenPayload(token, values);
          await writeJson(token ? 'put' : 'post', '/api/token/', payload);
          result.close();
          notify(token ? '密钥已更新' : '密钥已创建');
          await onSaved();
        } catch (error) {
          notify(hostErrorMessage(error, '保存密钥失败'));
        }
        });
      },
    },
  ]);
}

function showLogDetail(item) {
  const pre = document.createElement('pre');
  pre.className = 'docs-code';
  pre.style.whiteSpace = 'pre-wrap';
  pre.style.wordBreak = 'break-word';
  pre.textContent = JSON.stringify(item, null, 2);
  modal('调用详情', pre);
}

function statusBadge(status) {
  const value = String(status || '—');
  const success = /success|succeed|completed|finished/i.test(value);
  const failed = /fail|error|cancel/i.test(value);
  return `<span class="badge${success ? ' ok' : failed ? ' warn' : ''}">${esc(value)}</span>`;
}

function taskLink(rawURL, label = '下载') {
  if (!rawURL) return '—';
  let url;
  try {
    url = new URL(rawURL, window.location.origin);
  } catch {
    return '—';
  }
  if (!['http:', 'https:'].includes(url.protocol)) return '—';
  return `<a class="chip" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function updatePager(rootId, attribute, page, total, pageSize = 50) {
  const root = document.getElementById(rootId);
  if (!root) return;
  let pager = root.querySelector(`.gr-pager[data-pager="${attribute}"]`);
  if (!pager) {
    pager = document.createElement('div');
    pager.className = 'note gr-pager';
    pager.dataset.pager = attribute;
    pager.style.display = 'flex';
    pager.style.alignItems = 'center';
    pager.style.justifyContent = 'flex-end';
    pager.style.gap = '8px';
    root.appendChild(pager);
  }
  const pages = Math.max(1, Math.ceil(Number(total || 0) / pageSize));
  pager.replaceChildren();
  const previous = document.createElement('button');
  previous.className = 'chip';
  previous.type = 'button';
  previous.textContent = '上一页';
  previous.disabled = page <= 1;
  previous.setAttribute(`data-${attribute}`, String(Math.max(1, page - 1)));
  const label = document.createElement('span');
  label.textContent = `第 ${page} / ${pages} 页 · 共 ${Number(total || 0)} 条`;
  const next = document.createElement('button');
  next.className = 'chip';
  next.type = 'button';
  next.textContent = '下一页';
  next.disabled = page >= pages;
  next.setAttribute(`data-${attribute}`, String(Math.min(pages, page + 1)));
  pager.append(previous, label, next);
}

async function loadMidjourney(params = {}) {
  const box = document.querySelector('#cs-midjourney .cn-cards');
  if (!box) return;
  box.innerHTML = '<div class="cn-card">正在加载图片记录…</div>';
  try {
    const page = Math.max(1, Number(params.page || 1));
    const query = new URLSearchParams({ p: String(page), page_size: '50' });
    if (params.mj_id) query.set('mj_id', params.mj_id);
    const now = Math.floor(Date.now() / 1000);
    query.set('start_timestamp', String(params.start_timestamp || now - 7 * 86400));
    query.set('end_timestamp', String(params.end_timestamp || now));
    const data = await getJson(`/api/mj/self?${query}`);
    const items = data?.items || [];
    updatePager('cs-midjourney', 'mj-page', page, data?.total || 0);
    box.innerHTML = DOMPurify.sanitize(items.length
      ? items
          .map((item) => {
            const link = item.image_url || item.video_url;
            return `<article class="cn-card"><div class="t">${esc(item.mj_id || `任务 ${item.id}`)} ${statusBadge(item.status)}</div>`
              + `<div class="v" style="font-size:14px">${esc(item.action || '图片任务')}</div>`
              + `<div class="s">${esc(item.progress || '—')} · ${item.submit_time ? new Date(item.submit_time * 1000).toLocaleString('zh-CN') : '—'}</div>`
              + `<div class="s">${esc(item.prompt || item.prompt_en || '—')}</div>`
              + `<div class="s">${taskLink(link, '查看产物')}</div></article>`;
          })
          .join('')
      : '<div class="cn-card">暂无图片记录</div>');
  } catch (error) {
    console.error('[gemrouter-host] image history unavailable', error);
    box.innerHTML = '<div class="cn-card">图片记录暂不可用</div>';
    throw error;
  }
}

function taskModel(item) {
  return item.properties?.model || item.properties?.model_name || item.model_name || '—';
}

function recentVideoTasks(items) {
  const box = document.querySelector('#cs-video .vd-r');
  if (!box) return;
  box.querySelectorAll('.vd-task').forEach((item) => item.remove());
  const videos = items
    .filter((item) => /video|seedance|veo|kling|sora/i.test(`${item.platform} ${item.action} ${taskModel(item)}`))
    .slice(0, 5);
  videos.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'vd-task';
    const title = document.createElement('div');
    title.className = 'vd-ti';
    const name = document.createElement('b');
    name.textContent = item.task_id || `任务 ${item.id}`;
    const detail = document.createElement('span');
    detail.textContent = `${item.platform || '视频'} · ${item.progress || '—'}`;
    title.append(name, detail);
    const state = document.createElement('em');
    state.textContent = item.status || '—';
    row.append(title, state);
    box.insertBefore(row, box.querySelector('.vd-note'));
  });
}

async function loadTasks(params = {}) {
  const tbody = document.querySelector('#cs-task .tbl tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="9">正在加载任务…</td></tr>';
  try {
    const page = Math.max(1, Number(params.page || 1));
    const query = new URLSearchParams({ p: String(page), page_size: '50' });
    for (const key of ['task_id', 'model_name', 'status', 'platform', 'action', 'start_timestamp', 'end_timestamp']) {
      if (params[key]) query.set(key, params[key]);
    }
    const data = await getJson(`/api/task/self?${query}`);
    const items = data?.items || [];
    updatePager('cs-task', 'task-page', page, data?.total || 0);
    setRows(tbody, items.length
      ? items
          .map((item) => {
            const created = Number(item.created_at || item.submit_time || 0);
            const elapsed = Number(item.finish_time || 0) && Number(item.start_time || 0)
              ? `${item.finish_time - item.start_time} s`
              : '—';
            return `<tr><td class="mono">${created ? new Date(created * 1000).toLocaleString('zh-CN') : '—'}</td>`
              + `<td>${esc(item.action || item.platform || '—')}</td>`
              + `<td class="mono">${esc(item.task_id || item.id)}</td>`
              + `<td>${esc(taskModel(item))}</td><td class="mono">${elapsed}</td>`
              + `<td>${statusBadge(item.status)}</td><td class="mono">${esc(item.progress || '—')}</td>`
              + `<td class="mono">${money(item.quota)}</td><td>${taskLink(item.result_url)}</td></tr>`;
          })
          .join('')
      : '<tr><td colspan="9" style="padding:22px;color:var(--muted)">暂无任务记录</td></tr>');
    recentVideoTasks(items);
  } catch (error) {
    console.error('[gemrouter-host] task history unavailable', error);
    tbody.innerHTML = '<tr><td colspan="9" style="padding:22px;color:var(--muted)">任务记录暂不可用</td></tr>';
    throw error;
  }
}

async function exportLogs(filters) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value != null && String(value).trim()) query.set(key, String(value));
  });
  const response = await API.get(`/api/log/self/export?${query}`, {
    responseType: 'blob',
    skipErrorHandler: true,
  });
  const blob = new Blob([response.data]);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `gemrouter-logs-${Date.now()}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function initVideo(bag) {
  const root = document.getElementById('cs-video');
  const button = document.getElementById('vdGo');
  if (!root || !button) return;
  const selects = root.querySelectorAll('select');
  const model = selects[0];
  const loadModels = async () => {
    if (!hasHostSession()) return;
    model.disabled = true;
    model.setAttribute('aria-busy', 'true');
    model.replaceChildren(new Option('模型加载中…', ''));
    try {
      const data = await getJson('/api/user/models');
      const rows = Array.isArray(data) ? data : data?.items || data?.models || [];
      const names = rows
        .map((item) => (typeof item === 'string' ? item : item.model_name || item.id || item.name))
        .filter((name) => name && /video|seedance|veo|kling|sora|hailuo/i.test(name));
      if (!names.length) {
        model.replaceChildren(new Option('暂无可用视频模型', ''));
        return;
      }
      model.replaceChildren(...names.map((name) => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        return option;
      }));
    } catch (error) {
      console.error('[gemrouter-host] video models unavailable', error);
      model.replaceChildren(new Option('视频模型暂不可用', ''));
      throw error;
    } finally {
      model.disabled = false;
      model.removeAttribute('aria-busy');
    }
  };
  const estimate = root.querySelector('.vd-bar span');
  if (estimate) estimate.textContent = '实际消耗以提交后的任务与账单为准';
  bag.listen(button, 'click', async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (button.disabled) return;
    if (!hasHostSession()) {
      window.GR_authOpen?.('login');
      return;
    }
    const prompt = root.querySelector('textarea')?.value.trim() || '';
    if (!prompt) {
      notify('请输入视频提示词');
      return;
    }
    if (!model?.value) {
      notify('当前账号暂无可用视频模型');
      return;
    }
    await runHostAction(button, async () => {
    try {
      const durationText = selects[1]?.value || '5';
      const duration = Number(durationText.match(/\d+/)?.[0] || 5);
      const ratio = selects[2]?.value || '16:9';
      const resolution = (selects[3]?.value || '1080P').toLowerCase();
      const size = resolution === '720p'
        ? ratio === '9:16' ? '720x1280' : '1280x720'
        : ratio === '9:16' ? '1080x1920' : '1920x1080';
      await writeJson('post', '/api/playground/videos', {
        model: model.value,
        prompt,
        n: 1,
        size,
        duration,
        fps: 24,
        images: [],
        metadata: { duration, resolution, ratio, generate_audio: true },
      });
      notify('视频任务已提交');
      await loadTasks();
    } catch (error) {
      notify(hostErrorMessage(error, '视频任务提交失败'));
    }
    });
  }, true);
  const drop = root.querySelector('.vd-drop');
  bag.listen(drop, 'click', () => notify('当前原型入口暂未开放首帧图上传'), true);
  return loadModels;
}

export function initHostConsole(bag) {
  let tokens = [];
  let logFilters = {};
  let midjourneyFilters = {};
  let taskFilters = {};
  const refreshTokens = async () => {
    tokens = await loadConsoleTokens();
    const select = document.querySelectorAll('#cs-log .cn-bar select')[0];
    if (select) {
      const selected = select.value;
      select.replaceChildren(new Option('全部密钥', ''));
      tokens.forEach((token) => select.add(new Option(token.name, token.name)));
      if ([...select.options].some((option) => option.value === selected)) select.value = selected;
    }
  };
  const loadVideoModels = initVideo(bag);
  const pending = new Map();
  const loadedAt = new Map();
  const activate = (sub) => {
    const loaders = {
      token: refreshTokens,
      midjourney: () => loadMidjourney(),
      task: () => loadTasks(),
      video: () => Promise.all([loadVideoModels?.(), loadTasks()]),
    };
    const loader = loaders[sub];
    if (!loader || pending.has(sub)) return pending.get(sub);
    if (Date.now() - (loadedAt.get(sub) || 0) < 30000) return undefined;
    const request = Promise.resolve().then(loader).then(() => {
      loadedAt.set(sub, Date.now());
    }).catch((error) => {
      console.error(`[gemrouter-host] ${sub} unavailable`, error);
      if (sub === 'token') {
        setRows(
          document.querySelector('#cs-token .tbl tbody'),
          '<tr><td colspan="10">密钥数据暂不可用</td></tr>',
        );
      }
    }).finally(() => pending.delete(sub));
    pending.set(sub, request);
    return request;
  };
  const midjourneyRange = document.querySelector('#cs-midjourney .cn-bar .meta.mono');
  if (midjourneyRange) midjourneyRange.textContent = '近 7 日';
  const taskRange = document.querySelector('#cs-task .cn-bar .meta.mono');
  if (taskRange) taskRange.textContent = '全部时间';

  bag.listen(window, 'click', async (event) => {
    const target = event.target;
    const tokenCreate = target.closest?.('#cs-token button');
    if (tokenCreate && /新建密钥/.test(tokenCreate.textContent)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openTokenEditor(null, refreshTokens);
      return;
    }
    const copyKey = target.closest?.('[data-token-copy]');
    if (copyKey) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const token = tokens.find((item) => String(item.id) === copyKey.dataset.tokenCopy);
      if (!token) return;
      await runHostAction(copyKey, async () => {
        try {
          await copyTokenKey(token);
          notify('完整密钥已复制');
        } catch (error) {
          notify(hostErrorMessage(error, '复制密钥失败'));
        }
      });
      return;
    }
    const edit = target.closest?.('[data-token-edit]');
    if (edit) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const token = tokens.find((item) => String(item.id) === edit.dataset.tokenEdit);
      if (token) openTokenEditor(token, refreshTokens);
      return;
    }
    const toggle = target.closest?.('[data-token-toggle]');
    if (toggle) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const token = tokens.find((item) => String(item.id) === toggle.dataset.tokenToggle);
      if (!token) return;
      await runHostAction(toggle, async () => {
      try {
        await writeJson('put', '/api/token/?status_only=true', {
          id: token.id,
          status: token.status === 1 ? 2 : 1,
        });
        notify(token.status === 1 ? '密钥已停用' : '密钥已启用');
        await refreshTokens();
      } catch (error) {
        notify(hostErrorMessage(error));
      }
      });
      return;
    }
    const remove = target.closest?.('[data-token-delete]');
    if (remove) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const token = tokens.find((item) => String(item.id) === remove.dataset.tokenDelete);
      if (!token) return;
      const confirmation = modal('删除密钥', `确定删除“${token.name}”吗？此操作不可恢复。`, [
        {
          label: '确认删除',
          primary: true,
          onClick: async ({ button }) => {
            await runHostAction(button, async () => {
            try {
              await writeJson('delete', `/api/token/${token.id}`);
              confirmation.close();
              notify('密钥已删除');
              await refreshTokens();
            } catch (error) {
              notify(hostErrorMessage(error));
            }
            });
          },
        },
      ]);
      return;
    }
    const logDetail = target.closest?.('[data-log-detail]');
    if (logDetail) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const item = window.__grConsoleLogs?.[Number(logDetail.dataset.logDetail)];
      if (item) showLogDetail(item);
      return;
    }
    const logAction = target.closest?.('#cs-log .cn-bar button');
    if (logAction) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const label = logAction.textContent.trim();
      if (/导出/.test(label)) {
        await runHostAction(logAction, async () => {
        try {
          await exportLogs(logFilters);
          notify('日志导出已开始');
        } catch (error) {
          notify(hostErrorMessage(error, '日志导出失败'));
        }
        });
        return;
      }
      const root = document.getElementById('cs-log');
      const selects = root.querySelectorAll('.cn-bar select');
      const search = root.querySelector('.cn-bar input');
      if (/重置/.test(label)) {
        selects.forEach((select) => { select.selectedIndex = 0; });
        if (search) search.value = '';
        if (logDate) logDate.value = '';
        logFilters = {};
      } else if (/搜索/.test(label)) {
        logFilters = {
          token_name: selects[0]?.selectedIndex > 0 ? selects[0].value : '',
          model_name: selects[1]?.selectedIndex > 0 ? selects[1].value : '',
          group: selects[2]?.selectedIndex > 0 ? selects[2].value : '',
          request_id: search?.value.trim() || '',
        };
        if (logDate?.value) {
          const start = new Date(`${logDate.value}T00:00:00`);
          logFilters.start_timestamp = String(Math.floor(start.getTime() / 1000));
          logFilters.end_timestamp = String(Math.floor((start.getTime() + 86400000 - 1) / 1000));
        }
      }
      await runHostAction(logAction, async () => {
        try {
          await loadConsoleLogs(logFilters);
        } catch (error) {
          notify(hostErrorMessage(error, '日志读取失败'));
        }
      });
      return;
    }
    const logPage = target.closest?.('[data-log-page]');
    if (logPage) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(logPage, () => loadConsoleLogs({ ...logFilters, page: Number(logPage.dataset.logPage) }));
      return;
    }
    const midjourneyAction = target.closest?.('#cs-midjourney .cn-bar button');
    if (midjourneyAction && /搜索|重置/.test(midjourneyAction.textContent)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const root = document.getElementById('cs-midjourney');
      const input = root.querySelector('.cn-bar input');
      if (/重置/.test(midjourneyAction.textContent) && input) input.value = '';
      midjourneyFilters = { mj_id: input?.value.trim() || '' };
      await runHostAction(midjourneyAction, () => loadMidjourney(midjourneyFilters));
      return;
    }
    const midjourneyPage = target.closest?.('[data-mj-page]');
    if (midjourneyPage) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(midjourneyPage, () => loadMidjourney({
        ...midjourneyFilters,
        page: Number(midjourneyPage.dataset.mjPage),
      }));
      return;
    }
    const taskAction = target.closest?.('#cs-task .cn-bar button');
    if (taskAction && /搜索|重置/.test(taskAction.textContent)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const root = document.getElementById('cs-task');
      const selects = root.querySelectorAll('.cn-bar select');
      const input = root.querySelector('.cn-bar input');
      if (/重置/.test(taskAction.textContent)) {
        selects.forEach((select) => { select.selectedIndex = 0; });
        if (input) input.value = '';
      }
      const statusText = selects[1]?.value || '';
      const status = { 成功: 'SUCCESS', 失败: 'FAILURE', 进行中: 'IN_PROGRESS' }[statusText] || '';
      taskFilters = { task_id: input?.value.trim() || '', status };
      await runHostAction(taskAction, () => loadTasks(taskFilters));
      return;
    }
    const taskPage = target.closest?.('[data-task-page]');
    if (taskPage) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(taskPage, () => loadTasks({
        ...taskFilters,
        page: Number(taskPage.dataset.taskPage),
      }));
      return;
    }
  }, true);

  const logRoot = document.getElementById('cs-log');
  const logDateLabel = logRoot?.querySelector('.cn-bar .meta.mono');
  let logDate = null;
  if (logDateLabel) {
    logDateLabel.textContent = '按日期筛选';
    logDate = document.createElement('input');
    logDate.type = 'date';
    logDate.setAttribute('aria-label', '日志日期');
    logDateLabel.after(logDate);
  }
  const note = logRoot?.querySelector('.panel-b .note');
  if (note && !note.querySelector('[data-log-page]')) {
    const previous = document.createElement('button');
    previous.className = 'chip';
    previous.textContent = '上一页';
    const next = document.createElement('button');
    next.className = 'chip';
    next.textContent = '下一页';
    const update = () => {
      const state = window.__grConsoleLogPage || { page: 1, total: 0 };
      const pages = Math.max(1, Math.ceil(state.total / 20));
      previous.dataset.logPage = String(Math.max(1, state.page - 1));
      next.dataset.logPage = String(Math.min(pages, state.page + 1));
      previous.disabled = state.page <= 1;
      next.disabled = state.page >= pages;
    };
    previous.addEventListener('click', update);
    next.addEventListener('click', update);
    note.append(previous, next);
    const observer = new MutationObserver(update);
    observer.observe(note, { childList: true, subtree: true, characterData: true });
    bag.listeners.push(() => observer.disconnect());
    update();
  }
  return { activate };
}
