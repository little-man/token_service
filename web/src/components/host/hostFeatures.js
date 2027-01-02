/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 *
 * Real authentication, key selection and chat transport for the mounted
 * Gemrouter prototype. Visual markup stays in the extracted prototype.
 */

import { SSE } from 'sse.js';
import {
  getJson,
  writeJson,
  hasHostSession,
  hostErrorMessage,
  syncMarketHeadline,
  withApiKeyPrefix,
} from './hostData';
import {
  isGoogleOIDCProvider,
  onGitHubOAuthClicked,
  onOIDCClicked,
} from '../../helpers';
import { getUserIdFromLocalStorage } from '../../helpers/appBasics';
import { initHostConsole } from './hostConsole';
import { initHostAccount } from './hostAccount';
import {
  acceptHostLogin,
  getHostAuthPath,
  initHostSession,
} from './hostSession';
import { runHostAction, syncConsoleSidebar } from './hostUI';
import { unmountConsolePasswordFields } from './hostMarkupSafety';
import { mergeAdminConfig } from '../../hooks/common/useSidebar';

let activeFeatures = null;

function toast(message) {
  const text = String(message || '操作未完成');
  if (window.grToast) {
    window.grToast(text);
    return;
  }
  const element = document.getElementById('toast');
  if (!element) return;
  element.textContent = text;
  element.classList.add('on');
  clearTimeout(element._featureTimer);
  element._featureTimer = setTimeout(() => element.classList.remove('on'), 2400);
}

async function loadStatus() {
  try {
    return await getJson('/api/status');
  } catch {
    return {};
  }
}

function resolveAdminSidebarConfig(status) {
  try {
    const savedConfig = status?.SidebarModulesAdmin;
    return mergeAdminConfig(
      typeof savedConfig === 'string' ? JSON.parse(savedConfig) : savedConfig,
    );
  } catch {
    return mergeAdminConfig(null);
  }
}

function apiBaseFromStatus(status) {
  const server = String(status?.server_address || window.location.origin).replace(
    /\/$/,
    '',
  );
  return server.endsWith('/v1') ? server : `${server}/v1`;
}

function safeResourceURL(rawURL) {
  if (!rawURL) return null;
  try {
    const url = new URL(rawURL, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function createCleanupBag() {
  const listeners = [];
  const sources = new Set();
  return {
    listeners,
    sources,
    stopCurrent: null,
    listen(target, type, handler, options) {
      const guarded = function (event) {
        try {
          const result = handler.call(this, event);
          if (result && typeof result.catch === 'function') {
            result.catch((error) => toast(hostErrorMessage(error)));
          }
          return result;
        } catch (error) {
          toast(hostErrorMessage(error));
          return undefined;
        }
      };
      target?.addEventListener(type, guarded, options);
      listeners.push(() => target?.removeEventListener(type, guarded, options));
    },
    close() {
      this.stopCurrent?.();
      this.stopCurrent = null;
      sources.forEach((source) => source.close?.());
      sources.clear();
      listeners.reverse().forEach((cleanup) => cleanup());
    },
  };
}

function replaceControl(element) {
  if (!element) return null;
  const clone = element.cloneNode(true);
  element.replaceWith(clone);
  return clone;
}

function setNote(form, message, isError = true) {
  const note = form?.querySelector('.ath-note');
  if (!note) return;
  note.textContent = message || '';
  note.classList.toggle('on', Boolean(message));
  note.style.color = isError ? '' : 'var(--ok)';
}

function ensureTwoFAField(form) {
  if (form.querySelector('[data-gr-2fa]')) return;
  const label = document.createElement('label');
  label.className = 'ath-fld';
  label.dataset.gr2fa = 'true';
  const caption = document.createElement('span');
  caption.textContent = '两步验证码 / 备用码';
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.autocomplete = 'one-time-code';
  input.placeholder = '6 位验证码或 8 位备用码';
  input.name = '2fa_code';
  label.append(caption, input);
  form.querySelector('.ath-go')?.before(label);
  input.focus();
}

function initMarketSearchGuard(bag) {
  const input = document.getElementById('mkxQ');
  if (!input) return;
  input.value = '';
  input.setAttribute('readonly', '');
  const unlock = () => input.removeAttribute('readonly');
  bag.listen(input, 'pointerdown', unlock);
  bag.listen(input, 'focus', unlock);
  bag.listen(input, 'keydown', unlock);
}

function initAuth(bag, statusPromise, sessionOptions) {
  const modal = document.getElementById('authModal');
  if (!modal) return;

  const onClick = async (event) => {
    const target = event.target;
    const authEntry = target.closest?.('#authEntry');
    if (authEntry && hasHostSession()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      sessionOptions.navigate('/console');
      return;
    }
    const legal = target.closest?.('[data-legal]');
    if (legal) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.assign(
        legal.getAttribute('data-legal') === 'terms'
          ? '/user-agreement'
          : '/privacy-policy',
      );
      return;
    }
    const action = target.closest?.('[data-pane-toast]');
    if (!action || !modal.contains(action)) return;
    const label = action.textContent || '';
    if (/忘记密码|Forgot password/i.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.assign('/reset');
      return;
    }
    if (/Google/.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const status = await statusPromise;
      if (
        !status?.oidc_enabled ||
        !status?.oidc_client_id ||
        !isGoogleOIDCProvider(status?.oidc_authorization_endpoint)
      ) {
        setNote(action.closest('form'), '当前站点未开放 Google 登录');
        return;
      }
      try {
        await onOIDCClicked(
          status.oidc_authorization_endpoint,
          status.oidc_client_id,
        );
      } catch (error) {
        setNote(
          action.closest('form'),
          hostErrorMessage(error, 'Google 登录发起失败'),
        );
      }
      return;
    }
    if (/GitHub/.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const status = await statusPromise;
      if (!status?.github_oauth || !status?.github_client_id) {
        setNote(action.closest('form'), '当前站点未开放 GitHub 登录');
        return;
      }
      try {
        await onGitHubOAuthClicked(status.github_client_id);
      } catch (error) {
        setNote(action.closest('form'), hostErrorMessage(error, 'GitHub 登录发起失败'));
      }
    }
  };

  const onSubmit = async (event) => {
    const form = event.target.closest?.('.ath-pane');
    if (!form || !modal.contains(form)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const pane = form.getAttribute('data-pane');
    if (pane === 'signup') {
      window.location.assign(getHostAuthPath('/register'));
      return;
    }

    const email = form.elements.email?.value.trim() || '';
    const password = form.elements.password?.value || '';
    const button = form.querySelector('.ath-go');
    setNote(form, '');
    await runHostAction(button, async () => {
      try {
        const status = await statusPromise;
        if (status?.turnstile_check) {
          setNote(form, '当前环境需要安全验证，正在前往完整登录页');
          window.location.assign(getHostAuthPath());
          return;
        }
        if (status?.password_login_enabled === false) {
          throw new Error('当前站点未开放密码登录');
        }
        const requiresTwoFA = Boolean(form.dataset.grRequires2fa);
        if (requiresTwoFA) {
          const code = form.elements['2fa_code']?.value.trim() || '';
          if (!/^\d{6}$/.test(code) && !/^[A-Za-z0-9-]{8}$/.test(code)) {
            throw new Error('请输入 6 位验证码或 8 位备用码');
          }
          const data = await writeJson('post', '/api/user/login/2fa', { code });
          await acceptHostLogin(data, sessionOptions);
          return;
        }
        if (!email || !password) throw new Error('请输入邮箱和密码');
        if (password.length < 8) throw new Error('密码不少于 8 位');
        const data = await writeJson('post', '/api/user/login', {
          username: email,
          password,
        });
        if (data?.require_2fa) {
          form.dataset.grRequires2fa = 'true';
          ensureTwoFAField(form);
          setNote(form, '密码验证成功，请输入两步验证码', false);
          return;
        }
        await acceptHostLogin(data, sessionOptions);
      } catch (error) {
        setNote(form, hostErrorMessage(error, '登录失败，请检查输入后重试'));
      }
    }, { loadingText: '登录中…' });
  };

  bag.listen(window, 'click', onClick, true);
  bag.listen(modal, 'submit', onSubmit, true);
}

function initConnect(bag, statusPromise) {
  const originalOpen = window.grConnect;
  if (!originalOpen || !window.grConnectData) return;
  const toastElement = document.getElementById('toast');
  if (toastElement) toastElement.style.zIndex = '10000';
  let keys = [];
  let requestSequence = 0;

  async function readFullKey(index) {
    const item = keys[index];
    if (!item?.id || item.k) return;
    const result = await writeJson('post', `/api/token/${item.id}/key`, {});
    item.k = withApiKeyPrefix(result?.key);
  }

  async function renderSelected(index) {
    const sequence = ++requestSequence;
    const status = await statusPromise;
    try {
      await readFullKey(index);
      if (sequence !== requestSequence) return;
      window.grConnectData(keys, apiBaseFromStatus(status), index);
    } catch (error) {
      toast(hostErrorMessage(error, '密钥读取失败'));
    }
  }

  const selector = document.getElementById('cxKeySel');
  bag.listen(selector, 'change', () => {
    renderSelected(Number(selector.value)).catch(() => {});
  });

  window.grConnect = function (model) {
    if (!hasHostSession()) {
      window.GR_authOpen?.('login');
      return;
    }
    originalOpen(model);
    window.grConnectData([{ n: '正在读取密钥…', k: '', t: '' }], undefined, 0);
    const sequence = ++requestSequence;
    Promise.all([getJson('/api/token/?p=1&page_size=50'), statusPromise])
      .then(async ([data, status]) => {
        const items = data?.items || (Array.isArray(data) ? data : []);
        keys = items.map((item) => ({
          id: item.id,
          n: item.name || `API Key ${item.id}`,
          k: '',
          t: String(item.key || '').slice(-4),
        }));
        if (!keys.length) {
          if (sequence === requestSequence) {
            window.grConnectData([], apiBaseFromStatus(status), 0);
          }
          toast('暂无可用密钥，请先创建密钥');
          return;
        }
        await readFullKey(0);
        if (sequence === requestSequence) {
          window.grConnectData(keys, apiBaseFromStatus(status), 0);
        }
      })
      .catch((error) => {
        if (sequence === requestSequence) {
          window.grConnectData([], undefined, 0);
          toast(hostErrorMessage(error, '密钥列表读取失败'));
        }
      });
  };
}

function modelNamesFromResponse(data) {
  const rows = Array.isArray(data) ? data : data?.items || data?.models || [];
  return [
    ...new Set(
      rows
        .map((item) =>
          typeof item === 'string'
            ? item
            : item?.model_name || item?.model || item?.id || item?.name,
        )
        .filter(Boolean),
    ),
  ];
}

function replaceModelOptions(select, names, preferred) {
  if (!select) return;
  if (!names.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = '暂无可用模型';
    select.replaceChildren(option);
    return;
  }
  const selected = names.includes(preferred) ? preferred : names[0];
  select.replaceChildren(
    ...names.map((name) => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      option.selected = name === selected;
      return option;
    }),
  );
}

function appendChatMessage(log, who, text, mine, playground) {
  const item = document.createElement('div');
  item.className = playground ? `pg-msg ${mine ? 'me' : 'ai'}` : `msg${mine ? ' me' : ''}`;
  const heading = document.createElement(playground ? 'b' : 'span');
  if (!playground) heading.className = 'who';
  heading.textContent = who;
  const body = document.createElement('div');
  if (!playground) body.className = 'bd';
  body.textContent = text;
  item.append(heading, body);
  log.appendChild(item);
  log.scrollTop = log.scrollHeight;
  return { item, body };
}

function startMediaRequest(config) {
  const { bag, input, button, log, modelSelect, playground, scene } = config;
  const text = input?.value.trim();
  if (!text || !log) return;
  if (!hasHostSession()) {
    window.GR_authOpen?.('login');
    return;
  }
  if (!['image', 'video'].includes(scene)) {
    toast('当前后端未开放此生成场景');
    return;
  }
  if (bag.sources.size) return;
  const model = modelSelect?.value || '';
  if (!model) {
    toast('暂无该场景的可用模型');
    return;
  }
  input.value = '';
  appendChatMessage(log, '你', text, true, playground);
  const assistant = appendChatMessage(log, model, '正在提交生成任务…', false, playground);
  const originalLabel = button?.textContent || '生成';
  let stopped = false;
  let settled = false;
  const operation = {
    close() {
      stopped = true;
    },
  };
  bag.sources.add(operation);
  if (button) button.textContent = '停止';
  const finish = (error) => {
    if (settled) return;
    settled = true;
    bag.sources.delete(operation);
    if (bag.stopCurrent === stopCurrent) bag.stopCurrent = null;
    operation.close();
    if (button) button.textContent = originalLabel;
    if (error) assistant.body.textContent = `生成失败：${error}`;
    else if (stopped) assistant.body.textContent = '已停止等待结果；已提交任务的状态以任务记录为准';
  };
  const stopCurrent = () => finish();
  bag.stopCurrent = stopCurrent;
  const renderResult = (result) => {
    const rows = Array.isArray(result) ? result : result?.data || result?.images || [];
    const direct = result?.url || result?.result_url || result?.video_url;
    const urls = [
      ...(direct ? [direct] : []),
      ...rows.map(
        (item) => item?.url || item?.result_url || item?.video_url || item?.image_url,
      ),
    ].map(safeResourceURL).filter(Boolean);
    if (!urls.length) return false;
    assistant.body.replaceChildren();
    urls.forEach((url) => {
      if (scene === 'image') {
        const image = document.createElement('img');
        image.src = url;
        image.alt = '生成结果';
        image.style.maxWidth = '100%';
        image.style.height = 'auto';
        assistant.body.appendChild(image);
      }
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = scene === 'video' ? '查看或下载生成视频' : '查看原图';
      link.style.display = 'block';
      assistant.body.appendChild(link);
    });
    return true;
  };
  const poll = async (taskId) => {
    const endpoint = scene === 'image'
      ? `/api/playground/images/generations/${encodeURIComponent(taskId)}`
      : `/api/playground/videos/${encodeURIComponent(taskId)}`;
    for (let attempt = 0; attempt < 90 && !stopped; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (stopped) break;
      const result = await getJson(endpoint);
      const status = String(result?.status || result?.state || '').toLowerCase();
      if (renderResult(result)) {
        finish();
        return;
      }
      if (/fail|error|cancel/.test(status)) {
        throw new Error(result?.fail_reason || result?.error?.message || '上游生成失败');
      }
      assistant.body.textContent = `生成中 ${result?.progress || ''}`.trim();
    }
    if (!stopped) throw new Error('任务等待超时，请稍后在任务记录中查看');
  };
  (async () => {
    try {
      const endpoint = scene === 'image'
        ? '/api/playground/images/generations'
        : '/api/playground/videos';
      const result = await writeJson('post', endpoint, scene === 'image'
        ? { model, prompt: text, n: 1, size: '1024x1024' }
        : {
            model,
            prompt: text,
            n: 1,
            size: '1920x1080',
            duration: 5,
            fps: 24,
            images: [],
            metadata: { duration: 5, resolution: '1080p', ratio: '16:9', generate_audio: true },
          });
      if (stopped) {
        finish();
        return;
      }
      if (renderResult(result)) {
        finish();
        return;
      }
      const taskId = result?.task_id || result?.id || result?.taskId;
      if (!taskId) throw new Error('生成接口未返回任务 ID 或产物');
      assistant.body.textContent = '任务已提交，正在等待结果…';
      await poll(taskId);
      if (!settled) finish();
    } catch (error) {
      finish(hostErrorMessage(error, '生成请求失败'));
    }
  })();
}

function startChatRequest(config) {
  const {
    bag,
    input,
    button,
    log,
    modelSelect,
    playground = false,
    scene = 'chat',
    temperature,
    maxTokens,
    systemPrompt,
    history,
  } = config;
  const text = input?.value.trim();
  if (!text || !log) return;
  if (!hasHostSession()) {
    window.GR_authOpen?.('login');
    return;
  }
  if (scene !== 'chat') {
    startMediaRequest(config);
    return;
  }
  if (bag.sources.size) return;

  const model = modelSelect?.value || '';
  if (!model) {
    toast('暂无可用模型');
    return;
  }
  input.value = '';
  appendChatMessage(log, playground ? '你' : '你', text, true, playground);
  const assistant = appendChatMessage(log, model, '', false, playground);
  const payload = {
    model,
    messages: [...(history || []), { role: 'user', content: text }],
    stream: true,
  };
  const system = systemPrompt?.value?.trim();
  if (system) payload.messages.unshift({ role: 'system', content: system });
  const temperatureValue = Number(temperature?.value);
  if (Number.isFinite(temperatureValue)) payload.temperature = temperatureValue;
  const maxTokensValue = Number(maxTokens?.value);
  if (Number.isFinite(maxTokensValue) && maxTokensValue > 0) {
    payload.max_tokens = maxTokensValue;
  }

  const source = new SSE('/api/playground/chat/completions', {
    headers: {
      'Content-Type': 'application/json',
      'New-Api-User': getUserIdFromLocalStorage(),
    },
    method: 'POST',
    payload: JSON.stringify(payload),
  });
  bag.sources.add(source);
  const originalLabel = button?.textContent || '发送';
  if (button) button.textContent = '停止';
  let completed = false;
  let usage = null;

  const finish = (error) => {
    if (!bag.sources.has(source)) return;
    bag.sources.delete(source);
    source.close();
    if (completed && history && assistant.body.textContent) {
      // 保留多轮对话上下文，后续请求会带上这段历史。
      history.push(
        { role: 'user', content: text },
        { role: 'assistant', content: assistant.body.textContent },
      );
    }
    if (bag.stopCurrent === stopCurrent) bag.stopCurrent = null;
    if (button) button.textContent = originalLabel;
    if (error && !completed) {
      assistant.body.textContent = `请求失败：${error}`;
    }
    if (usage && !playground) {
      const total = Number(usage.total_tokens || 0);
      if (total > 0) {
        assistant.heading.textContent = `${model} · ${total} tokens`;
      }
    }
    if (usage && playground) {
      const usageRow = document.createElement('div');
      usageRow.className = 'pg-cost';
      usageRow.textContent = `in ${Number(usage.prompt_tokens || 0)} tokens · out ${Number(usage.completion_tokens || 0)} tokens`;
      assistant.item.appendChild(usageRow);
    }
  };
  const stopCurrent = () => {
    completed = true;
    finish();
  };
  bag.stopCurrent = stopCurrent;

  source.addEventListener('message', (event) => {
    if (event.data === '[DONE]') {
      completed = true;
      finish();
      return;
    }
    try {
      const data = JSON.parse(event.data);
      if (data.error) throw new Error(data.error.message || '上游请求失败');
      const delta = data.choices?.[0]?.delta;
      const chunk = delta?.content ?? data.choices?.[0]?.message?.content ?? '';
      if (chunk) {
        assistant.body.textContent += chunk;
        log.scrollTop = log.scrollHeight;
      }
      if (data.usage) usage = data.usage;
    } catch (error) {
      finish(error.message);
    }
  });
  source.addEventListener('error', () => {
    finish(completed ? null : '连接中断或上游返回错误');
  });
}

function initTrial(bag) {
  const originalSend = document.getElementById('sendBtn');
  const originalInput = document.getElementById('chatIn');
  const log = document.getElementById('chatLog');
  const modelSelect = document.getElementById('mSel');
  if (!originalSend || !originalInput || !log || !modelSelect) return;
  const send = replaceControl(originalSend);
  const input = replaceControl(originalInput);
  let scene = sessionStorage.getItem('gr-try-scene') || 'chat';
  let modelsLoaded = false;

  const loadModels = async () => {
    if (modelsLoaded) return;
    modelsLoaded = true;
    modelSelect.disabled = true;
    modelSelect.setAttribute('aria-busy', 'true');
    modelSelect.replaceChildren(new Option('模型加载中…', ''));
    try {
      const data = await getJson(
        hasHostSession() ? '/api/user/models' : '/api/pricing',
      );
      let names = modelNamesFromResponse(data);
      if (scene === 'image') names = names.filter((name) => /image|seedream|flux|dall/i.test(name));
      if (scene === 'video') names = names.filter((name) => /video|seedance|veo|kling|sora/i.test(name));
      if (scene === 'music') names = names.filter((name) => /music|suno|audio|tts/i.test(name));
      replaceModelOptions(
        modelSelect,
        names,
        sessionStorage.getItem('gr-try-model') || modelSelect.value,
      );
    } catch (error) {
      modelsLoaded = false;
      replaceModelOptions(modelSelect, []);
      toast(hostErrorMessage(error, '模型列表读取失败'));
    } finally {
      modelSelect.disabled = false;
      modelSelect.removeAttribute('aria-busy');
    }
  };

  const sendMessage = () =>
    startChatRequest({
      bag,
      input,
      button: send,
      log,
      modelSelect,
      scene,
      temperature: document.getElementById('temp'),
      maxTokens: document.getElementById('mtok'),
      systemPrompt: document.getElementById('sys'),
    });

  bag.listen(send, 'click', (event) => {
    if (bag.stopCurrent) {
      event.preventDefault();
      event.stopImmediatePropagation();
      bag.stopCurrent();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    sendMessage();
  });
  bag.listen(input, 'keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
  bag.listen(document, 'click', (event) => {
    const card = event.target.closest?.('#t16Cards [data-scene]');
    if (!card) return;
    bag.stopCurrent?.();
    bag.stopCurrent = null;
    scene = card.getAttribute('data-scene') || 'chat';
    modelsLoaded = false;
    setTimeout(() => {
      log.replaceChildren();
      const cost = document.getElementById('t16Cost');
      if (cost && hasHostSession()) cost.textContent = '以实际用量为准';
      loadModels();
    }, 0);
  });
  bag.listen(window, 'gr:routechange', (event) => {
    if (event.detail?.page === 'trial') {
      scene = sessionStorage.getItem('gr-try-scene') || 'chat';
      modelsLoaded = false;
      setTimeout(() => {
        if (!document.getElementById('t16Work')?.hidden) log.replaceChildren();
        loadModels();
      }, 180);
    } else {
      bag.stopCurrent?.();
      bag.stopCurrent = null;
      bag.sources.forEach((source) => source.close?.());
      bag.sources.clear();
    }
  });
  if (!document.getElementById('t16Work')?.hidden) log.replaceChildren();
  return { activate: loadModels };
}

function initConsolePlayground(bag) {
  const originalSend = document.getElementById('pgSend');
  const originalInput = document.getElementById('pgInput');
  const log = document.getElementById('pgStage');
  const modelSelect = document.getElementById('pgModel');
  if (!originalSend || !originalInput || !log || !modelSelect) return;
  const send = replaceControl(originalSend);
  const input = replaceControl(originalInput);
  const fresh = replaceControl(document.getElementById('pgNew'));
  const history = [];
  bag.listen(fresh, 'click', () => {
    history.length = 0;
    log.replaceChildren();
  });
  log.replaceChildren();
  const sendMessage = () =>
    startChatRequest({
      bag,
      input,
      button: send,
      log,
      modelSelect,
      playground: true,
      history,
      temperature: document.getElementById('pgTemp'),
      maxTokens: document.querySelector('#cs-playground input[type="number"]'),
    });
  bag.listen(send, 'click', (event) => {
    if (bag.stopCurrent) {
      event.preventDefault();
      event.stopImmediatePropagation();
      bag.stopCurrent();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    sendMessage();
  });
  bag.listen(input, 'keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
  const activate = async () => {
    if (!hasHostSession()) return;
    if (!log.childElementCount) {
      appendChatMessage(
        log,
        'Gemrouter',
        '请选择模型并输入消息，真实返回与 token 用量会显示在这里。',
        false,
        true,
      );
    }
    modelSelect.disabled = true;
    modelSelect.setAttribute('aria-busy', 'true');
    modelSelect.replaceChildren(new Option('模型加载中…', ''));
    try {
      const data = await getJson('/api/user/models');
      replaceModelOptions(modelSelect, modelNamesFromResponse(data), modelSelect.value);
    } catch (error) {
      console.error('[gemrouter-host] playground models unavailable', error);
      modelSelect.replaceChildren(new Option('模型暂不可用', ''));
    } finally {
      modelSelect.disabled = false;
      modelSelect.removeAttribute('aria-busy');
    }
  };
  return { activate };
}

export function initHostFeatures(options) {
  stopHostFeatures();
  const bag = createCleanupBag();
  const statusPromise = loadStatus();
  initHostSession(bag, options);
  initMarketSearchGuard(bag);
  initAuth(bag, statusPromise, options);
  initConnect(bag, statusPromise);
  let trialFeatures = null;
  let consoleFeatures = null;
  let accountFeatures = null;
  let playgroundFeatures = null;
  const activateRoute = (route) => {
    if (!route) return;
    if (route.page !== 'console' || route.sub !== 'personal') {
      unmountConsolePasswordFields(document.getElementById('cs-personal'));
    }
    if (route.page === 'trial') {
      trialFeatures ||= initTrial(bag);
      trialFeatures?.activate()?.catch((error) => {
        console.error('[gemrouter-host] trial models unavailable', error);
      });
      return;
    }
    if (route.page !== 'console' || !hasHostSession()) return;
    consoleFeatures ||= initHostConsole(bag);
    accountFeatures ||= initHostAccount(bag, statusPromise);
    consoleFeatures?.activate(route.sub);
    accountFeatures?.activate(route.sub, options.getCurrentUser?.());
    if (route.sub === 'playground') {
      playgroundFeatures ||= initConsolePlayground(bag);
      playgroundFeatures?.activate();
    }
  };
  bag.listen(window, 'gr:routechange', (event) => activateRoute(event.detail));
  bag.listen(window, 'gr:lang', () => syncMarketHeadline());
  statusPromise.then((status) => {
    syncConsoleSidebar(resolveAdminSidebarConfig(status));
    const base = apiBaseFromStatus(status);
    document.querySelectorAll('#p-docs .docs-code').forEach((block) => {
      block.textContent = block.textContent.replaceAll(
        'https://api.gemrouter.ai/v1',
        base,
      );
    });
    document.querySelectorAll('#cs-token .cn-bar code').forEach((element) => {
      element.textContent = base;
    });
    document.querySelectorAll('#cs-dashboard .cn-card').forEach((card) => {
      if (card.querySelector('.t')?.textContent === 'API 信息') {
        const value = card.querySelector('.v');
        if (value) value.textContent = base;
      }
    });
  });
  activeFeatures = bag;
}

export function stopHostFeatures() {
  document
    .querySelectorAll('.gr-account-modal, .gr-operation-modal')
    .forEach((element) => element.remove());
  if (!activeFeatures) return;
  activeFeatures.close();
  activeFeatures = null;
}
