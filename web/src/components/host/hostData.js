/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Feeds real backend data into the mounted prototype pages. The prototype
 * renderers stay untouched; this module only swaps their demo datasets for
 * API responses and no-ops wherever an endpoint is unavailable or the user
 * is not signed in.
 */

import DOMPurify from 'dompurify';
import { API } from '../../helpers/apiClient';
import {
  QUOTA_PER_DOLLAR,
  money,
  esc,
  categoryOf,
  vendorOf,
  channelPriceOf,
  RANK_PERIODS,
  RANK_CATEGORIES,
} from './hostMath';
import { setRegionState } from './hostUI';

const requestVersions = { market: 0, rank: 0, summary: 0, logs: 0 };
const DEFAULT_RETRY_LIMIT = 8;
const RETRY_BASE_MS = 700;
const RETRY_MAX_MS = 15000;

function beginRequest(name) {
  requestVersions[name] += 1;
  return requestVersions[name];
}

function isLatestRequest(name, version) {
  return requestVersions[name] === version;
}

function setHtml(element, html) {
  if (element) element.innerHTML = DOMPurify.sanitize(html);
}

// <tr> fragments are dropped when parsed outside a table context, so table
// bodies are sanitized as a full table and only their rows are adopted.
export function setRows(tbody, rowsHtml) {
  if (!tbody) return;
  const clean = DOMPurify.sanitize(`<table><tbody>${rowsHtml}</tbody></table>`);
  const doc = new DOMParser().parseFromString(clean, 'text/html');
  tbody.replaceChildren(...doc.querySelectorAll('tbody tr'));
}

function responseStatus(error) {
  return Number(error?.response?.status || error?.status || 0);
}

export function withApiKeyPrefix(key) {
  const value = String(key || '');
  return value && !value.startsWith('sk-') ? `sk-${value}` : value;
}

export function isFeatureDisabled(error) {
  return (
    responseStatus(error) === 404 &&
    (error?.response?.data?.feature_enabled === false ||
      error?.payload?.feature_enabled === false)
  );
}

function isRetryable(error) {
  const status = responseStatus(error);
  return (
    !status ||
    status === 408 ||
    status === 425 ||
    status === 429 ||
    status >= 500
  );
}

export function getRetryDelay(error, attempt) {
  const retryAfter = error?.response?.headers?.['retry-after'];
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const exponential = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** attempt);
  return Math.round(exponential * (0.75 + Math.random() * 0.5));
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Request aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(done, ms);
    function done() {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', aborted);
      resolve();
    }
    function aborted() {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', aborted);
      reject(new DOMException('Request aborted', 'AbortError'));
    }
    signal?.addEventListener('abort', aborted, { once: true });
  });
}

async function waitForRetry(error, attempt, signal) {
  await wait(getRetryDelay(error, attempt), signal);
  while (document.visibilityState === 'hidden') {
    await new Promise((resolve, reject) => {
      const resumed = () => {
        document.removeEventListener('visibilitychange', resumed);
        signal?.removeEventListener('abort', aborted);
        resolve();
      };
      const aborted = () => {
        document.removeEventListener('visibilitychange', resumed);
        signal?.removeEventListener('abort', aborted);
        reject(new DOMException('Request aborted', 'AbortError'));
      };
      document.addEventListener('visibilitychange', resumed, { once: true });
      signal?.addEventListener('abort', aborted, { once: true });
    });
  }
}

export async function getJson(url, config = {}) {
  const {
    retries = DEFAULT_RETRY_LIMIT,
    signal,
    rawPayload = false,
    ...requestConfig
  } = config;
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await API.get(url, {
        ...requestConfig,
        skipErrorHandler: true,
        signal,
      });
      const payload = response.data;
      if (payload && payload.success === false) {
        const error = new Error(payload.message || 'Request failed');
        error.status = response.status;
        error.payload = payload;
        throw error;
      }
      return rawPayload ? payload : (payload?.data ?? payload);
    } catch (error) {
      if (signal?.aborted || attempt >= retries || !isRetryable(error))
        throw error;
      await waitForRetry(error, attempt, signal);
    }
  }
}

export async function writeJson(method, url, body, config = {}) {
  const response = await API.request({
    method,
    url,
    data: body,
    skipErrorHandler: true,
    ...config,
  });
  const payload = response.data;
  if (payload && payload.success === false) {
    const error = new Error(payload.message || 'Request failed');
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload?.data ?? payload;
}

export function hasHostSession() {
  try {
    return Boolean(localStorage.getItem('user'));
  } catch {
    return false;
  }
}

export function hostErrorMessage(error, fallback = '操作未完成，请稍后重试') {
  const message = error?.payload?.message || error?.response?.data?.message;
  if (message) return message;
  const status = responseStatus(error);
  if (status === 401) return '登录状态已失效，请重新登录';
  if (status === 403) return '当前账号没有执行此操作的权限';
  if (status === 404)
    return isFeatureDisabled(error)
      ? '当前功能未开放'
      : '请求的内容不存在或已下线';
  if (status === 429) return '请求较频繁，正在自动恢复';
  if (status >= 500) return '服务暂不可用，请稍后重试';
  if (error?.response) return fallback;
  return error?.message || fallback;
}

export function syncMarketHeadline() {
  const heading = document.querySelector('#p-market .phead h1');
  if (!heading) return;
  const count = window.__grMarketCount;
  const vendorCount = window.__grMarketVendorCount;
  let zh = false;
  try {
    zh = localStorage.getItem('gr-lang-v5') !== 'en';
  } catch {}
  const countText =
    typeof count === 'undefined'
      ? zh
        ? '模型加载中，'
        : 'Loading models,'
      : count === null
        ? zh
          ? '模型数量未知，'
          : 'Model count unavailable,'
        : zh
          ? `${count} 个模型，`
          : `${count} ${count === 1 ? 'model' : 'models'},`;
  const emphasis = document.createElement('em');
  emphasis.textContent = zh ? '实际付的钱' : 'what you actually pay';
  heading.replaceChildren(
    document.createTextNode(countText),
    document.createElement('br'),
    document.createTextNode(zh ? '标价即你' : 'The listed price is '),
    emphasis,
  );
  const lede = document.querySelector('#p-market .phead .plede');
  if (lede) {
    lede.textContent = zh
      ? '下列模型统一经同一个 OpenAI 兼容接口转发。标价直接读取平台计费配置，不含隐藏倍率；同一模型的多个上游，按最低可用价格优先路由。'
      : 'All models use the same OpenAI-compatible API. Prices come directly from live billing configuration with no hidden multiplier; multiple upstreams for one model prefer the lowest available price.';
  }
  const crumb = document.querySelector('#p-market .phead .crumb');
  if (crumb?.lastChild?.nodeType === Node.TEXT_NODE) {
    crumb.lastChild.nodeValue = zh
      ? '价格透明 · 按量计费'
      : 'Transparent pricing · Pay as you go';
  }
  const meta = document.querySelectorAll('#p-market .phead .pmeta > span');
  if (meta[0]) {
    meta[0].textContent =
      typeof count === 'number'
        ? zh
          ? `${count} 个模型`
          : `${count} models`
        : count === null
          ? zh
            ? '模型数量未知'
            : 'Model count unavailable'
          : zh
            ? '模型加载中'
            : 'Loading models';
  }
  if (meta[1]) {
    meta[1].textContent =
      typeof vendorCount === 'number'
        ? zh
          ? `${vendorCount} 家供应商`
          : `${vendorCount} providers`
        : vendorCount === null
          ? zh
            ? '供应商数量未知'
            : 'Provider count unavailable'
          : zh
            ? '供应商加载中'
            : 'Loading providers';
  }
  if (meta[2])
    meta[2].textContent = zh
      ? '文本 · 图片 · 视频 · 音频 · 嵌入'
      : 'Text · Image · Video · Audio · Embeddings';
  if (meta[3])
    meta[3].textContent = zh
      ? '计费单位 / 百万 token'
      : 'Billing unit / 1M tokens';
}

async function loadMarket() {
  if (!document.getElementById('p-market') || !window.__grMarket) return;
  const version = beginRequest('market');
  window.__grMarket.setData([], undefined, {
    demo: { zh: '加载中', en: 'loading' },
    empty: { zh: '正在加载模型…', en: 'Loading models…' },
    note: {
      zh: '正在读取平台计费配置。',
      en: 'Loading live billing configuration.',
    },
    up: { zh: '供应商加载中', en: 'Loading providers' },
    counts: {},
  });
  window.__grMarketCount = undefined;
  window.__grMarketVendorCount = undefined;
  syncMarketHeadline();
  setRegionState('#mkxCards', 'loading');
  try {
    const payload = await getJson('/api/pricing', { rawPayload: true });
    if (!isLatestRequest('market', version)) return;
    const list = payload?.data;
    const groupRatio = payload?.group_ratio || {};
    if (!Array.isArray(list)) throw new Error('Invalid pricing response');
    const vendors = {};
    const counts = { all: list.length };
    const data = list.map((m) => {
      const vendor = vendorOf(m);
      vendors[vendor.key] = { zh: vendor.name, en: vendor.name };
      const category = categoryOf(m);
      counts[category] = (counts[category] || 0) + 1;
      const { input, output, officialInput, officialOutput } = channelPriceOf(
        m,
        groupRatio,
      );
      const channels = Array.isArray(m.channel_list) ? m.channel_list : [];
      const ttft = channels.reduce((acc, ch) => {
        const v = Number(ch.test_response_time_ms || 0);
        return v > 0 && (acc === 0 || v < acc) ? v : acc;
      }, 0);
      return {
        id: m.model_name,
        name: m.model_name,
        mark: String(m.model_name || '—')
          .slice(0, 2)
          .toUpperCase(),
        vk: vendor.key,
        i: input,
        o: output,
        oi: officialInput,
        oo: officialOutput,
        up: '—',
        ttft: ttft ? String(ttft) : '—',
        ctx: m.context_length || '—',
        st: ttft > 0 ? 'ok' : 'unknown',
        type: category,
        zh: m.description || m.model_name,
        en: m.description_en || m.description || m.model_name,
      };
    });

    window.__grMarket.setData(data, vendors, {
      demo: { zh: '实时数据', en: 'live' },
      empty: {
        zh: '当前没有可展示的模型。',
        en: 'No models are currently available.',
      },
      note: {
        zh: '数据来自平台计费配置：价格为每百万 token 的美元价，折数按实际售价与官方价换算。',
        en: 'Live billing configuration. Prices are USD per million tokens; discounts compare sale and official prices.',
      },
      up: {
        zh: `${Object.keys(vendors).length} 家供应商`,
        en: `${Object.keys(vendors).length} providers`,
      },
      counts,
    });

    window.__grMarketCount = list.length;
    window.__grMarketVendorCount = Object.keys(vendors).length;
    syncMarketHeadline();
  } catch (error) {
    window.__grMarket.setData([], undefined, {
      demo: { zh: '加载失败', en: 'error' },
      empty: {
        zh: '模型加载失败，请刷新后重试。',
        en: 'Could not load models. Refresh to retry.',
      },
      note: {
        zh: hostErrorMessage(error, '计费配置读取失败'),
        en: 'Live pricing is unavailable.',
      },
      up: { zh: '供应商未知', en: 'Providers unavailable' },
      counts: {},
    });
    window.__grMarketCount = null;
    window.__grMarketVendorCount = null;
    syncMarketHeadline();
  } finally {
    if (isLatestRequest('market', version))
      setRegionState('#mkxCards', 'ready');
  }
}

// ---- rankings ----------------------------------------------------------
const rankState = { period: 'today', category: 'all' };

async function loadRankings() {
  if (!document.getElementById('p-rank')) return;
  const version = beginRequest('rank');
  const tbody = document.querySelector('#p-rank .tbl tbody');
  setRows(
    tbody,
    '<tr><td colspan="7" style="padding:22px 0;color:var(--muted)">正在加载排行榜…</td></tr>',
  );
  setRegionState('#p-rank .dash-grid .panel:first-child .panel-b', 'loading');
  setRegionState('#p-rank .dash-grid .panel:last-child .panel-b', 'loading');
  try {
    const data = await getJson(
      `/api/rankings?period=${rankState.period}&category=${rankState.category}`,
    );
    if (!isLatestRequest('rank', version)) return;
    if (!data || !Array.isArray(data.models))
      throw new Error('排行榜响应格式无效');
    const models = data.models;
    const valueHeader = document.querySelector(
      '#p-rank .tbl thead th:nth-child(4)',
    );
    if (valueHeader) valueHeader.textContent = '计费 Token';
    setRows(
      tbody,
      models.length
        ? models
            .slice(0, 20)
            .map((m, index) => {
              const rank = Number(m.rank || index + 1);
              const previous = Number(m.previous_rank || 0);
              const delta = previous > 0 ? previous - rank : null;
              const badge =
                delta == null
                  ? '<span class="badge">—</span>'
                  : delta > 0
                    ? `<span class="badge ok">↑ ${delta} 位</span>`
                    : delta < 0
                      ? `<span class="badge warn">↓ ${Math.abs(delta)} 位</span>`
                      : '<span class="badge">持平</span>';
              return (
                `<tr><td class="mono">${String(rank).padStart(2, '0')}</td>` +
                `<td>${esc(m.model_name)}<span class="mid">${esc(m.category || '—')}</span></td>` +
                `<td>${esc(m.vendor_name_en || m.vendor || '—')}</td>` +
                `<td class="mono">${Number(m.total_tokens || 0).toLocaleString('en-US')}</td>` +
                '<td class="mono">—</td><td class="mono">—</td>' +
                `<td>${badge}</td></tr>`
              );
            })
            .join('')
        : '<tr><td colspan="7" style="padding:22px 0;color:var(--muted)">该周期暂无调用数据</td></tr>',
    );
    const sharePanel = document.querySelector(
      '#p-rank .dash-grid .panel:first-child .panel-b',
    );
    const shares = data?.vendors || data?.vendor_shares || [];
    if (sharePanel && Array.isArray(shares) && !shares.length) {
      setHtml(sharePanel, '<div class="empty">该周期暂无供应商数据</div>');
    }
    if (sharePanel && Array.isArray(shares) && shares.length) {
      setHtml(
        sharePanel,
        shares
          .slice(0, 5)
          .map(
            (v) =>
              `<div><div class="side-row" style="border:0;padding:0"><span>${esc(v.vendor_name_en || v.vendor || v.name)}</span><b>${Number(v.share || 0).toFixed(1)}%</b></div>` +
              `<div class="bar" style="height:2px;background:var(--line);position:relative;margin-top:7px"><i style="position:absolute;inset:0 auto 0 0;width:${Math.min(100, Number(v.share || 0))}%;background:var(--navy)"></i></div></div>`,
          )
          .join(''),
      );
    }
    const moversPanel = document.querySelector(
      '#p-rank .dash-grid .panel:last-child .panel-b',
    );
    const movers = [...(data?.top_movers || []), ...(data?.top_droppers || [])];
    if (moversPanel && !movers.length) {
      setHtml(moversPanel, '<div class="empty">该周期暂无排名变动</div>');
    }
    if (moversPanel && movers.length) {
      const rows = movers
        .slice(0, 4)
        .map((m) => {
          const rawDelta = m.rank_delta ?? m.delta;
          const delta = rawDelta == null ? null : Number(rawDelta);
          const arrow =
            delta == null ? '·' : delta > 0 ? '↑' : delta < 0 ? '↓' : '·';
          const label =
            delta == null ? '—' : `${delta > 0 ? '+' : ''}${delta} 位`;
          return `<div class="side-row"><span>${arrow} ${esc(m.model_name)}</span><b>${label}</b></div>`;
        })
        .join('');
      setHtml(
        moversPanel,
        rows +
          '<div class="note">排名只反映平台内调用结构，不代表模型能力的绝对高低。</div>',
      );
    }
    const demoTag = document.querySelector(
      '#p-rank .phead .pmeta > span:first-child',
    );
    if (demoTag) demoTag.textContent = '实时数据';
  } catch (error) {
    setRows(
      tbody,
      `<tr><td colspan="7" style="padding:22px 0;color:var(--muted)">排行榜加载失败：${esc(hostErrorMessage(error, '请稍后重试'))}</td></tr>`,
    );
    setHtml(
      document.querySelector('#p-rank .dash-grid .panel:first-child .panel-b'),
      '<div class="empty">供应商数据加载失败</div>',
    );
    setHtml(
      document.querySelector('#p-rank .dash-grid .panel:last-child .panel-b'),
      '<div class="empty">排名变动加载失败</div>',
    );
    const demoTag = document.querySelector(
      '#p-rank .phead .pmeta > span:first-child',
    );
    if (demoTag) demoTag.textContent = '加载失败';
  } finally {
    if (isLatestRequest('rank', version)) {
      setRegionState('#p-rank .dash-grid .panel:first-child .panel-b', 'ready');
      setRegionState('#p-rank .dash-grid .panel:last-child .panel-b', 'ready');
    }
  }
}

function bindRankTabs() {
  const periodGroup = document.querySelector('#p-rank [data-group="rk"]');
  const categoryGroup = document.querySelector('#p-rank [data-group="rk2"]');
  periodGroup?.querySelectorAll('button').forEach((button, index) => {
    if (button.dataset.grBound) return;
    button.dataset.grBound = 'true';
    button.removeAttribute('data-toast');
    button.addEventListener('click', () => {
      rankState.period = RANK_PERIODS[index] || 'today';
      loadRankings();
    });
  });
  categoryGroup?.querySelectorAll('button').forEach((button, index) => {
    if (button.dataset.grBound) return;
    button.dataset.grBound = 'true';
    button.removeAttribute('data-toast');
    button.addEventListener('click', () => {
      rankState.category = RANK_CATEGORIES[index] || 'all';
      loadRankings();
    });
  });
}

// ---- user console ------------------------------------------------------
function setText(selector, value) {
  const el = document.querySelector(selector);
  if (el && value != null) el.textContent = value;
}

export async function loadConsoleSummary(options = {}) {
  const version = beginRequest('summary');
  const cachedUser = options.user;
  const self =
    cachedUser?.id != null && cachedUser?.quota != null
      ? cachedUser
      : await getJson('/api/user/self');
  if (!isLatestRequest('summary', version) || !self) return;
  setText('#cs-dashboard .kcards .kcard:nth-child(1) .v', money(self.quota));
  setText(
    '#cs-dashboard .kcards .kcard:nth-child(2) .v',
    money(self.used_quota),
  );
  setText('#cs-dashboard .kcards .kcard:nth-child(3) .v', '—');
  setText(
    '#cs-dashboard .kcards .kcard:nth-child(3) .s',
    '今日消耗请求',
  );
  setText('#cs-topup .cn-card:nth-child(1) .v', money(self.quota));
  setText('#cs-topup .cn-card:nth-child(2) .v', money(self.used_quota));
  setText('#cs-topup .cn-card:nth-child(3) .v', '—');
  setText('#cs-topup .cn-card:nth-child(3) .s', '今日消耗请求');
  setText('#cs-personal .st-h', self.username || '—');
  setText(
    '#cs-personal .st-ava span',
    String(self.username || 'U')
      .slice(0, 1)
      .toUpperCase(),
  );
  setText('#cs-personal .st-hero-sub .mono', `ID ${self.id}`);
  setText('#cs-personal .st-bal b', money(self.quota));
  const bindingValues = document.querySelectorAll(
    '#cs-personal .st-tile .st-tl .mono',
  );
  if (bindingValues[0]) bindingValues[0].textContent = self.email || '未绑定';
  if (bindingValues[1]) bindingValues[1].textContent = self.phone || '未绑定';
  const trialBalance = document.querySelector('#p-trial .tr-cost');
  if (trialBalance) {
    const cost = '以实际用量为准';
    trialBalance.replaceChildren();
    trialBalance.append('费用 ');
    const costElement = document.createElement('b');
    costElement.id = 't16Cost';
    costElement.textContent = cost;
    trialBalance.append(costElement, ` · 余额 ${money(self.quota)}`);
  }
  const drawerRows = document.querySelectorAll('#trDrawer .side-row');
  if (drawerRows[0]) {
    const value = drawerRows[0].querySelector('b');
    if (value) value.textContent = '以实际用量为准';
  }
  if (drawerRows[1]) {
    const value = drawerRows[1].querySelector('b');
    if (value) value.textContent = money(self.quota);
  }
  const trialNote = document.querySelector('#p-trial > .wrap > .note');
  if (trialNote)
    trialNote.textContent =
      '真实请求将按当前账号计费；结果与用量以实际返回为准。';

  const includeActivity = options.includeActivity !== false;
  const { stat, requestCount, now, dayStart } = await fetchTodayActivity();
  if (!isLatestRequest('summary', version)) return;
  const requestText =
    requestCount == null ? '—' : Number(requestCount).toLocaleString('en-US');
  setText('#cs-dashboard .kcards .kcard:nth-child(3) .v', requestText);
  setText('#cs-topup .cn-card:nth-child(3) .v', requestText);
  applyLogStatCards(stat, requestText);
  if (stat) {
    const dashboardCards = document.querySelectorAll('#cs-dashboard .cn-card');
    dashboardCards.forEach((card) => {
      const title = card.querySelector('.t')?.textContent;
      if (title === '性能指标') {
        const value = card.querySelector('.v');
        const sub = card.querySelector('.s');
        if (value)
          value.textContent =
            stat.rpm == null ? '—' : `${Number(stat.rpm).toFixed(1)} RPM`;
        if (sub)
          sub.textContent =
            stat.tpm == null
              ? '平均 TPM —'
              : `平均 TPM ${Number(stat.tpm).toFixed(1)}`;
      }
    });
  }
  if (!includeActivity) return;
  renderConsumptionMix(stat);

  const trendStart = dayStart - 13 * 86400;
  const days = await getJson(
    `/api/data/self?start_timestamp=${trendStart}&end_timestamp=${now}`,
  ).catch(() => null);
  if (!isLatestRequest('summary', version)) return;
  const rows = Array.isArray(days) ? days : days?.data || days?.items || [];
  if (window.__tbChart) {
    const labels = rows.map((r) => String(r.date || r.Date || '').slice(5));
    const quotaSeries = rows.map(
      (r) => +((r.quota || r.Quota || 0) / QUOTA_PER_DOLLAR).toFixed(2),
    );
    const tokenSeries = rows.map(
      (r) => +((r.tokens || r.Tokens || r.token || 0) / 1e6 || 0).toFixed(2),
    );
    window.__tbChart.setOption({
      xAxis: { data: labels },
      series: [{ data: tokenSeries }, { data: quotaSeries }],
    });
  }
  const totals = rows.reduce(
    (acc, row) => {
      acc.tokens += Number(row.tokens || row.Tokens || row.token || 0);
      acc.quota += Number(row.quota || row.Quota || 0);
      return acc;
    },
    { tokens: 0, quota: 0 },
  );
  document.querySelectorAll('#cs-dashboard .cn-card').forEach((card) => {
    const title = card.querySelector('.t')?.textContent;
    if (['调用次数分布', '调用次数排行', 'Uptime'].includes(title)) {
      // 这些统计需要后端新增聚合/监控接口，先隐藏避免展示假数据。
      card.remove();
      return;
    }
    const sub = card.querySelector('.s');
    if (title === '密钥管理' && sub)
      sub.textContent = '请在密钥管理页查看实时状态';
    if (title === '调用记录' && sub)
      sub.textContent = '当前接口未提供今日调用次数';
    if (title === '钱包管理' && sub)
      sub.textContent = `余额 ${money(self.quota)}`;
    if (title === '发票管理' && sub)
      sub.textContent = '可开票金额以发票页实时汇总为准';
    if (title === '资源消耗') {
      const value = card.querySelector('.v');
      const sub = card.querySelector('.s');
      if (value)
        value.textContent =
          days === null ? '—' : `${(totals.tokens / 1e6).toFixed(1)} M`;
      if (sub)
        sub.textContent =
          days === null
            ? '趋势数据暂不可用'
            : `所选周期 token · 额度 ${money(totals.quota)}`;
    }
  });
}

async function fetchTodayActivity() {
  const now = Math.floor(Date.now() / 1000);
  // 『今日』按用户本地时区的零点起算，不用 UTC 日界。
  const local = new Date();
  const dayStart = Math.floor(
    new Date(local.getFullYear(), local.getMonth(), local.getDate()).getTime() /
      1000,
  );
  const [stat, requestCount] = await Promise.all([
    getJson(
      `/api/log/self/stat?type=0&start_timestamp=${dayStart}&end_timestamp=${now}`,
    ).catch(() => null),
    // 请求数用消耗日志的分页总数，无需后端新增统计字段。
    getJson(
      `/api/log/self?type=2&start_timestamp=${dayStart}&end_timestamp=${now}&p=1&page_size=1`,
    )
      .then((data) => Number(data?.total || 0))
      .catch(() => null),
  ]);
  return { stat, requestCount, now, dayStart };
}

function applyLogStatCards(stat, requestText) {
  setText('#cs-log .cn-cards .cn-card:nth-child(1) .v', stat ? money(stat.quota) : '—');
  setText('#cs-log .cn-cards .cn-card:nth-child(2) .v', requestText);
  setText('#cs-log .cn-cards .cn-card:nth-child(2) .s', '今日消耗请求');
  setText(
    '#cs-log .cn-cards .cn-card:nth-child(3) .v',
    stat?.rpm == null ? '—' : Number(stat.rpm).toFixed(1),
  );
  setText(
    '#cs-log .cn-cards .cn-card:nth-child(4) .v',
    stat?.tpm == null ? '—' : Number(stat.tpm).toFixed(1),
  );
}

export async function loadConsoleLogStats() {
  const { stat, requestCount } = await fetchTodayActivity();
  const requestText =
    requestCount == null ? '—' : Number(requestCount).toLocaleString('en-US');
  applyLogStatCards(stat, requestText);
}

function renderConsumptionMix(stat) {
  const distribution = document.querySelector(
    '#cs-dashboard .dash-grid .panel:nth-child(2) .panel-b',
  );
  if (!distribution) return;
  if (!stat) {
    distribution.textContent = '消耗分布暂不可用';
    return;
  }
  const parts = [
    ['文本对话', Number(stat.text_display_amount || 0), 'var(--navy)'],
    ['图片生成', Number(stat.image_display_amount || 0), 'var(--navy2)'],
    ['视频生成', Number(stat.video_display_amount || 0), 'var(--ink2)'],
  ];
  const total = parts.reduce((acc, part) => acc + part[1], 0);
  if (total <= 0) {
    distribution.textContent = '今日暂无消耗记录';
    return;
  }
  setHtml(
    distribution,
    parts
      .filter((part) => part[1] > 0)
      .map(([label, amount, color]) => {
        const share = (amount / total) * 100;
        return `<div><div class="side-row" style="border:0;padding:0"><span>${label} · $${amount.toFixed(2)}</span><b>${share.toFixed(1)}%</b></div>`
          + `<div class="bar" style="height:2px;background:var(--line);position:relative;margin-top:7px"><i style="position:absolute;inset:0 auto 0 0;width:${Math.min(100, share)}%;background:${color}"></i></div></div>`;
      })
      .join(''),
  );
}

function normalizeDashboard() {
  const root = document.getElementById('cs-dashboard');
  if (!root) return;
  root.querySelectorAll('.cn-card').forEach((card) => {
    const title = card.querySelector('.t')?.textContent;
    if (title === '大模型部署定制服务') {
      const button = card.querySelector('button');
      if (button && !button.dataset.grBound) {
        button.dataset.grBound = 'true';
        button.removeAttribute('data-toast');
        button.textContent = '联系我们';
        button.addEventListener('click', () => {
          if (window.GR_goPath) window.GR_goPath('/contact');
          else window.location.assign('/contact');
        });
      }
    }
    if (title === '常见问答' && !card.dataset.grBound) {
      card.dataset.grBound = 'true';
      card.style.cursor = 'pointer';
      const sub = card.querySelector('.s');
      if (sub) sub.textContent = '点击查看接入与计费文档';
      card.addEventListener('click', () => {
        if (window.GR_goPath) window.GR_goPath('/docs');
        else window.location.assign('/docs');
      });
    }
  });
}

export async function loadConsoleTokens(params = {}) {
  const tbody = document.querySelector('#cs-token .tbl tbody');
  if (!tbody) return;
  const page = Math.max(1, Number(params.page || 1));
  const pageSize = 20;
  setRows(
    tbody,
    '<tr><td colspan="10" style="padding:22px 0;color:var(--muted)">正在加载密钥…</td></tr>',
  );
  const data = await getJson(`/api/token/?p=${page}&page_size=${pageSize}`);
  const items = data?.items || data || [];
  if (!Array.isArray(items)) throw new Error('密钥响应格式无效');
  window.__grConsoleTokenPage = {
    page,
    pageSize,
    total: Number(data?.total || items.length || 0),
  };
  setRows(
    tbody,
    items.length
      ? items
          .map((t) => {
            const enabled = t.status === 1;
            const expired =
              t.expired_time &&
              t.expired_time > 0 &&
              t.expired_time * 1000 < Date.now();
            const status = enabled
              ? '<span class="dot"></span>启用'
              : '<span class="dot w"></span>禁用';
            const quota = t.unlimited_quota
              ? '无限额度'
              : money(t.remain_quota);
            const expiry =
              !t.expired_time || t.expired_time <= 0
                ? '永不'
                : expired
                  ? '已过期'
                  : new Date(t.expired_time * 1000).toLocaleDateString('zh-CN');
            const created = t.created_time
              ? new Date(t.created_time * 1000).toLocaleDateString('zh-CN')
              : '—';
            return (
              `<tr><td>${esc(t.name)}</td><td>${status}</td>` +
              `<td><button type="button" class="mono gr-token-key" data-token-copy="${t.id}" title="点击复制完整密钥" aria-label="复制 ${esc(t.name)} 的完整密钥" style="border:0;background:none;padding:0;color:inherit;cursor:pointer;text-align:left;white-space:nowrap">sk-••••••••${esc(String(t.key || '').slice(-4))}</button></td>` +
              `<td>${quota}</td><td>${esc(t.group || 'default')}</td>` +
              `<td>${t.model_limits_enabled ? '限制模型' : '继承分组'}</td>` +
              `<td>${t.subnet ? '网段限制' : '无限制'}</td>` +
              `<td class="mono">${expiry}</td><td class="mono">${created}</td>` +
              `<td><button class="chip" data-token-edit="${t.id}">编辑</button>` +
              `<button class="chip" data-token-toggle="${t.id}">${enabled ? '停用' : '启用'}</button>` +
              `<button class="chip" data-token-delete="${t.id}">删除</button></td></tr>`
            );
          })
          .join('')
      : '<tr><td colspan="10" style="padding:22px 0;color:var(--muted)">暂无密钥</td></tr>',
  );
  return items;
}

export async function loadConsoleLogs(params = {}) {
  const version = beginRequest('logs');
  const query = new URLSearchParams({
    p: String(params.page || 1),
    page_size: '20',
    type: String(params.type || 0),
  });
  for (const key of [
    'start_timestamp',
    'end_timestamp',
    'token_name',
    'model_name',
    'group',
    'request_id',
  ]) {
    if (params[key] != null && String(params[key]).trim())
      query.set(key, String(params[key]).trim());
  }
  const tbody = document.querySelector('#cs-log .tbl tbody');
  setRows(
    tbody,
    '<tr><td colspan="10" style="padding:22px 0;color:var(--muted)">正在加载调用记录…</td></tr>',
  );
  const data = await getJson(`/api/log/self?${query}`);
  if (!isLatestRequest('logs', version)) return;
  const items = data?.items || [];
  window.__grConsoleLogs = items;
  const logSelects = document.querySelectorAll('#cs-log .cn-bar select');
  const updateFilterOptions = (select, label, values, selected) => {
    if (!select) return;
    select.replaceChildren(new Option(label, ''));
    [...new Set(values.filter(Boolean))].forEach((value) =>
      select.add(new Option(value, value)),
    );
    if ([...select.options].some((option) => option.value === selected))
      select.value = selected;
  };
  updateFilterOptions(
    logSelects[1],
    '全部模型',
    items.map((item) => item.model_name),
    params.model_name || logSelects[1]?.value,
  );
  updateFilterOptions(
    logSelects[2],
    '全部分组',
    items.map((item) => item.group),
    params.group || logSelects[2]?.value,
  );
  setRows(
    tbody,
    items.length
      ? items
          .map((l) => {
            const time = new Date(l.created_at * 1000).toLocaleTimeString(
              'zh-CN',
              {
                hour12: false,
              },
            );
            const type = l.type === 1 ? '充值' : '消耗';
            return (
              `<tr><td class="mono">${time}</td><td>${type}</td>` +
              `<td>${esc(l.token_name || '—')}</td><td>${esc(l.group || 'default')}</td>` +
              `<td>${esc(l.model_name || '—')}</td>` +
              `<td class="mono">${l.use_time ? l.use_time + ' s' : '—'}</td>` +
              `<td class="mono">${Number(l.prompt_tokens || 0).toLocaleString('en-US')}</td>` +
              `<td class="mono">${Number(l.completion_tokens || 0).toLocaleString('en-US')}</td>` +
              `<td class="mono">${money(l.quota)}</td>` +
              `<td><button class="chip" data-log-detail="${items.indexOf(l)}">查看</button></td></tr>`
            );
          })
          .join('')
      : '<tr><td colspan="10" style="padding:22px 0;color:var(--muted)">暂无调用记录</td></tr>',
  );
  const total = data?.total || 0;
  const note = document.querySelector(
    '#cs-log .panel-b .note span:first-child',
  );
  if (note) note.textContent = `总计 ${total} 条 · 每页 20 条`;
  const pageLabel = document.querySelector('#cs-log .panel-b .note span.mono');
  if (pageLabel) {
    pageLabel.textContent = `第 ${Number(params.page || 1)} / ${Math.max(1, Math.ceil(total / 20))} 页`;
  }
  window.__grConsoleLogPage = { page: Number(params.page || 1), total };
}

export function initHostData(
  route = window.GR_currentRoute,
  currentUser = null,
) {
  if (!route) return;
  if (route.page === 'market') loadMarket();
  if (route.page === 'rank') {
    bindRankTabs();
    loadRankings();
  }
  if (route.page !== 'console' || !hasHostSession()) return;
  const needsSummary = ['dashboard', 'topup', 'personal'].includes(route.sub);
  if (route.sub === 'dashboard') {
    normalizeDashboard();
    setRegionState('#cs-dashboard', 'loading');
  }
  if (route.sub === 'topup') setRegionState('#cs-topup .cn-cards', 'loading');
  if (needsSummary) {
    const summaryVersion = requestVersions.summary + 1;
    const summary = loadConsoleSummary({
      user: currentUser,
      includeActivity: route.sub === 'dashboard',
    });
    summary
      .then(() => {
        if (!isLatestRequest('summary', summaryVersion)) return;
        if (route.sub === 'dashboard') setRegionState('#cs-dashboard', 'ready');
        if (route.sub === 'topup')
          setRegionState('#cs-topup .cn-cards', 'ready');
      })
      .catch((error) => {
        if (!isLatestRequest('summary', summaryVersion)) return;
        console.error('[gemrouter-host] account summary unavailable', error);
        const target =
          route.sub === 'dashboard' ? '#cs-dashboard' : '#cs-topup .cn-cards';
        if (route.sub !== 'personal')
          setRegionState(target, 'unavailable', '账户数据暂不可用');
      });
  }
  if (route.sub === 'log') {
    setRegionState('#cs-log .cn-cards', 'loading');
    loadConsoleLogStats().catch((error) => {
      console.error('[gemrouter-host] log stats unavailable', error);
    });
    loadConsoleLogs()
      .then(() => {
        setRegionState('#cs-log .cn-cards', 'ready');
      })
      .catch((error) => {
        console.error('[gemrouter-host] logs unavailable', error);
        const tbody = document.querySelector('#cs-log .tbl tbody');
        setRows(tbody, '<tr><td colspan="10">调用记录暂不可用</td></tr>');
        setRegionState('#cs-log .cn-cards', 'unavailable', '调用统计暂不可用');
      });
  }
}
