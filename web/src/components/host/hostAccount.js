/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Wallet, invoice, account-security and routing adapters for the prototype.
 */

import { API } from '../../helpers/apiClient';
import {
  getJson,
  writeJson,
  hasHostSession,
  hostErrorMessage,
  setRows,
  loadConsoleSummary,
  isFeatureDisabled,
} from './hostData';
import { esc } from './hostMath';
import { runHostAction, setRegionState } from './hostUI';
import { normalizeHostLanguage } from './hostI18n';
import { mountConsolePasswordFields } from './hostMarkupSafety';
import {
  onGitHubOAuthClicked,
  onDiscordOAuthClicked,
  onOIDCClicked,
  onLinuxDOOAuthClicked,
  mergeSelfResponseIntoLocalUser,
} from '../../helpers';

function notify(message) {
  if (window.grToast) window.grToast(String(message));
}

function clone(element) {
  if (!element) return null;
  const result = element.cloneNode(true);
  element.replaceWith(result);
  return result;
}

function makeField(label, name, value = '', type = 'text') {
  const wrapper = document.createElement('label');
  wrapper.className = 'ath-fld';
  const caption = document.createElement('span');
  caption.textContent = label;
  const input = document.createElement('input');
  input.type = type;
  input.name = name;
  input.value = value == null ? '' : String(value);
  wrapper.append(caption, input);
  return { wrapper, input };
}

function accountModal(title) {
  const mask = document.createElement('div');
  mask.className = 'pm-mask open gr-account-modal';
  mask.style.zIndex = '240';
  const dialog = document.createElement('div');
  dialog.className = 'pm-dlg';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  const head = document.createElement('div');
  head.className = 'pm-head';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const close = document.createElement('button');
  close.className = 'pm-x';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', '关闭');
  head.append(heading, close);
  const body = document.createElement('div');
  body.className = 'form';
  body.style.padding = '18px 0';
  const footer = document.createElement('div');
  footer.style.display = 'flex';
  footer.style.justifyContent = 'flex-end';
  footer.style.gap = '10px';
  dialog.append(head, body, footer);
  mask.appendChild(dialog);
  document.body.appendChild(mask);
  const previousFocus = document.activeElement;
  const onKey = (event) => {
    if (event.key === 'Escape') closeModal();
  };
  const closeModal = () => {
    mask.remove();
    document.removeEventListener('keydown', onKey);
    if (previousFocus?.isConnected) previousFocus.focus?.();
  };
  close.addEventListener('click', closeModal);
  mask.addEventListener('click', (event) => {
    if (event.target === mask) closeModal();
  });
  document.addEventListener('keydown', onKey);
  setTimeout(() => dialog.querySelector('input,button')?.focus(), 0);
  return { mask, dialog, body, footer, close: closeModal };
}

function actionButton(label, primary, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = primary ? 'btn btn-solid' : 'btn';
  button.textContent = label;
  button.addEventListener('click', async () => {
    await runHostAction(button, async () => {
      try {
        await handler(button);
      } catch (error) {
        notify(hostErrorMessage(error));
      }
    });
  });
  return button;
}

function textBlock(text, className = 'note') {
  const element = document.createElement('div');
  element.className = className;
  element.textContent = text;
  return element;
}

function showDetails(title, value) {
  const view = accountModal(title);
  const pre = document.createElement('pre');
  pre.className = 'docs-code';
  pre.style.whiteSpace = 'pre-wrap';
  pre.style.wordBreak = 'break-word';
  pre.textContent = JSON.stringify(value, null, 2);
  view.body.appendChild(pre);
}

function parseAmount(selector) {
  const raw = document.querySelector(selector)?.textContent || '';
  const value = Number(raw.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(value) ? value : 0;
}

// 金额型支付渠道：报价与下单接口均已存在于后端，前端按 topup/info 开关渲染。
const TOPUP_CHANNELS = [
  {
    key: 'stripe',
    label: 'Stripe（银行卡 / Apple Pay）',
    enabled: (info) => info?.enable_stripe_topup,
    quote: '/api/user/stripe/amount',
    pay: '/api/user/stripe/pay',
    payload: (amount) => ({ amount, payment_method: 'stripe' }),
  },
  {
    key: 'epay',
    label: '在线支付（支付宝 / 微信）',
    enabled: (info) => info?.enable_online_topup,
    quote: '/api/user/amount',
    pay: '/api/user/pay',
    payload: (amount, method) => ({ amount, payment_method: method || 'alipay' }),
  },
  {
    key: 'antom',
    label: 'Antom 国际支付',
    enabled: (info) => info?.enable_antom_topup,
    quote: '/api/user/antom/amount',
    pay: '/api/user/antom/pay',
    payload: (amount) => ({ amount }),
  },
  {
    key: 'waffo',
    label: 'Waffo 支付',
    enabled: (info) => info?.enable_waffo_topup,
    quote: '/api/user/waffo/amount',
    pay: '/api/user/waffo/pay',
    payload: (amount) => ({ amount }),
  },
];

function normalizeTopupCopy() {
  const root = document.getElementById('cs-topup');
  if (!root) return;
  // 保留定价页同款卡片结构，但原型估算值（约 X 张、固定赠送比例）全部改为实时报价。
  root.querySelectorAll('.pcard').forEach((card) => {
    const get = card.querySelector('.pc-get');
    if (get) get.textContent = '实得金额以实时报价为准';
    const list = card.querySelector('.pc-list');
    if (list) {
      list.replaceChildren();
      const item = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = '实时报价计算中…';
      item.appendChild(span);
      list.appendChild(item);
    }
  });
  root.querySelectorAll('.pc-tag').forEach((tag) => {
    if (/赠/.test(tag.textContent)) {
      const cleaned = tag.textContent.replace(/[·\s]*赠\s*\d+%/g, '').trim();
      tag.textContent = cleaned || '套餐';
    }
  });
  root.querySelectorAll('.pr-lad .lad-i').forEach((item) => {
    item.querySelector('em')?.remove();
    const small = item.querySelector('small');
    if (small) small.textContent = '实时报价';
  });
  const foot = root.querySelector('.pr-foot');
  if (foot) {
    foot.textContent = '主要模型按量计费、不自动扣款、余额不清零；套餐与赠送以后端实时报价为准。';
  }
  const ladderNote = root.querySelector('.lad-note');
  if (ladderNote) ladderNote.textContent = '快捷金额仅用于选择充值数额，实际赠送与到账以支付前报价为准。';
}

function planRow(label, value) {
  const item = document.createElement('li');
  const span = document.createElement('span');
  span.textContent = label;
  const bold = document.createElement('b');
  bold.textContent = value;
  item.append(span, bold);
  return item;
}

function renderPlanQuote(card, quote, modelCount) {
  const plan = card.getAttribute('data-plan');
  const get = card.querySelector('.pc-get');
  if (get) get.textContent = `实得 $${quote.credit.toFixed(2)} 余额`;
  const list = card.querySelector('.pc-list');
  if (list) {
    list.replaceChildren(
      planRow('到账余额', `$${quote.credit.toFixed(2)}`),
      planRow('优惠（含倍率）', quote.bonus > 0 ? `+$${quote.bonus.toFixed(2)}` : '—'),
      planRow('模型权限', modelCount ? `全部 ${modelCount} 个模型` : '全部模型'),
      plan === 'group'
        ? planRow('对公与开票', '支持对公 · 合并开票')
        : planRow('计费方式', '按 token 结算'),
    );
  }
  const tag = card.querySelector('.pc-tag');
  if (tag && quote.bonus > 0 && quote.payAmount > 0) {
    const rate = Math.round((quote.bonus / Math.max(quote.payAmount, 0.01)) * 100);
    if (rate > 0 && rate <= 100) {
      const prefix = plan === 'main' ? '最受欢迎 · ' : plan === 'group' ? '对公 · ' : '';
      tag.textContent = `${prefix}优惠 ${rate}%`;
    }
  }
}

async function quoteChannel(channel, amount) {
  const quote = await writeJson('post', channel.quote, { amount });
  return {
    credit: Number(quote?.quota_to_add || 0) / 500000,
    payAmount: Number(quote?.pay_amount ?? amount),
    currency: quote?.pay_currency || 'USD',
    bonus:
      Number(quote?.quota_to_add || 0) / 500000 -
      Number(quote?.charged_usd ?? amount),
  };
}

async function requestChannelPay(channel, amount, epayMethod) {
  const response = await API.post(channel.pay, channel.payload(amount, epayMethod), {
    skipErrorHandler: true,
  });
  const payload = response.data;
  if (!payload || payload.success === false) {
    throw new Error(payload?.data || payload?.message || '支付发起失败');
  }
  const checkout =
    payload?.url || payload?.data?.pay_link || payload?.data?.payment_url;
  if (!checkout) throw new Error('支付接口未返回收银台地址');
  const url = new URL(checkout, window.location.origin);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('收银台地址无效');
  return url.href;
}

function initWallet(bag, onAccountChanged) {
  const pay = clone(document.getElementById('pmGo'));
  if (!pay) return;
  normalizeTopupCopy();
  const mask = document.getElementById('pmMask');
  const channelSelect = document.createElement('select');
  channelSelect.id = 'grPayChannel';
  channelSelect.setAttribute('aria-label', '支付方式');
  const epaySelect = document.createElement('select');
  epaySelect.id = 'grEpayMethod';
  epaySelect.setAttribute('aria-label', '在线支付方式');
  epaySelect.style.display = 'none';
  const methodRow = document.createElement('div');
  methodRow.className = 'pm-methods';
  methodRow.style.display = 'grid';
  methodRow.style.gap = '8px';
  methodRow.style.margin = '10px 0';
  const methodLabel = textBlock('支付方式', 'note');
  methodRow.append(methodLabel, channelSelect, epaySelect);
  pay.before(methodRow);

  let channels = [];
  let quoteSequence = 0;
  const infoPromise = getJson('/api/user/topup/info').catch(() => ({}));
  const currentChannel = () =>
    channels.find((channel) => channel.key === channelSelect.value) || channels[0];

  const applyQuote = (quote) => {
    const bonusElement = document.getElementById('pmBonus');
    const payElement = document.getElementById('pmPay');
    if (bonusElement) {
      bonusElement.textContent = `${quote.bonus >= 0 ? '+' : ''}$${quote.bonus.toFixed(2)}`;
    }
    if (payElement) payElement.textContent = `${quote.payAmount.toFixed(2)} ${quote.currency}`;
    const summary = document.querySelectorAll('#cs-topup .pr-pb-num b');
    if (summary[0]) summary[0].textContent = `${quote.bonus >= 0 ? '+' : ''}$${quote.bonus.toFixed(2)}`;
    if (summary[1]) summary[1].textContent = `$${quote.credit.toFixed(2)}`;
    if (summary[2]) summary[2].textContent = `${quote.payAmount.toFixed(2)} ${quote.currency}`;
    const goButton = document.querySelector('#cs-topup .pr-go');
    if (goButton) goButton.textContent = `支付 ${quote.payAmount.toFixed(2)} ${quote.currency} →`;
    const bonusLabel = document.querySelector('#cs-topup .pr-pb-num > div:first-child > span');
    if (bonusLabel) bonusLabel.textContent = '优惠（含分组倍率）';
    const customGet = document.querySelector('#cs-topup .pcus-l .pc-get');
    if (customGet) {
      customGet.textContent = `实得 $${quote.credit.toFixed(2)} 余额 · 优惠 ${quote.bonus >= 0 ? '+' : ''}$${quote.bonus.toFixed(2)}`;
    }
    const activeLadder = document.querySelector('#cs-topup .pr-lad .lad-i.on small');
    if (activeLadder) activeLadder.textContent = `到账 $${quote.credit.toFixed(2)}`;
    const note = mask?.querySelector('.pm-note');
    if (note) note.textContent = '金额以后端实时报价为准；支付完成后由支付回调确认到账';
  };
  const applyQuoteError = () => {
    const bonusElement = document.getElementById('pmBonus');
    if (bonusElement) bonusElement.textContent = '—';
    const note = mask?.querySelector('.pm-note');
    if (note) note.textContent = '报价暂不可用，点击支付时将重新获取后端报价';
  };

  const fillPlanQuotes = async () => {
    const channel = currentChannel();
    const root = document.getElementById('cs-topup');
    if (!channel || !root) return;
    const modelCount = await getJson('/api/user/models')
      .then((data) => (Array.isArray(data) ? data.length : data?.items?.length || data?.models?.length || 0))
      .catch(() => 0);
    const cards = [...root.querySelectorAll('.pcard[data-amount]')]
      .filter((card) => card.getAttribute('data-plan') !== 'custom');
    await Promise.all(cards.map(async (card) => {
      try {
        const quote = await quoteChannel(channel, Number(card.getAttribute('data-amount')));
        renderPlanQuote(card, quote, modelCount);
      } catch {
        const get = card.querySelector('.pc-get');
        if (get) get.textContent = '实时报价暂不可用';
      }
    }));
  };

  const refreshQuote = async () => {
    const channel = currentChannel();
    const amount = parseAmount('#pmAmt');
    if (!channel || amount <= 0) return;
    const sequence = ++quoteSequence;
    try {
      const quote = await quoteChannel(channel, amount);
      if (sequence === quoteSequence) applyQuote(quote);
    } catch (error) {
      if (sequence === quoteSequence) {
        console.error('[gemrouter-host] topup quote unavailable', error);
        applyQuoteError();
      }
    }
  };
  const scheduleQuote = () => {
    clearTimeout(methodRow._quoteTimer);
    methodRow._quoteTimer = setTimeout(refreshQuote, 350);
  };
  channelSelect.addEventListener('change', () => {
    epaySelect.style.display = channelSelect.value === 'epay' && epaySelect.options.length ? '' : 'none';
    scheduleQuote();
    fillPlanQuotes();
  });
  epaySelect.addEventListener('change', scheduleQuote);
  const amountElement = document.getElementById('pmAmt');
  if (amountElement) {
    const observer = new MutationObserver(scheduleQuote);
    observer.observe(amountElement, { childList: true, characterData: true, subtree: true });
    bag.listeners.push(() => observer.disconnect());
  }
  if (mask) {
    const observer = new MutationObserver(() => {
      if (mask.classList.contains('open')) scheduleQuote();
    });
    observer.observe(mask, { attributes: true, attributeFilter: ['class'] });
    bag.listeners.push(() => observer.disconnect());
  }

  infoPromise.then((info) => {
    channels = TOPUP_CHANNELS.filter((channel) => channel.enabled(info));
    channelSelect.replaceChildren();
    if (!channels.length) {
      channelSelect.appendChild(new Option('当前站点未开放在线充值', ''));
      pay.disabled = true;
    }
    channels.forEach((channel) => channelSelect.appendChild(new Option(channel.label, channel.key)));
    const methods = Array.isArray(info?.pay_methods) ? info.pay_methods : [];
    methods.forEach((method) => {
      const value = method?.type || method?.value || method?.name;
      const label = method?.name || method?.label || value;
      if (value) epaySelect.appendChild(new Option(label, value));
    });
    scheduleQuote();
    fillPlanQuotes();
  });

  pay.addEventListener('click', async () => {
    if (!hasHostSession()) {
      window.GR_authOpen?.('login');
      return;
    }
    await runHostAction(pay, async () => {
      try {
        const amount = parseAmount('#pmAmt');
        if (amount <= 0) throw new Error('充值金额无效');
        const channel = currentChannel();
        if (!channel) throw new Error('当前站点未开放在线充值');
        const info = await infoPromise;
        if (info.real_name_verification_required && !info.real_name_verified) {
          window.location.assign('/console/real-name-verification');
          return;
        }
        // 支付前以后端最新报价刷新展示，避免原型赠送文案误导。
        applyQuote(await quoteChannel(channel, amount));
        const checkout = await requestChannelPay(channel, amount, epaySelect.value);
        const popup = window.open(checkout, '_blank', 'noopener,noreferrer');
        if (popup) popup.opener = null;
        notify('已打开收银台；到账状态请在支付完成后查看钱包订单');
        await loadWallet();
        await onAccountChanged();
      } catch (error) {
        notify(hostErrorMessage(error, '支付发起失败'));
      }
    });
  });
}

function initRedeem(bag, onAccountChanged) {
  const shell = document.querySelector('#cs-topup .pr-shell');
  if (!shell) return;
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.style.marginTop = '16px';
  const body = document.createElement('div');
  body.className = 'panel-b';
  const row = document.createElement('div');
  row.className = 'cn-bar';
  row.style.border = '0';
  row.style.padding = '0';
  const input = document.createElement('input');
  input.placeholder = '请输入兑换码';
  input.setAttribute('aria-label', '兑换码');
  const button = document.createElement('button');
  button.className = 'btn btn-sm';
  button.type = 'button';
  button.textContent = '兑换';
  button.addEventListener('click', async () => {
    await runHostAction(button, async () => {
      try {
        const key = input.value.trim();
        if (!key) throw new Error('请输入兑换码');
        await writeJson('post', '/api/user/topup', { key });
        input.value = '';
        notify('兑换成功，余额已到账');
        await loadWallet();
        await onAccountChanged();
      } catch (error) {
        notify(hostErrorMessage(error, '兑换失败'));
      }
    });
  });
  row.append(input, button);
  body.append(textBlock('兑换码充值：兑换成功后额度立即到账。', 'note'), row);
  panel.appendChild(body);
  shell.after(panel);
}

function updateAccountPager(rootId, attribute, page, total) {
  const root = document.getElementById(rootId);
  if (!root) return;
  let pager = root.querySelector('.gr-account-pager');
  if (!pager) {
    pager = document.createElement('div');
    pager.className = 'note gr-account-pager';
    pager.style.display = 'flex';
    pager.style.justifyContent = 'flex-end';
    pager.style.gap = '8px';
    root.appendChild(pager);
  }
  const pages = Math.max(1, Math.ceil(Number(total || 0) / 50));
  pager.replaceChildren();
  const previous = document.createElement('button');
  previous.className = 'chip';
  previous.type = 'button';
  previous.textContent = '上一页';
  previous.disabled = page <= 1;
  previous.setAttribute(`data-${attribute}`, String(Math.max(1, page - 1)));
  const text = document.createElement('span');
  text.textContent = `第 ${page} / ${pages} 页 · 共 ${Number(total || 0)} 条`;
  const next = document.createElement('button');
  next.className = 'chip';
  next.type = 'button';
  next.textContent = '下一页';
  next.disabled = page >= pages;
  next.setAttribute(`data-${attribute}`, String(Math.min(pages, page + 1)));
  pager.append(previous, text, next);
}

async function loadWallet(params = {}) {
  const tbody = document.querySelector('#cs-topup .tbl tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6">正在加载充值订单…</td></tr>';
  try {
    const page = Math.max(1, Number(params.page || 1));
    const data = await getJson(`/api/user/topup/self?p=${page}&page_size=50`);
    const items = data?.items || [];
    updateAccountPager('cs-topup', 'topup-page', page, data?.total || 0);
    setRows(tbody, items.length
      ? items.map((item) => {
          const amount = Number(item.input_amount || item.money || item.amount || 0);
          const currency = item.input_currency || item.pay_currency || 'USD';
          return `<tr><td class="mono">${esc(item.trade_no || item.id)}</td>`
            + `<td class="mono">${amount.toFixed(2)} ${esc(currency)}</td>`
            + `<td>${esc(item.payment_method || '—')}</td><td>${esc(item.status || '—')}</td>`
            + `<td class="mono">${item.create_time ? new Date(item.create_time * 1000).toLocaleString('zh-CN') : '—'}</td>`
            + `<td><button class="chip" data-topup-detail="${item.id}">详情</button></td></tr>`;
        }).join('')
      : '<tr><td colspan="6" style="padding:22px;color:var(--muted)">暂无充值订单</td></tr>');
    window.__grTopups = items;
  } catch (error) {
    console.error('[gemrouter-host] wallet unavailable', error);
    tbody.innerHTML = '<tr><td colspan="6">充值订单暂不可用</td></tr>';
    throw error;
  }
}

async function loadInvoice(params = {}) {
  const root = document.getElementById('cs-invoice');
  if (!root) return;
  const tbody = root.querySelector('.tbl tbody');
  setRegionState(root.querySelector('.cn-cards'), 'loading');
  if (tbody) tbody.innerHTML = '<tr><td colspan="7">正在加载发票记录…</td></tr>';
  const page = Math.max(1, Number(params.page || 1));
  try {
    const [summary, orders, records] = await Promise.all([
      getJson('/api/user/invoice/balance-summary'),
      getJson('/api/user/invoice/eligible-orders'),
      getJson(`/api/user/invoice/requests?p=${page}&page_size=50`),
    ]);
    const values = root.querySelectorAll('.cn-cards .cn-card .v');
    if (values[0]) values[0].textContent = `$${Number(summary?.pending_invoice_amount || 0).toFixed(2)}`;
    if (values[1]) values[1].textContent = `$${Number(summary?.invoiced_amount || 0).toFixed(2)}`;
    if (values[2]) values[2].textContent = `$${Number(summary?.invoiceable_amount || 0).toFixed(2)}`;
    window.__grInvoiceOrders = Array.isArray(orders) ? orders : [];
    renderInvoiceOrderChoices();
    updateAccountPager('cs-invoice', 'invoice-page', page, records?.total || 0);
    const items = records?.items || [];
    if (tbody) {
      setRows(tbody, items.length
        ? items.map((item) => `<tr><td class="mono">${esc(item.request_no || item.id)}</td>`
            + `<td class="mono">$${Number(item.total_amount || 0).toFixed(2)}</td>`
            + `<td class="mono">${item.status === 'issued' ? `$${Number(item.total_amount || 0).toFixed(2)}` : '$0.00'}</td>`
            + `<td class="mono">${['pending', 'processing'].includes(item.status) ? `$${Number(item.total_amount || 0).toFixed(2)}` : '$0.00'}</td>`
            + '<td class="mono">—</td>'
            + `<td class="mono">${item.created_at ? new Date(item.created_at * 1000).toLocaleString('zh-CN') : '—'}</td>`
            + `<td><button class="chip" data-invoice-detail="${item.id}">详情</button>`
            + `${['pending', 'processing'].includes(item.status) ? `<button class="chip" data-invoice-cancel="${item.id}">取消</button>` : ''}</td></tr>`).join('')
        : '<tr><td colspan="7" style="padding:22px;color:var(--muted)">暂无开票记录</td></tr>');
    }
  } catch (error) {
    console.error('[gemrouter-host] invoices unavailable', error);
    if (tbody) tbody.innerHTML = '<tr><td colspan="7">发票数据暂不可用</td></tr>';
    throw error;
  } finally {
    setRegionState(root.querySelector('.cn-cards'), 'ready');
  }
}

function renderInvoiceOrderChoices() {
  const box = document.getElementById('grInvoiceOrderChoices');
  if (!box) return;
  const orders = window.__grInvoiceOrders || [];
  box.replaceChildren();
  if (!orders.length) {
    box.appendChild(textBlock('当前没有可开票的充值订单。', 'note'));
    return;
  }
  orders.forEach((order) => {
    const amount = Number(order.invoiceable_amount || 0);
    const label = document.createElement('label');
    label.className = 'side-row';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = amount > 0;
    checkbox.disabled = amount <= 0;
    checkbox.value = order.topup_id;
    checkbox.dataset.amount = String(amount);
    const text = document.createElement('span');
    text.textContent = `${order.trade_no || `订单 ${order.topup_id}`} · 可开票 $${amount.toFixed(2)}`;
    label.append(checkbox, text);
    box.appendChild(label);
  });
}

function initInvoiceView() {
  const root = document.getElementById('cs-invoice');
  if (!root) return;
  const form = root.querySelector('.cn-bar');
  if (form && !root.querySelector('#grInvoiceTitleType')) {
    const titleType = document.createElement('select');
    titleType.id = 'grInvoiceTitleType';
    titleType.append(new Option('个人抬头', 'personal'), new Option('企业抬头', 'company'));
    const invoiceType = document.createElement('select');
    invoiceType.id = 'grInvoiceType';
    invoiceType.append(
      new Option('电子普通发票', 'electronic_ordinary'),
      new Option('电子专用发票', 'electronic_special'),
    );
    const taxNo = document.createElement('input');
    taxNo.id = 'grInvoiceTaxNo';
    taxNo.placeholder = '企业税号（企业抬头必填）';
    form.append(titleType, invoiceType, taxNo);
    const choices = document.createElement('div');
    choices.id = 'grInvoiceOrderChoices';
    choices.style.margin = '0 0 10px';
    form.before(choices);
    choices.before(textBlock('勾选需要开票的充值订单（可多选合并开票）：', 'note'));
  }
  const applyPanel = root.querySelector('.panel');
  const recordHeading = [...root.querySelectorAll('.pane-h')].find((heading) =>
    /开票记录/.test(heading.textContent),
  );
  const recordPanel = recordHeading?.nextElementSibling;
  const tabs = [...root.querySelectorAll('.cn-tabs .chip')];
  const showView = (records) => {
    if (applyPanel) applyPanel.hidden = records;
    if (recordHeading) recordHeading.hidden = !records;
    if (recordPanel) recordPanel.hidden = !records;
    tabs.forEach((tab, index) => {
      tab.setAttribute('aria-pressed', String(records ? index === tabs.length - 1 : index < tabs.length - 1));
    });
  };
  tabs.forEach((tab, index) => {
    tab.removeAttribute('data-toast');
    tab.addEventListener('click', () => showView(index === tabs.length - 1));
  });
  root.querySelectorAll('.cn-bar [data-toast]').forEach((button) => {
    button.removeAttribute('data-toast');
  });
}

async function submitInvoice(root) {
  const inputs = root.querySelectorAll('.cn-bar input');
  const email = inputs[0]?.value.trim() || '';
  const title = inputs[1]?.value.trim() || '';
  const titleType = root.querySelector('#grInvoiceTitleType')?.value || 'personal';
  const invoiceType = root.querySelector('#grInvoiceType')?.value || 'electronic_ordinary';
  const taxNo = root.querySelector('#grInvoiceTaxNo')?.value.trim() || '';
  if (!email || !title) throw new Error('请填写收票邮箱和发票抬头');
  if (titleType === 'company' && !taxNo) throw new Error('企业抬头需要填写税号');
  const items = [...root.querySelectorAll('#grInvoiceOrderChoices input[type="checkbox"]:checked')]
    .map((checkbox) => ({
      topup_id: Number(checkbox.value),
      invoice_amount: Number(checkbox.dataset.amount || 0),
    }))
    .filter((item) => item.topup_id && item.invoice_amount > 0);
  if (!items.length) throw new Error('请选择需要开票的订单');
  await writeJson('put', '/api/user/invoice/profile', {
    title_type: titleType,
    invoice_type: invoiceType,
    title,
    email,
    tax_no: taxNo,
  });
  await writeJson('post', '/api/user/invoice/request', { items, remark: '' });
  notify('开票申请已提交');
  await loadInvoice();
}

async function loadRouting() {
  const root = document.getElementById('cs-routing');
  if (!root) return;
  setRegionState(root.querySelector('.cn-cards'), 'loading');
  setRegionState(root.querySelector('.panel'), 'loading');
  let policy;
  try {
    policy = await getJson('/api/user/route-policy');
  } catch (error) {
    const unavailable = isFeatureDisabled(error);
    if (!unavailable) console.error('[gemrouter-host] routing unavailable', error);
    const panel = root.querySelector('.panel .panel-b');
    if (panel) panel.textContent = unavailable ? '当前站点未开放智能路由' : '智能路由设置暂不可用';
    root.querySelectorAll('button,input,select').forEach((control) => { control.disabled = true; });
    setRegionState(root.querySelector('.cn-cards'), unavailable ? 'unavailable' : 'ready', unavailable ? '当前功能未开放' : '');
    setRegionState(root.querySelector('.panel'), 'ready');
    if (unavailable) return;
    throw error;
  }
  const mode = policy?.mode ?? policy?.Mode ?? '';
  const labels = { '': '跟随全局', default: '跟随全局', weight: '权重均衡', price: '价格优先' };
  const cards = root.querySelectorAll('.cn-cards .cn-card');
  if (cards[0]) {
    cards[0].querySelector('.v').textContent = labels[mode] || mode;
    cards[0].querySelector('.s').textContent = '来自当前账号的真实路由配置';
  }
  if (cards[1]) {
    cards[1].querySelector('.v').textContent = '按策略自动选择';
    cards[1].querySelector('.s').textContent = '失败转移行为由平台配置决定';
  }
  if (cards[2]) {
    cards[2].querySelector('.v').textContent = '—';
    cards[2].querySelector('.s').textContent = '当前接口未提供节省金额';
  }
  const modeButtons = root.querySelectorAll('.cn-tabs .chip');
  const buttonModes = ['default', 'weight', 'price'];
  const buttonLabels = ['跟随全局', '权重均衡', '价格优先'];
  modeButtons.forEach((button, index) => {
    button.textContent = buttonLabels[index];
    button.dataset.routeMode = buttonModes[index];
    button.setAttribute('aria-pressed', String(buttonModes[index] === (mode || 'default')));
  });
  const rows = root.querySelectorAll('.panel .side-row');
  rows.forEach((row) => {
    if (/本月节省|单次请求超时|失败重试|模型白名单/.test(row.textContent)) {
      const value = row.querySelector('b');
      if (value) value.textContent = '以平台配置为准';
    }
  });

  let advanced = root.querySelector('.gr-route-advanced');
  if (!advanced) {
    advanced = document.createElement('div');
    advanced.className = 'panel gr-route-advanced';
    advanced.style.marginTop = '16px';
    root.appendChild(advanced);
  }
  advanced.replaceChildren();
  const groups = policy?.groups || policy?.Groups || [];
  groups.forEach((group) => {
    const groupKey = group.group_key || group.GroupKey;
    const details = document.createElement('details');
    details.className = 'panel-b';
    const summary = document.createElement('summary');
    summary.textContent = `${group.display_name || group.DisplayName || groupKey} · ${group.channel_count ?? group.ChannelCount ?? 0} 个渠道`;
    details.appendChild(summary);
    const toggleLabel = document.createElement('label');
    toggleLabel.className = 'side-row';
    const toggleText = document.createElement('span');
    toggleText.textContent = '关闭此归类的智能路由';
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = Boolean(group.route_disabled ?? group.RouteDisabled);
    toggle.addEventListener('change', async () => {
      try {
        await writeJson('put', '/api/user/route-policy/group-route', {
          group_key: groupKey,
          disabled: toggle.checked,
        });
        notify('归类路由设置已保存');
      } catch (error) {
        toggle.checked = !toggle.checked;
        notify(hostErrorMessage(error));
      }
    });
    toggleLabel.append(toggleText, toggle);
    details.appendChild(toggleLabel);
    const channels = group.channels || group.Channels || [];
    channels.forEach((channel) => {
      const id = channel.channel_id || channel.ChannelID;
      const row = document.createElement('div');
      row.className = 'side-row';
      const name = document.createElement('span');
      name.textContent = channel.masked_name || channel.MaskedName || channel.name || channel.Name || `渠道 ${id}`;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.max = '100';
      input.value = String(channel.user_weight ?? channel.UserWeight ?? 0);
      input.style.maxWidth = '90px';
      const enabled = document.createElement('input');
      enabled.type = 'checkbox';
      enabled.checked = Boolean(channel.user_enabled ?? channel.UserEnabled);
      enabled.setAttribute('aria-label', '启用渠道');
      const save = document.createElement('button');
      save.className = 'chip';
      save.type = 'button';
      save.textContent = '保存';
      save.addEventListener('click', async () => {
        await runHostAction(save, async () => {
        try {
          await writeJson('post', '/api/user/route-policy/weights', {
            group_key: groupKey,
            channel_id: id,
            weight: Number(input.value),
            enabled: enabled.checked,
          });
          notify('渠道权重已保存');
        } catch (error) {
          notify(hostErrorMessage(error));
        }
        });
      });
      row.append(name, input, enabled, save);
      details.appendChild(row);
    });
    advanced.appendChild(details);
  });

  const overrides = policy?.user_overrides || policy?.UserOverrides || [];
  const overridePanel = document.createElement('div');
  overridePanel.className = 'panel-b';
  overridePanel.appendChild(textBlock('模型归类覆盖：把指定模型归入某个模型组', 'note'));
  overrides.forEach((override) => {
    const id = override.id || override.ID;
    const row = document.createElement('div');
    row.className = 'side-row';
    const label = document.createElement('span');
    label.textContent = `${override.raw_model || override.RawModel} → ${override.group_key || override.GroupKey}`;
    const remove = actionButton('删除', false, async () => {
      await writeJson('delete', `/api/user/route-policy/overrides/${id}`);
      notify('归类覆盖已删除');
      await loadRouting();
    });
    row.append(label, remove);
    overridePanel.appendChild(row);
  });
  const raw = makeField('原始模型名', 'raw_model');
  const group = makeField('目标归类', 'group_key');
  const add = actionButton('新增覆盖', true, async () => {
    if (!raw.input.value.trim() || !group.input.value.trim()) throw new Error('请输入模型名和归类');
    await writeJson('post', '/api/user/route-policy/overrides', {
      raw_model: raw.input.value.trim(),
      group_key: group.input.value.trim(),
    });
    notify('归类覆盖已保存');
    await loadRouting();
  });
  overridePanel.append(raw.wrapper, group.wrapper, add);
  advanced.appendChild(overridePanel);
  setRegionState(root.querySelector('.cn-cards'), 'ready');
  setRegionState(root.querySelector('.panel'), 'ready');
}

function initRouting(bag) {
  const root = document.getElementById('cs-routing');
  if (!root) return;
  root.querySelectorAll('[data-toast]').forEach((button) => {
    button.removeAttribute('data-toast');
  });
  bag.listen(root, 'click', async (event) => {
    const mode = event.target.closest?.('[data-route-mode]');
    if (mode) {
      event.preventDefault();
      event.stopImmediatePropagation();
      root.querySelectorAll('[data-route-mode]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button === mode));
      });
      return;
    }
    const save = event.target.closest?.('button');
    if (save && /保存设置/.test(save.textContent)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const selected = root.querySelector('[data-route-mode][aria-pressed="true"]');
      await runHostAction(save, async () => {
      try {
        await writeJson('put', '/api/user/route-policy/mode', {
          mode: selected?.dataset.routeMode || 'default',
        });
        notify('路由模式已保存');
        await loadRouting();
      } catch (error) {
        notify(hostErrorMessage(error));
      }
      });
    }
  }, true);
}

function openEmailRebind(onDone) {
  const view = accountModal('更换绑定邮箱');
  const email = makeField('新邮箱地址', 'email');
  const code = makeField('邮箱验证码', 'code');
  const send = actionButton('发送验证码', false, async () => {
    const value = email.input.value.trim();
    if (!value) throw new Error('请输入新邮箱地址');
    await getJson(`/api/verification?email=${encodeURIComponent(value)}&turnstile=`);
    notify('验证码已发送，请查收新邮箱');
  });
  view.body.append(
    email.wrapper,
    send,
    code.wrapper,
    textBlock('验证码发送到新邮箱；若站点未开启邮箱验证，可留空直接保存。'),
  );
  view.footer.appendChild(actionButton('确认换绑', true, async () => {
    const value = email.input.value.trim();
    if (!value) throw new Error('请输入新邮箱地址');
    await writeJson('put', '/api/user/self', {
      email: value,
      verification_code: code.input.value.trim(),
    });
    view.close();
    notify('邮箱已更新');
    await onDone?.();
  }));
}

function openPhoneRebind(onDone) {
  const view = accountModal('更换绑定手机号');
  const phone = makeField('新手机号', 'phone');
  const code = makeField('短信验证码', 'code');
  const send = actionButton('发送验证码', false, async () => {
    const value = phone.input.value.trim();
    if (!value) throw new Error('请输入新手机号');
    await getJson(`/api/user/self/sms_bind_verification?phone=${encodeURIComponent(value)}`);
    notify('验证码已发送，请查收短信');
  });
  view.body.append(phone.wrapper, send, code.wrapper);
  view.footer.appendChild(actionButton('确认换绑', true, async () => {
    const value = phone.input.value.trim();
    if (!value) throw new Error('请输入新手机号');
    await writeJson('post', '/api/user/self/phone/bind', {
      phone: value,
      sms_verification_code: code.input.value.trim(),
    });
    view.close();
    notify('手机号已更新');
    await onDone?.();
  }));
}

function openTelegramBind(botName) {
  const view = accountModal('绑定 Telegram');
  view.body.appendChild(
    textBlock('请在下方 Telegram 官方组件中完成授权，授权后会自动返回本站。'),
  );
  const holder = document.createElement('div');
  const script = document.createElement('script');
  script.src = 'https://telegram.org/js/telegram-widget.js?22';
  script.async = true;
  script.setAttribute('data-telegram-login', botName);
  script.setAttribute('data-size', 'large');
  script.setAttribute('data-auth-url', '/api/oauth/telegram/bind');
  script.setAttribute('data-request-access', 'write');
  holder.appendChild(script);
  view.body.appendChild(holder);
}

function syncOAuthTiles(root, user, bindings) {
  const userFields = {
    G: user?.github_id,
    D: user?.discord_id,
    O: user?.oidc_id,
    T: user?.telegram_id,
    L: user?.linux_do_id || user?.linuxdo_id,
  };
  root.querySelectorAll('.st-tile').forEach((tile) => {
    const provider = tile.querySelector('.st-ico')?.textContent.trim();
    if (!(provider in userFields)) return;
    const matchedBinding = (bindings || []).find((binding) => {
      const name = String(
        binding.provider_slug || binding.provider || binding.provider_name || '',
      ).toLowerCase();
      return (provider === 'G' && name.includes('github'))
        || (provider === 'D' && name.includes('discord'))
        || (provider === 'O' && name.includes('oidc'))
        || (provider === 'T' && name.includes('telegram'))
        || (provider === 'L' && name.includes('linux'));
    });
    const bound = Boolean(userFields[provider] || matchedBinding);
    tile.classList.toggle('on', bound);
    const detail = tile.querySelector('.st-tl span');
    if (detail) detail.textContent = bound ? '已绑定' : '未绑定';
    const button = tile.querySelector('.st-link');
    if (button) {
      const unbindId = matchedBinding?.provider_id ?? matchedBinding?.id;
      if (bound && unbindId != null) {
        button.textContent = '解绑';
        button.disabled = false;
        button.dataset.unbindProvider = String(unbindId);
        button.removeAttribute('data-toast');
      } else {
        button.textContent = bound ? '已绑定' : '绑定';
        button.disabled = bound;
        delete button.dataset.unbindProvider;
      }
    }
  });
}

const NOTIFY_TYPES = [
  { key: 'email', label: '邮件通知' },
  { key: 'webhook', label: 'Webhook 通知' },
  { key: 'bark', label: 'Bark 通知' },
  { key: 'gotify', label: 'Gotify 通知' },
];

function initPersonal(bag, statusPromise, onAccountChanged) {
  const root = document.getElementById('cs-personal');
  if (!root) return;
  // 后端没有微信 OAuth 与会话管理，移除这两块演示内容，避免展示假数据。
  [...root.querySelectorAll('.st-tile')]
    .find((tile) => tile.querySelector('.st-ico')?.textContent.trim() === '微')
    ?.remove();
  [...root.querySelectorAll('section')]
    .find((section) => /登录会话/.test(section.textContent))
    ?.remove();
  let user = null;
  let twoFAEnabled = false;
  const notifyState = { type: 'email' };
  const nameInput = root.querySelector('[data-ppane="pref:name"] input');
  const refresh = async (currentUser = null) => {
    user = currentUser?.id != null ? currentUser : await getJson('/api/user/self');
    if (!hasHostSession()) return;
    mergeSelfResponseIntoLocalUser(user);
    if (nameInput) nameInput.value = user?.display_name || user?.username || '';
    const status = await getJson('/api/user/2fa/status').catch(() => null);
    twoFAEnabled = Boolean(status?.enabled ?? status?.is_enabled);
    const bindings = await getJson('/api/user/oauth/bindings').catch(() => null);
    if (Array.isArray(bindings)) syncOAuthTiles(root, user, bindings);
    else syncOAuthTiles(root, user, []);
    const twoFASwitch = [...root.querySelectorAll('.st-row')]
      .find((row) => /两步验证/.test(row.textContent))
      ?.querySelector('.sw');
    twoFASwitch?.classList.toggle('on', twoFAEnabled);
    let setting = {};
    try {
      setting = user?.setting ? JSON.parse(user.setting) : {};
    } catch {
      setting = {};
    }
    applyNotifySetting(setting);
    const language = root.querySelector('[data-ppane="pref:lang"] select');
    if (language && setting.language) {
      language.value = setting.language;
      language.dataset.confirmed = setting.language;
    }
  };

  const notifyPane = root.querySelector('[data-ppane="pref:other"]');
  const notifyRows = NOTIFY_TYPES.map((type) => {
    const row = notifyPane
      ? [...notifyPane.querySelectorAll('.st-row')].find((item) =>
          item.textContent.includes(type.label),
        )
      : null;
    return { ...type, row, switch: row?.querySelector('.sw') || null };
  });
  const notifyField = (label, id, placeholder) => {
    const field = makeField(label, id);
    field.input.id = id;
    field.input.placeholder = placeholder;
    return field;
  };
  const notifyFields = {};
  if (notifyPane) {
    const fieldSpecs = [
      ['webhook', [notifyField('Webhook 地址', 'grNotifyWebhookUrl', 'https://example.com/hook'), notifyField('Webhook 密钥（可选）', 'grNotifyWebhookSecret', '签名密钥')]],
      ['bark', [notifyField('Bark 地址', 'grNotifyBarkUrl', 'https://api.day.app/xxxx')]],
      ['gotify', [notifyField('Gotify 地址', 'grNotifyGotifyUrl', 'https://gotify.example.com'), notifyField('Gotify Token', 'grNotifyGotifyToken', '应用令牌')]],
    ];
    fieldSpecs.forEach(([key, fields]) => {
      const target = notifyRows.find((item) => item.key === key)?.row;
      fields.forEach((field) => {
        notifyFields[field.input.id] = field;
        target?.after(field.wrapper);
      });
    });
    notifyRows.forEach((item) => {
      if (!item.switch) return;
      const sw = clone(item.switch);
      item.switch = sw;
      sw.addEventListener('click', () => {
        notifyState.type = item.key;
        notifyRows.forEach((other) => other.switch?.classList.toggle('on', other.key === item.key));
      });
    });
  }
  function applyNotifySetting(setting) {
    notifyState.type = setting.notify_type || 'email';
    notifyRows.forEach((item) => {
      item.switch?.classList.toggle('on', item.key === notifyState.type);
    });
    const values = {
      grNotifyWebhookUrl: setting.webhook_url,
      grNotifyWebhookSecret: setting.webhook_secret,
      grNotifyBarkUrl: setting.bark_url,
      grNotifyGotifyUrl: setting.gotify_url,
      grNotifyGotifyToken: setting.gotify_token,
    };
    Object.entries(values).forEach(([id, value]) => {
      if (notifyFields[id] && value != null) notifyFields[id].input.value = value;
    });
    const threshold = notifyPane
      ? [...notifyPane.querySelectorAll('.st-row')].find((row) => /额度预警阈值/.test(row.textContent))?.querySelector('input')
      : null;
    if (threshold && setting.quota_warning_threshold != null) {
      threshold.value = setting.quota_warning_threshold;
    }
    const email = notifyPane
      ? [...notifyPane.querySelectorAll('.st-row')].find((row) => /通知邮箱/.test(row.textContent))?.querySelector('input')
      : null;
    if (email && setting.notification_email != null) email.value = setting.notification_email;
  }
  const twoFARow = [...root.querySelectorAll('.st-row')]
    .find((row) => /两步验证/.test(row.textContent));
  const originalSwitch = twoFARow?.querySelector('.sw');
  const twoFASwitch = clone(originalSwitch);
  if (twoFASwitch) {
    twoFASwitch.addEventListener('click', async () => {
      await runHostAction(twoFASwitch, async () => {
      try {
        if (twoFAEnabled) {
          const view = accountModal('禁用两步验证');
          const code = makeField('验证码或备用码', 'code');
          view.body.append(code.wrapper, textBlock('禁用后，下次登录将不再要求两步验证码。'));
          view.footer.appendChild(actionButton('确认禁用', true, async () => {
            await writeJson('post', '/api/user/2fa/disable', { code: code.input.value.trim() });
            twoFAEnabled = false;
            twoFASwitch.classList.remove('on');
            view.close();
            notify('两步验证已禁用');
          }));
        } else {
          const setup = await writeJson('post', '/api/user/2fa/setup', {});
          const view = accountModal('启用两步验证');
          const code = makeField('认证器验证码', 'code');
          const secret = textBlock(`认证器密钥：${setup?.secret || '—'}`, 'docs-code');
          const backup = textBlock(`备用码（仅本次显示）：${(setup?.backup_codes || []).join(' · ') || '—'}`, 'note');
          view.body.append(secret, backup, code.wrapper);
          view.footer.appendChild(actionButton('验证并启用', true, async () => {
            await writeJson('post', '/api/user/2fa/enable', { code: code.input.value.trim() });
            twoFAEnabled = true;
            twoFASwitch.classList.add('on');
            view.close();
            notify('两步验证已启用');
          }));
        }
      } catch (error) {
        notify(hostErrorMessage(error, '两步验证操作失败'));
      }
      });
    });
  }

  bag.listen(root, 'click', async (event) => {
    const button = event.target.closest?.('button');
    if (!button) return;
    const label = button.textContent.trim();
    if (/更新密码/.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const inputs = root.querySelectorAll('.st-pw input');
      const original = inputs[0]?.value || '';
      const password = inputs[1]?.value || '';
      const confirmation = inputs[2]?.value || '';
      if (password.length < 8 || password !== confirmation) {
        notify('新密码不少于 8 位，且两次输入必须一致');
        return;
      }
      if (original === password) {
        notify('新密码不能与原密码相同');
        return;
      }
      await runHostAction(button, async () => {
      try {
        await writeJson('put', '/api/user/self', {
          original_password: original,
          password,
        });
        inputs.forEach((input) => { input.value = ''; });
        notify('密码已更新');
      } catch (error) {
        notify(hostErrorMessage(error));
      }
      });
      return;
    }
    if (/保存/.test(label) && button.closest('[data-ppane="pref:name"]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(button, async () => {
        await writeJson('put', '/api/user/self', { display_name: nameInput?.value.trim() || '' });
        notify('显示名称已保存');
        await refresh();
      });
      await onAccountChanged();
      return;
    }
    if (/保存/.test(label) && button.closest('[data-ppane="pref:other"]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const pane = button.closest('[data-ppane="pref:other"]');
      const threshold = [...pane.querySelectorAll('.st-row')]
        .find((row) => /额度预警阈值/.test(row.textContent))
        ?.querySelector('input');
      const email = [...pane.querySelectorAll('.st-row')]
        .find((row) => /通知邮箱/.test(row.textContent))
        ?.querySelector('input');
      await runHostAction(button, () => writeJson('put', '/api/user/setting', {
        notify_type: notifyState.type,
        quota_warning_threshold: Number(threshold?.value || 0) || 1,
        notification_email: email?.value.trim() || '',
        webhook_url: notifyFields.grNotifyWebhookUrl?.input.value.trim() || '',
        webhook_secret: notifyFields.grNotifyWebhookSecret?.input.value.trim() || '',
        bark_url: notifyFields.grNotifyBarkUrl?.input.value.trim() || '',
        gotify_url: notifyFields.grNotifyGotifyUrl?.input.value.trim() || '',
        gotify_token: notifyFields.grNotifyGotifyToken?.input.value.trim() || '',
      }).then(() => notify('通知配置已保存')));
      return;
    }
    if (/下线|退出其他会话/.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      notify('当前后端未开放会话管理');
      return;
    }
    if (button.dataset.unbindProvider) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(button, async () => {
        try {
          await writeJson('delete', `/api/user/oauth/bindings/${button.dataset.unbindProvider}`);
          notify('已解绑');
          await refresh();
        } catch (error) {
          notify(hostErrorMessage(error));
        }
      });
      return;
    }
    if (/修改|解绑/.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const kind = button.closest('.st-tile')?.querySelector('.st-ico')?.textContent.trim();
      if (kind === '邮') openEmailRebind(() => refresh());
      else if (kind === '手') openPhoneRebind(() => refresh());
      else notify('该绑定变更需使用完整安全验证流程，当前入口未开放');
    }
  }, true);

  const language = root.querySelector('[data-ppane="pref:lang"] select');
  if (language) {
    language.setAttribute('data-no-translate', '');
    if (!language.querySelector('option[value="zh-TW"]')) {
      const traditional = document.createElement('option');
      traditional.value = 'zh-TW';
      traditional.textContent = '繁體中文';
      language.appendChild(traditional);
    }
    const saved = normalizeHostLanguage(localStorage.getItem('gr-lang-v5'));
    language.dataset.confirmed = saved === 'en' ? 'en' : saved === 'zh-TW' ? 'zh-TW' : 'zh-CN';
    language.value = language.dataset.confirmed;
    bag.listen(window, 'gr:lang', (event) => {
      const next = normalizeHostLanguage(event.detail?.lang);
      language.value = next === 'en' ? 'en' : next === 'zh-TW' ? 'zh-TW' : 'zh-CN';
    });
  }
  bag.listen(language, 'change', async () => {
    const previous = language.dataset.confirmed || 'zh-CN';
    const next = language.value;
    language.disabled = true;
    language.setAttribute('aria-busy', 'true');
    window.GR_applyLanguage?.(next);
    try {
      await writeJson('put', '/api/user/self', { language: next });
      language.dataset.confirmed = next;
      notify('语言偏好已保存');
    } catch (error) {
      window.GR_applyLanguage?.(previous);
      language.value = previous;
      notify(hostErrorMessage(error));
    } finally {
      language.disabled = false;
      language.removeAttribute('aria-busy');
    }
  });

  const oauthButtons = root.querySelectorAll('.st-tile .st-link');
  oauthButtons.forEach((button) => {
    if (!/绑定/.test(button.textContent)) return;
    bag.listen(button, 'click', async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(button, async () => {
      const tile = button.closest('.st-tile');
      const provider = tile?.querySelector('.st-ico')?.textContent.trim();
      const status = await statusPromise;
      try {
        if (provider === 'G' && status.github_oauth) {
          await onGitHubOAuthClicked(status.github_client_id, { shouldLogout: false });
        } else if (provider === 'D' && status.discord_oauth) {
          await onDiscordOAuthClicked(status.discord_client_id, { shouldLogout: false });
        } else if (provider === 'O' && status.oidc_enabled) {
          await onOIDCClicked(
            status.oidc_authorization_endpoint,
            status.oidc_client_id,
            false,
            { shouldLogout: false },
          );
        } else if (provider === 'L' && status.linuxdo_oauth) {
          await onLinuxDOOAuthClicked(status.linuxdo_client_id, { shouldLogout: false });
        } else if (provider === 'T') {
          if (!status.telegram_oauth || !status.telegram_bot_name) {
            notify('该登录方式未在当前站点开放');
            return;
          }
          openTelegramBind(status.telegram_bot_name);
        } else {
          notify('该登录方式未在当前站点开放');
        }
      } catch (error) {
        notify(hostErrorMessage(error, '绑定流程发起失败'));
      }
      });
    }, true);
  });
  root.querySelectorAll('.st-link[data-toast], [data-ppane] [data-toast]').forEach((button) => {
    button.removeAttribute('data-toast');
  });
  // 边栏偏好：纯前端布局开关，持久化到 localStorage。
  const sidebarSwitch = root.querySelector('[data-ppane="pref:side"] .sw');
  if (sidebarSwitch) {
    const style = document.createElement('style');
    style.textContent =
      '#p-console .csw.gr-side-collapsed{grid-template-columns:minmax(0,1fr)}'
      + '#p-console .csw.gr-side-collapsed .csn{display:none}';
    document.head.appendChild(style);
    const sw = clone(sidebarSwitch);
    const apply = (collapsed) => {
      document.querySelector('#p-console .csw')?.classList.toggle('gr-side-collapsed', collapsed);
      sw.classList.toggle('on', collapsed);
    };
    apply(localStorage.getItem('gr-console-side-collapsed') === '1');
    sw.addEventListener('click', () => {
      const collapsed = !document.querySelector('#p-console .csw')?.classList.contains('gr-side-collapsed');
      localStorage.setItem('gr-console-side-collapsed', collapsed ? '1' : '0');
      apply(collapsed);
    });
  }
  return refresh;
}

function initAccountActions(bag) {
  bag.listen(window, 'click', async (event) => {
    const topupPage = event.target.closest?.('[data-topup-page]');
    if (topupPage) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(topupPage, () => loadWallet({ page: Number(topupPage.dataset.topupPage) }));
      return;
    }
    const invoicePage = event.target.closest?.('[data-invoice-page]');
    if (invoicePage) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(invoicePage, () => loadInvoice({ page: Number(invoicePage.dataset.invoicePage) }));
      return;
    }
    const topupDetail = event.target.closest?.('[data-topup-detail]');
    if (topupDetail) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const item = window.__grTopups?.find(
        (order) => String(order.id) === topupDetail.dataset.topupDetail,
      );
      if (item) showDetails('充值订单详情', item);
      return;
    }
    const invoiceDetail = event.target.closest?.('[data-invoice-detail]');
    if (invoiceDetail) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await runHostAction(invoiceDetail, async () => {
        const data = await getJson(
          `/api/user/invoice/requests/${invoiceDetail.dataset.invoiceDetail}`,
        );
        showDetails('开票申请详情', data);
      });
      return;
    }
    const invoiceCancel = event.target.closest?.('[data-invoice-cancel]');
    if (invoiceCancel) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const id = invoiceCancel.dataset.invoiceCancel;
      const view = accountModal('取消开票申请');
      view.body.appendChild(
        textBlock('取消后，该申请占用的可开票金额将被释放。'),
      );
      view.footer.appendChild(actionButton('确认取消', true, async () => {
        await writeJson('post', `/api/user/invoice/requests/${id}/cancel`, {});
        view.close();
        notify('开票申请已取消');
        await loadInvoice();
      }));
      return;
    }
    const invoiceAction = event.target.closest?.('#cs-invoice .cn-bar button');
    if (invoiceAction) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const root = document.getElementById('cs-invoice');
      if (/提交申请/.test(invoiceAction.textContent)) {
        await runHostAction(invoiceAction, () => submitInvoice(root));
      } else if (/查询/.test(invoiceAction.textContent)) {
        await runHostAction(invoiceAction, () => loadInvoice());
      }
    }
  }, true);
}

export function initHostAccount(bag, statusPromise) {
  const onAccountChanged = () => loadConsoleSummary({ includeActivity: false });
  initWallet(bag, onAccountChanged);
  if (hasHostSession()) initRedeem(bag, onAccountChanged);
  if (!hasHostSession()) return { activate: () => undefined };
  initInvoiceView();
  initRouting(bag);
  const refreshPersonal = initPersonal(bag, statusPromise, onAccountChanged);
  initAccountActions(bag);
  const pending = new Map();
  const loadedAt = new Map();
  const activate = (sub, currentUser = null) => {
    const loaders = {
      topup: () => loadWallet(),
      invoice: () => loadInvoice(),
      routing: () => loadRouting(),
      personal: () => {
        mountConsolePasswordFields(document.getElementById('cs-personal'));
        return refreshPersonal?.(currentUser);
      },
    };
    const loader = loaders[sub];
    if (!loader || pending.has(sub)) return pending.get(sub);
    if (Date.now() - (loadedAt.get(sub) || 0) < 30000) return undefined;
    if (sub === 'personal') setRegionState('#cs-personal', 'loading');
    const request = Promise.resolve().then(loader).then(() => {
      loadedAt.set(sub, Date.now());
    }).catch((error) => {
      console.error(`[gemrouter-host] ${sub} unavailable`, error);
    }).finally(() => {
      if (sub === 'personal') setRegionState('#cs-personal', 'ready');
      pending.delete(sub);
    });
    pending.set(sub, request);
    return request;
  };
  return { activate };
}
