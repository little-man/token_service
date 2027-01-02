/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Token editor for the prototype console. Mirrors the admin EditTokenModal
 * feature set (group, expiration modes, batch create, quota switch, model
 * multi-select, CIDR allowlist) with a dark side-sheet visual treatment.
 */

import {
  getJson,
  writeJson,
  hostErrorMessage,
} from './hostData';
import { runHostAction } from './hostUI';
import { QUOTA_PER_DOLLAR } from './hostMath';

const NEVER_EXPIRES = -1;
const STYLE_ID = 'gr-token-editor-style';

const CSS = `
.gr-token-mask{position:fixed;inset:0;background:rgba(4,8,14,.62);backdrop-filter:blur(6px);z-index:260;display:flex;justify-content:flex-end;align-items:stretch;padding:0!important}
.gr-token-sheet{width:min(560px,100vw);height:100dvh;max-height:100dvh;flex-shrink:0;background:#0e141c;border-left:1px solid rgba(255,255,255,.09);display:flex;flex-direction:column;box-shadow:-30px 0 70px rgba(0,0,0,.45);animation:grTokenSlide .22s ease-out}
@keyframes grTokenSlide{from{transform:translateX(40px);opacity:.4}to{transform:translateX(0);opacity:1}}
.gr-token-head{display:flex;align-items:center;gap:10px;padding:20px 22px;border-bottom:1px solid rgba(255,255,255,.07)}
.gr-token-head h3{margin:0;font-size:19px;font-weight:650;color:#edf3fb;letter-spacing:.2px}
.gr-token-tag{font-size:12px;padding:3px 10px;border-radius:999px;background:rgba(74,222,128,.14);color:#7ee2a0;border:1px solid rgba(74,222,128,.28)}
.gr-token-tag.edit{background:rgba(106,168,255,.14);color:#8fbaff;border-color:rgba(106,168,255,.3)}
.gr-token-x{margin-left:auto;width:32px;height:32px;border-radius:9px;border:1px solid rgba(255,255,255,.1);background:transparent;color:#9aa8ba;font-size:17px;cursor:pointer;transition:all .15s}
.gr-token-x:hover{background:rgba(255,255,255,.07);color:#fff}
.gr-token-body{flex:1;min-height:0;overflow-y:auto;padding:18px 20px;display:flex;flex-direction:column;gap:14px}
.gr-token-card{background:#151d27;border:1px solid rgba(255,255,255,.07);border-radius:16px;padding:16px 16px 18px}
.gr-token-card-head{display:flex;align-items:center;gap:11px;margin-bottom:14px}
.gr-token-ico{width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0}
.gr-token-ico.blue{background:rgba(88,141,239,.18);color:#8fbaff;box-shadow:0 0 0 1px rgba(88,141,239,.25)}
.gr-token-ico.green{background:rgba(74,222,128,.14);color:#7ee2a0;box-shadow:0 0 0 1px rgba(74,222,128,.22)}
.gr-token-ico.purple{background:rgba(192,132,252,.14);color:#d0a9fd;box-shadow:0 0 0 1px rgba(192,132,252,.25)}
.gr-token-card-title{font-size:15px;font-weight:600;color:#e6edf6}
.gr-token-card-sub{font-size:12px;color:#8291a5;margin-top:2px}
.gr-token-field{margin-bottom:13px}
.gr-token-field:last-child{margin-bottom:0}
.gr-token-label{display:block;font-size:12.5px;color:#aab7c8;margin-bottom:6px}
.gr-token-label b{color:#ff8f8f;font-weight:500;margin-left:2px}
.gr-token-input,.gr-token-select,.gr-token-textarea{width:100%;box-sizing:border-box;background:#0f1620;border:1px solid rgba(255,255,255,.1);border-radius:10px;color:#e6edf6;font-size:13.5px;padding:10px 12px;outline:none;transition:border-color .15s,box-shadow .15s;font-family:inherit;appearance:auto}
.gr-token-input:focus,.gr-token-select:focus,.gr-token-textarea:focus{border-color:rgba(106,168,255,.6);box-shadow:0 0 0 3px rgba(106,168,255,.12)}
.gr-token-input:disabled{opacity:.45;cursor:not-allowed}
.gr-token-textarea{min-height:64px;resize:vertical;line-height:1.6}
.gr-token-hint{font-size:12px;color:#7b8a9e;margin-top:6px;line-height:1.55}
.gr-token-tabs{display:inline-flex;background:#0f1620;border:1px solid rgba(255,255,255,.1);border-radius:11px;padding:3px;gap:3px}
.gr-token-tab{border:0;background:transparent;color:#93a2b6;font-size:13px;padding:7px 16px;border-radius:8px;cursor:pointer;transition:all .15s}
.gr-token-tab.on{background:rgba(106,168,255,.18);color:#9dc2ff;box-shadow:0 0 0 1px rgba(106,168,255,.3)}
.gr-token-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:9px}
.gr-token-chip{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03);color:#a9b8ca;font-size:12px;padding:5px 11px;border-radius:999px;cursor:pointer;transition:all .15s}
.gr-token-chip:hover{border-color:rgba(106,168,255,.5);color:#c6dbff}
.gr-token-switch-row{display:flex;align-items:flex-start;gap:10px}
.gr-token-switch{position:relative;width:38px;height:21px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:#232f3d;cursor:pointer;flex-shrink:0;transition:background .18s,border-color .18s;margin-top:1px}
.gr-token-switch::after{content:'';position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#93a2b6;transition:transform .18s,background .18s}
.gr-token-switch.on{background:#2f9e5f;border-color:#35b56b}
.gr-token-switch.on::after{transform:translateX(17px);background:#eafff2}
.gr-token-switch-text{font-size:13px;color:#c3cfdd}
.gr-token-ms{position:relative}
.gr-token-ms-ctrl{width:100%;text-align:left;background:#0f1620;border:1px solid rgba(255,255,255,.1);border-radius:10px;color:#8b9bad;font-size:13px;padding:10px 12px;cursor:pointer;display:flex;align-items:center;gap:6px}
.gr-token-ms-ctrl.has{color:#dce7f5}
.gr-token-ms-ctrl::after{content:'▾';margin-left:auto;color:#6f7f93}
.gr-token-ms-pop{position:absolute;top:calc(100% + 6px);left:0;right:0;background:#131c27;border:1px solid rgba(255,255,255,.12);border-radius:12px;box-shadow:0 18px 46px rgba(0,0,0,.5);z-index:20;overflow:hidden}
.gr-token-ms-search{width:100%;box-sizing:border-box;background:#0f1620;border:0;border-bottom:1px solid rgba(255,255,255,.08);color:#e6edf6;font-size:13px;padding:10px 12px;outline:none}
.gr-token-ms-actions{display:flex;gap:12px;padding:8px 12px;border-bottom:1px solid rgba(255,255,255,.07)}
.gr-token-ms-actions button{border:0;background:none;color:#8fbaff;font-size:12px;cursor:pointer;padding:0}
.gr-token-ms-list{max-height:220px;overflow-y:auto;padding:6px}
.gr-token-ms-item{display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:8px;font-size:13px;color:#c3cfdd;cursor:pointer}
.gr-token-ms-item:hover{background:rgba(106,168,255,.1)}
.gr-token-ms-item input{accent-color:#5b8def;cursor:pointer}
.gr-token-ms-empty{padding:18px;text-align:center;color:#7b8a9e;font-size:12.5px}
.gr-token-foot{display:flex;justify-content:flex-end;gap:10px;padding:16px 22px;border-top:1px solid rgba(255,255,255,.07);background:#101823;flex-shrink:0}
.gr-token-btn{border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.04);color:#c3cfdd;font-size:13.5px;padding:10px 20px;border-radius:10px;cursor:pointer;transition:all .15s;display:inline-flex;align-items:center;gap:7px}
.gr-token-btn:hover{background:rgba(255,255,255,.09)}
.gr-token-btn.primary{background:#3d7ef0;border-color:#3d7ef0;color:#fff;font-weight:550}
.gr-token-btn.primary:hover{background:#5290f5}
.gr-token-btn:disabled{opacity:.6;cursor:wait}
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function notify(message) {
  if (window.grToast) window.grToast(String(message));
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function field(labelText, control, { required = false, hint = '' } = {}) {
  const wrapper = el('div', 'gr-token-field');
  const label = el('label', 'gr-token-label', labelText);
  if (required) label.appendChild(el('b', '', '*'));
  wrapper.append(label, control);
  if (hint) wrapper.appendChild(el('div', 'gr-token-hint', hint));
  return wrapper;
}

function input(type, value, placeholder) {
  const node = el('input', 'gr-token-input');
  node.type = type;
  if (value != null) node.value = value;
  if (placeholder) node.placeholder = placeholder;
  return node;
}

function switchControl(checked, onChange) {
  const sw = el('button', `gr-token-switch${checked ? ' on' : ''}`);
  sw.type = 'button';
  sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-checked', String(Boolean(checked)));
  sw.addEventListener('click', () => {
    const next = !sw.classList.contains('on');
    sw.classList.toggle('on', next);
    sw.setAttribute('aria-checked', String(next));
    onChange?.(next);
  });
  return sw;
}

function randomSuffix() {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 6; i += 1) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}

function card(accent, icon, title, subtitle) {
  const section = el('section', 'gr-token-card');
  const head = el('div', 'gr-token-card-head');
  head.appendChild(el('div', `gr-token-ico ${accent}`, icon));
  const text = el('div');
  text.appendChild(el('div', 'gr-token-card-title', title));
  text.appendChild(el('div', 'gr-token-card-sub', subtitle));
  head.appendChild(text);
  section.appendChild(head);
  return section;
}

function modelMultiSelect(initial) {
  const selected = new Set(initial);
  const root = el('div', 'gr-token-ms');
  const ctrl = el('button', 'gr-token-ms-ctrl');
  ctrl.type = 'button';
  const pop = el('div', 'gr-token-ms-pop');
  pop.hidden = true;
  const search = el('input', 'gr-token-ms-search');
  search.placeholder = '搜索模型名称';
  const actions = el('div', 'gr-token-ms-actions');
  const list = el('div', 'gr-token-ms-list');
  let allModels = [];
  const syncCtrl = () => {
    const names = [...selected];
    ctrl.classList.toggle('has', names.length > 0);
    ctrl.textContent = names.length
      ? `已选 ${names.length} 个模型：${names.slice(0, 2).join('、')}${names.length > 2 ? ' 等' : ''}`
      : '请选择该令牌支持的模型，留空支持所有模型';
  };
  const renderList = () => {
    const keyword = search.value.trim().toLowerCase();
    list.replaceChildren();
    const rows = allModels.filter((name) => name.toLowerCase().includes(keyword));
    if (!rows.length) {
      list.appendChild(el('div', 'gr-token-ms-empty', allModels.length ? '没有匹配的模型' : '模型加载中…'));
      return;
    }
    rows.forEach((name) => {
      const item = el('label', 'gr-token-ms-item');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = selected.has(name);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(name);
        else selected.delete(name);
        syncCtrl();
      });
      item.append(checkbox, el('span', '', name));
      list.appendChild(item);
    });
  };
  const selectAll = el('button', '', '全选当前结果');
  selectAll.type = 'button';
  selectAll.addEventListener('click', () => {
    const keyword = search.value.trim().toLowerCase();
    allModels.filter((name) => name.toLowerCase().includes(keyword)).forEach((name) => selected.add(name));
    syncCtrl();
    renderList();
  });
  const clear = el('button', '', '清空选择');
  clear.type = 'button';
  clear.addEventListener('click', () => {
    selected.clear();
    syncCtrl();
    renderList();
  });
  actions.append(selectAll, clear);
  search.addEventListener('input', renderList);
  pop.append(search, actions, list);
  ctrl.addEventListener('click', () => {
    pop.hidden = !pop.hidden;
    if (!pop.hidden) {
      renderList();
      search.focus();
    }
  });
  const onOutside = (event) => {
    if (!root.contains(event.target)) pop.hidden = true;
  };
  document.addEventListener('click', onOutside, true);
  root.append(ctrl, pop);
  syncCtrl();
  getJson('/api/user/models')
    .then((data) => {
      const rows = Array.isArray(data) ? data : data?.items || data?.models || [];
      allModels = rows
        .map((item) => (typeof item === 'string' ? item : item?.model_name || item?.id || item?.name))
        .filter(Boolean)
        .sort();
      renderList();
    })
    .catch(() => {
      allModels = [];
      list.replaceChildren(el('div', 'gr-token-ms-empty', '模型列表读取失败'));
    });
  return {
    root,
    values: () => [...selected],
    dispose: () => document.removeEventListener('click', onOutside, true),
  };
}

export function openTokenEditor(token, onSaved) {
  ensureStyle();
  const isEdit = Boolean(token?.id);
  const mask = el('div', 'pm-mask open gr-operation-modal gr-token-mask');
  const sheet = el('aside', 'gr-token-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  mask.appendChild(sheet);
  const disposers = [];
  const close = () => {
    disposers.forEach((dispose) => dispose());
    mask.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && mask.isConnected) close();
  };
  document.addEventListener('keydown', onKey);
  mask.addEventListener('click', (event) => {
    if (event.target === mask) close();
  });

  const head = el('header', 'gr-token-head');
  head.appendChild(el('span', `gr-token-tag${isEdit ? ' edit' : ''}`, isEdit ? '更新' : '新建'));
  head.appendChild(el('h3', '', isEdit ? '更新令牌信息' : '创建新的令牌'));
  const closeButton = el('button', 'gr-token-x', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', '关闭');
  closeButton.addEventListener('click', close);
  head.appendChild(closeButton);

  const body = el('div', 'gr-token-body');
  const state = {
    expirationMode: token && Number(token.expired_time) > 0 ? 'custom' : 'never',
    unlimited: token ? Boolean(token.unlimited_quota) : true,
    crossGroupRetry: Boolean(token?.cross_group_retry),
    group: token?.group || 'default',
  };

  // ---- 基本信息 -------------------------------------------------------
  const basic = card('blue', '⚿', '基本信息', '设置令牌的基本信息');
  const nameInput = input('text', token?.name || '', '请输入名称');
  basic.appendChild(field('名称', nameInput, { required: true }));

  const groupSelect = el('select', 'gr-token-select');
  groupSelect.appendChild(new Option('分组加载中…', ''));
  basic.appendChild(field('令牌分组', groupSelect));

  const crossRow = el('div', 'gr-token-switch-row');
  const crossSwitch = switchControl(state.crossGroupRetry, (next) => {
    state.crossGroupRetry = next;
  });
  crossRow.append(crossSwitch, el('span', 'gr-token-switch-text', '跨分组重试'));
  const crossField = field('跨分组重试', crossRow, {
    hint: '开启后，当前分组渠道失败时会按顺序尝试下一个分组的渠道',
  });
  crossField.hidden = true;
  basic.appendChild(crossField);

  const expirationTabs = el('div', 'gr-token-tabs');
  const neverTab = el('button', 'gr-token-tab', '永不过期');
  const customTab = el('button', 'gr-token-tab', '自定义时间');
  [neverTab, customTab].forEach((tab) => { tab.type = 'button'; });
  expirationTabs.append(neverTab, customTab);
  basic.appendChild(field('过期方式', expirationTabs));

  const expiredInput = input('datetime-local', '', '请选择过期时间');
  const toLocalInput = (date) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };
  if (token && Number(token.expired_time) > 0) {
    expiredInput.value = toLocalInput(new Date(Number(token.expired_time) * 1000));
  }
  const customField = field('过期时间', expiredInput);
  const quickRow = el('div', 'gr-token-chips');
  [['一个月', 30 * 86400], ['一天', 86400], ['一小时', 3600]].forEach(([label, seconds]) => {
    const chip = el('button', 'gr-token-chip', label);
    chip.type = 'button';
    chip.addEventListener('click', () => {
      expiredInput.value = toLocalInput(new Date(Date.now() + seconds * 1000));
    });
    quickRow.appendChild(chip);
  });
  customField.appendChild(quickRow);
  basic.appendChild(customField);

  const countInput = input('number', 1);
  countInput.min = '1';
  const countField = field('新建数量', countInput, {
    required: true,
    hint: '批量创建时会在名称后自动添加随机后缀',
  });
  if (!isEdit) basic.appendChild(countField);

  const syncExpiration = () => {
    neverTab.classList.toggle('on', state.expirationMode === 'never');
    customTab.classList.toggle('on', state.expirationMode === 'custom');
    customField.hidden = state.expirationMode !== 'custom';
  };
  neverTab.addEventListener('click', () => { state.expirationMode = 'never'; syncExpiration(); });
  customTab.addEventListener('click', () => { state.expirationMode = 'custom'; syncExpiration(); });
  syncExpiration();

  // ---- 额度设置 -------------------------------------------------------
  const quotaCard = card('green', '▤', '额度设置', '设置令牌可用额度和数量');
  const quotaInput = input(
    'number',
    token && !token.unlimited_quota ? (Number(token.remain_quota || 0) / QUOTA_PER_DOLLAR).toFixed(2) : 0,
    '请输入额度',
  );
  quotaInput.min = '0';
  quotaInput.step = '0.01';
  const quotaField = field('额度（$）', quotaInput);
  const quotaChips = el('div', 'gr-token-chips');
  [1, 10, 50, 100, 500].forEach((usd) => {
    const chip = el('button', 'gr-token-chip', `$${usd}`);
    chip.type = 'button';
    chip.addEventListener('click', () => { quotaInput.value = String(usd); });
    quotaChips.appendChild(chip);
  });
  quotaField.appendChild(quotaChips);
  quotaCard.appendChild(quotaField);
  const unlimitedRow = el('div', 'gr-token-switch-row');
  const unlimitedSwitch = switchControl(state.unlimited, (next) => {
    state.unlimited = next;
    quotaInput.disabled = next;
  });
  quotaInput.disabled = state.unlimited;
  unlimitedRow.append(unlimitedSwitch, el('span', 'gr-token-switch-text', '无限额度'));
  const unlimitedField = field('无限额度', unlimitedRow, {
    hint: '令牌的额度仅用于限制令牌本身的最大额度使用量，实际的使用受到账户的剩余额度限制',
  });
  quotaCard.appendChild(unlimitedField);

  // ---- 访问限制 -------------------------------------------------------
  const accessCard = card('purple', '⚷', '访问限制', '设置令牌的访问限制');
  const models = modelMultiSelect(
    token?.model_limits ? String(token.model_limits).split(',').filter(Boolean) : [],
  );
  disposers.push(models.dispose);
  accessCard.appendChild(field('模型限制列表', models.root, {
    hint: '非必要，不建议启用模型限制；留空支持所有模型',
  }));
  const ipsInput = el('textarea', 'gr-token-textarea');
  ipsInput.placeholder = '允许的IP，一行一个，不填写则不限制';
  ipsInput.value = token?.allow_ips || '';
  accessCard.appendChild(field('IP白名单（支持CIDR表达式）', ipsInput, {
    hint: '请勿过度信任此功能，IP可能被伪造，请配合nginx和cdn等网关使用',
  }));

  body.append(basic, quotaCard, accessCard);

  const foot = el('footer', 'gr-token-foot');
  const submitButton = el('button', 'gr-token-btn primary', isEdit ? '保存修改' : '提交');
  submitButton.type = 'button';
  const cancelButton = el('button', 'gr-token-btn', '取消');
  cancelButton.type = 'button';
  cancelButton.addEventListener('click', close);
  foot.append(submitButton, cancelButton);

  sheet.append(head, body, foot);
  document.body.appendChild(mask);

  // 与管理员端一致：仅展示当前用户所在分组。
  getJson('/api/user/self')
    .then(async (self) => {
      const userGroup = self?.group || token?.group || 'default';
      state.group = userGroup;
      let desc = userGroup;
      try {
        const groups = await getJson('/api/user/self/groups');
        const info = groups?.[userGroup];
        if (info?.desc) desc = `${info.desc}（${userGroup}）`;
      } catch {
        // 分组描述不可用时仍允许按当前分组创建。
      }
      groupSelect.replaceChildren(new Option(desc, userGroup));
      crossField.hidden = userGroup !== 'auto';
    })
    .catch(() => {
      groupSelect.replaceChildren(new Option(state.group, state.group));
    });

  const buildPayload = (name) => {
    let expiredTime = NEVER_EXPIRES;
    if (state.expirationMode === 'custom') {
      const parsed = expiredInput.value ? new Date(expiredInput.value) : null;
      if (!parsed || Number.isNaN(parsed.getTime())) {
        throw new Error('请选择过期时间');
      }
      expiredTime = Math.floor(parsed.getTime() / 1000);
      if (expiredTime <= Math.floor(Date.now() / 1000)) {
        throw new Error('过期时间不能早于当前时间！');
      }
    }
    const selectedModels = models.values();
    return {
      ...(token || {}),
      name,
      group: state.group || groupSelect.value || 'default',
      expired_time: expiredTime,
      remain_quota: state.unlimited
        ? 0
        : Math.round(Math.max(0, Number(quotaInput.value) || 0) * QUOTA_PER_DOLLAR),
      unlimited_quota: state.unlimited,
      model_limits_enabled: selectedModels.length > 0,
      model_limits: selectedModels.join(','),
      allow_ips: ipsInput.value.trim() || null,
      cross_group_retry: state.crossGroupRetry,
    };
  };

  submitButton.addEventListener('click', async () => {
    await runHostAction(submitButton, async () => {
      try {
        if (isEdit) {
          const name = nameInput.value.trim();
          if (!name) {
            notify('请输入名称');
            nameInput.focus();
            return;
          }
          await writeJson('put', '/api/token/', { ...buildPayload(name), id: token.id });
          close();
          notify('令牌更新成功！');
          await onSaved?.();
          return;
        }
        const count = Math.max(1, Math.floor(Number(countInput.value) || 1));
        const baseName = nameInput.value.trim() === '' ? 'default' : nameInput.value.trim();
        let successCount = 0;
        for (let i = 0; i < count; i += 1) {
          const name = i !== 0 || nameInput.value.trim() === ''
            ? `${baseName}-${randomSuffix()}`
            : baseName;
          try {
            await writeJson('post', '/api/token/', buildPayload(name));
            successCount += 1;
          } catch (error) {
            notify(hostErrorMessage(error, '创建令牌失败'));
            break;
          }
        }
        if (successCount > 0) {
          close();
          notify(`已创建 ${successCount} 个令牌，点击列表中的密钥即可复制完整密钥`);
          await onSaved?.();
        }
      } catch (error) {
        notify(hostErrorMessage(error, '保存令牌失败'));
      }
    }, { loadingText: '提交中…' });
  });
}
