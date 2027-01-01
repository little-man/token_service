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

async function legacyPost(url, body) {
  const response = await API.post(url, body, { skipErrorHandler: true });
  const payload = response.data;
  if (payload?.success === false || (payload?.message && payload.message !== 'success')) {
    throw new Error(payload?.data || payload?.message || '操作失败');
  }
  return payload?.data ?? payload;
}

function parseAmount(selector) {
  const raw = document.querySelector(selector)?.textContent || '';
  const value = Number(raw.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(value) ? value : 0;
}

function initWallet(bag, onAccountChanged) {
  const pay = clone(document.getElementById('pmGo'));
  if (!pay) return;
  pay.addEventListener('click', async () => {
    if (!hasHostSession()) {
      window.GR_authOpen?.('login');
      return;
    }
    await runHostAction(pay, async () => {
    try {
      const amount = parseAmount('#pmAmt');
      if (amount <= 0) throw new Error('充值金额无效');
      const info = await getJson('/api/user/topup/info');
      if (!info?.enable_stripe_topup) throw new Error('当前站点未开放 Stripe 充值');
      if (info.real_name_verification_required && !info.real_name_verified) {
        window.location.assign('/console/real-name-verification');
        return;
      }
      const quote = await legacyPost('/api/user/stripe/amount', { amount });
      const credit = Number(quote?.quota_to_add || 0) / 500000;
      const payAmount = Number(quote?.pay_amount ?? amount);
      const currency = quote?.pay_currency || 'USD';
      const bonusElement = document.getElementById('pmBonus');
      const payElement = document.getElementById('pmPay');
      if (bonusElement) {
        const bonus = credit - Number(quote?.charged_usd ?? payAmount);
        bonusElement.textContent = `${bonus >= 0 ? '+' : ''}$${bonus.toFixed(2)}`;
      }
      if (payElement) payElement.textContent = `${payAmount.toFixed(2)} ${currency}`;
      const note = document.querySelector('#pmMask .pm-note');
      if (note) note.textContent = '金额以后端报价为准；支付完成后由支付回调确认到账';
      const result = await legacyPost('/api/user/stripe/pay', {
        amount,
        payment_method: 'stripe',
      });
      if (!result?.pay_link) throw new Error('支付接口未返回收银台地址');
      const checkoutURL = new URL(result.pay_link, window.location.origin);
      if (!['http:', 'https:'].includes(checkoutURL.protocol)) {
        throw new Error('收银台地址无效');
      }
      const checkout = window.open(checkoutURL.href, '_blank', 'noopener,noreferrer');
      if (checkout) checkout.opener = null;
      notify('已打开收银台；到账状态请在支付完成后查看钱包订单');
      await loadWallet();
      await onAccountChanged();
    } catch (error) {
      notify(hostErrorMessage(error, '支付发起失败'));
    }
    });
  });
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

async function submitInvoice(root) {
  const inputs = root.querySelectorAll('.cn-bar input');
  const email = inputs[0]?.value.trim() || '';
  const title = inputs[1]?.value.trim() || '';
  if (!email || !title) throw new Error('请填写收票邮箱和发票抬头');
  const orders = window.__grInvoiceOrders || [];
  const items = orders
    .filter((order) => Number(order.invoiceable_amount) > 0)
    .map((order) => ({
      topup_id: order.topup_id,
      invoice_amount: Number(order.invoiceable_amount),
    }));
  if (!items.length) throw new Error('当前没有可开票订单');
  await writeJson('put', '/api/user/invoice/profile', {
    title_type: 'personal',
    invoice_type: 'electronic_ordinary',
    title,
    email,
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
    const externallyBound = (bindings || []).some((binding) => {
      const name = String(
        binding.provider_slug || binding.provider || binding.provider_name || '',
      ).toLowerCase();
      return (provider === 'G' && name.includes('github'))
        || (provider === 'D' && name.includes('discord'))
        || (provider === 'O' && name.includes('oidc'))
        || (provider === 'T' && name.includes('telegram'))
        || (provider === 'L' && name.includes('linux'));
    });
    const bound = Boolean(userFields[provider] || externallyBound);
    tile.classList.toggle('on', bound);
    const detail = tile.querySelector('.st-tl span');
    if (detail) detail.textContent = bound ? '已绑定' : '未绑定';
    const button = tile.querySelector('.st-link');
    if (button) {
      button.textContent = bound ? '已绑定' : '绑定';
      button.disabled = bound;
    }
  });
}

function initPersonal(bag, statusPromise, onAccountChanged) {
  const root = document.getElementById('cs-personal');
  if (!root) return;
  let user = null;
  let twoFAEnabled = false;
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
    const setting = user?.setting ? JSON.parse(user.setting) : {};
    const language = root.querySelector('[data-ppane="pref:lang"] select');
    if (language && setting.language) {
      language.value = setting.language;
      language.dataset.confirmed = setting.language;
    }
  };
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
        notify_type: 'email',
        quota_warning_threshold: Number(threshold?.value || 0),
        notification_email: email?.value.trim() || '',
      }).then(() => notify('通知配置已保存')));
      return;
    }
    if (/下线|退出其他会话/.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      notify('当前后端未开放会话管理');
      return;
    }
    if (/修改|解绑/.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      notify('该绑定变更需使用完整安全验证流程，当前入口未开放');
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
        } else {
          notify('该登录方式未在当前站点开放');
        }
      } catch (error) {
        notify(hostErrorMessage(error, '绑定流程发起失败'));
      }
      });
    }, true);
  });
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
  if (!hasHostSession()) return { activate: () => undefined };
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
