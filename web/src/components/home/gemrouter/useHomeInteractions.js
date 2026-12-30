/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { copy } from '../../../helpers/utils';
import { trackEvent } from '../../../helpers/tracking';
import { createCodeExamples, getApiBaseURL } from '../landing/code-examples';
import {
  BUDGET_CASES,
  BUDGET_LEVELS,
  COST_SCENARIOS,
  createPrototypeApiExamples,
  createPrototypeSdkExamples,
  HOME_LANGUAGES,
  MODEL_GROUPS,
} from './homeConfig';
import {
  applyHomeLanguage,
  localizeHomeText,
  setHomeText,
} from './prototypeLocale';

const money = (value) => `$${Math.round(value).toLocaleString('en-US')}`;
const HOME_ANCHOR_TARGETS = {
  top: 'home-hero',
  quick: 'home-quick-start',
  routing: 'home-routing',
  cost: 'home-cost',
  compliance: 'home-compatibility',
  budget: 'home-budget',
  ecosystem: 'home-ecosystem',
  plans: 'home-plans',
  integration: 'home-steps',
};
const escapeHTML = (value) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[character],
  );
const highlight = (code) =>
  escapeHTML(code)
    .replace(/^(\s*(?:#|\/\/).*)$/gm, '<span class="c">$1</span>')
    .replace(/(&quot;.*?&quot;|&#039;.*?&#039;)/g, '<span class="s">$1</span>');

export default function useHomeInteractions(
  rootRef,
  { serverAddress, language, i18n },
) {
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;
  const actualTheme = 'dark';
  const live = useRef({});
  const refreshCode = useRef(null);
  const baseURL = getApiBaseURL(serverAddress, window.location.origin);
  const fallbackExamples = createCodeExamples(baseURL);
  const examples = createPrototypeApiExamples(baseURL, fallbackExamples);
  const sdkExamples = createPrototypeSdkExamples(baseURL, fallbackExamples);
  live.current = { language, i18n, examples, sdkExamples, actualTheme };

  useEffect(() => refreshCode.current?.(), [serverAddress]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll('.hn a[data-to]').forEach((link) => {
      const target = link.getAttribute('data-to').replace(/^#/, '');
      const active =
        target === '/'
          ? location.pathname === '/'
          : location.pathname.startsWith(target);
      link.classList.toggle('on', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }, [location.pathname, rootRef]);

  useEffect(() => {
    if (location.pathname !== '/') return undefined;
    let anchor = '';
    try {
      anchor = decodeURIComponent(location.hash.replace(/^#/, ''));
    } catch {
      return undefined;
    }
    const targetId = HOME_ANCHOR_TARGETS[anchor];
    if (!targetId) return undefined;
    const frame = window.requestAnimationFrame(() => {
      rootRef.current?.querySelector(`#${targetId}`)?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
        block: 'start',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.hash, rootRef]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const timers = new Set();
    const animationFrames = new Set();
    const numberAnimations = new Map();
    let selectedCase = 'support';
    let selectedLevel = 'standard';
    let currentCode = 'curl';
    let currentSdkCode = 'python';
    const get = (selector) => root.querySelector(selector);
    const getAll = (selector) => [...root.querySelectorAll(selector)];
    getAll('svg:not([role="img"])').forEach((svg) =>
      svg.setAttribute('aria-hidden', 'true'),
    );

    const later = (callback, delay) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
      return timer;
    };
    const localize = (text) =>
      localizeHomeText(text, live.current.language, live.current.i18n);
    const animateNumber = (
      element,
      target,
      formatter = money,
      immediate = false,
    ) => {
      if (!element) return;
      const previousFrame = numberAnimations.get(element);
      if (previousFrame) cancelAnimationFrame(previousFrame);
      const parsed = Number(element.textContent.replace(/[^0-9.-]/g, ''));
      const start = Number.isFinite(parsed) ? parsed : target;
      if (
        immediate ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        element.textContent = formatter(target);
        return;
      }
      const started = performance.now();
      const tick = (now) => {
        const progress = Math.min(1, (now - started) / 600);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = formatter(start + (target - start) * eased);
        if (progress < 1) {
          const frame = requestAnimationFrame(tick);
          numberAnimations.set(element, frame);
          animationFrames.add(frame);
        } else {
          numberAnimations.delete(element);
        }
      };
      const frame = requestAnimationFrame(tick);
      numberAnimations.set(element, frame);
      animationFrames.add(frame);
    };

    const renderCode = (target, languageId) => {
      const pre = get(target === 'api' ? '#codeBox' : '#sdkCode');
      if (pre) {
        const source =
          target === 'sdk' ? live.current.sdkExamples : live.current.examples;
        pre.innerHTML = DOMPurify.sanitize(
          highlight(source[languageId] || source.curl || source.python),
        );
      }
    };
    const selectCode = (target, languageId) => {
      const attribute = target === 'api' ? 'data-code' : 'data-sdk';
      getAll(`[${attribute}]`).forEach((button) => {
        button.classList.toggle(
          'on',
          button.getAttribute(attribute) === languageId,
        );
      });
      if (target === 'api') currentCode = languageId;
      else currentSdkCode = languageId;
      renderCode(target, languageId);
      trackEvent('quickstart_lang_switch', { lang_type: languageId });
    };
    refreshCode.current = () => {
      renderCode('api', currentCode);
      renderCode('sdk', currentSdkCode);
    };
    renderCode('api', currentCode);
    renderCode('sdk', currentSdkCode);

    const flash = (button, succeeded = true) => {
      if (!button) return;
      if (!button.dataset.originalLabel) {
        button.dataset.originalLabel = button.textContent;
      }
      button.textContent = succeeded ? 'Copied' : 'Failed';
      later(() => {
        button.textContent = button.dataset.originalLabel;
      }, 1200);
    };
    const copyValue = async (button, value, target) => {
      const succeeded = await copy(value);
      flash(button, succeeded);
      trackEvent('quickstart_copy', { target });
    };

    const renderModels = (category) => {
      const box = get(`[data-mdl="${category}"]`);
      const group = MODEL_GROUPS[category];
      if (!box || !group) return;
      box.innerHTML = DOMPurify.sanitize(
        group.items
          .map(
            ([name, provider, discount]) =>
              `<a class="fcard" href="#" data-to="#/market"><span class="fl"><span class="gr-model-monogram" aria-hidden="true">${name.slice(0, 1)}</span></span><span class="fi"><span class="fn">${name}</span><span class="fp" style="display:block">${provider}</span></span><span class="fo">${discount}</span></a>`,
          )
          .join(''),
      );
      const count = get(`[data-mdlcount="${category}"]`);
      if (count) {
        count.innerHTML = DOMPurify.sanitize(
          `<b>${group.label}</b> <span>· ${group.items.length} model families, ${group.total} models</span>`,
        );
      }
      applyHomeLanguage(root, live.current.language, live.current.i18n);
    };
    const showCategory = (category) => {
      getAll('[data-qs]').forEach((button) => {
        const selected = button.getAttribute('data-qs') === category;
        button.classList.toggle('on', selected);
        button.setAttribute('aria-selected', String(selected));
      });
      getAll('#qsBody > [data-pane]').forEach((pane) => {
        pane.hidden = pane.getAttribute('data-pane') !== category;
      });
      if (!['api', 'sdk'].includes(category)) renderModels(category);
    };
    getAll('[data-qs]').forEach((button) => {
      button.setAttribute('role', 'tab');
      button.setAttribute(
        'aria-selected',
        String(button.classList.contains('on')),
      );
    });

    const updateCost = (scenario, immediate = false) => {
      const data = COST_SCENARIOS[scenario] || COST_SCENARIOS.support;
      getAll('[data-cc]').forEach((button) => {
        button.classList.toggle(
          'on',
          button.getAttribute('data-cc') === scenario,
        );
      });
      animateNumber(get('#fixedP'), data.fixed, money, immediate);
      animateNumber(get('#routeP'), data.route, money, immediate);
      const bar = get('#bar2');
      if (bar)
        bar.style.width = `${Math.max(2, (data.route / data.fixed) * 100)}%`;
    };

    const segments = get('#seg');
    if (segments && !segments.children.length) {
      segments.innerHTML = '<i></i>'.repeat(40);
    }
    const budgetMoney = (value) => `$${value.toFixed(1)}`;
    const budgetTitleMoney = (value) =>
      `$${Math.round(value).toLocaleString('en-US')}`;
    const updateBudget = (immediate = false) => {
      const level = BUDGET_LEVELS[selectedLevel];
      const useCase = BUDGET_CASES[selectedCase];
      const amount = useCase.amounts[level.index];
      const credit = amount * 1.05;
      const estimated = amount * 0.833;
      const remaining = amount - estimated;
      animateNumber(get('#tuAmt'), amount, budgetTitleMoney, immediate);
      animateNumber(get('#credit'), credit, budgetMoney, immediate);
      animateNumber(get('#mCost'), estimated, budgetMoney, immediate);
      animateNumber(get('#remain'), remaining, budgetMoney, immediate);
      setHomeText(
        get('#budgetStart'),
        `Get started with ${budgetMoney(amount)} ↗`,
        live.current.language,
        live.current.i18n,
        `${budgetMoney(amount)} 即可开始 ↗`,
      );
      const tokens = get('#mTokens');
      if (tokens) tokens.textContent = `${level.tokens}M`;
      const summary = `${useCase.name} · ${level.label} usage`;
      const chineseSummary = `${localize(useCase.name)} · ${localize(level.label)}使用`;
      setHomeText(
        get('#tuSub'),
        summary,
        live.current.language,
        live.current.i18n,
        chineseSummary,
      );
      const detail = `${useCase.detail} · Input/output ratio ≈ ${useCase.ratio}`;
      const chineseDetail = `${useCase.detailZh} · 输入输出比 ≈ ${useCase.ratio}`;
      setHomeText(
        get('#tuSub2'),
        detail,
        live.current.language,
        live.current.i18n,
        chineseDetail,
      );
      const count = Math.round(
        segments?.children.length *
          Math.min(1, amount ? estimated / amount : 0),
      );
      [...(segments?.children || [])].forEach((segment, index) => {
        segment.classList.toggle('on', index < count);
      });
      trackEvent('budget_change', {
        use_case: selectedCase,
        level: selectedLevel,
        amount,
      });
    };
    updateBudget(true);

    const languageMenu = get('#langMenu');
    if (languageMenu) {
      languageMenu.innerHTML = DOMPurify.sanitize(
        HOME_LANGUAGES.map(
          ([value, label]) =>
            `<button type="button" data-lang="${value}" role="menuitem">${label}</button>`,
        ).join(''),
      );
    }

    const motionPreference = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    );
    const syncMotionPreference = () => {
      getAll('svg').forEach((svg) => {
        if (motionPreference.matches) svg.pauseAnimations?.();
        else svg.unpauseAnimations?.();
      });
    };
    syncMotionPreference();
    motionPreference.addEventListener('change', syncMotionPreference);

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 },
    );
    getAll('.rv').forEach((element) => revealObserver.observe(element));

    const onScroll = () => {
      get('#hd')?.classList.toggle('sc', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const onClick = (event) => {
      const target = event.target;
      const languageButton = target.closest('[data-lang]');
      if (languageButton) {
        const value = languageButton.getAttribute('data-lang');
        const next = value === 'zh' ? 'zh-CN' : value;
        live.current.i18n.changeLanguage(next);
        languageMenu?.classList.remove('on');
        get('#langBtn')?.setAttribute('aria-expanded', 'false');
        trackEvent('lang_toggle', { to: next });
        return;
      }
      if (target.closest('#langBtn')) {
        event.stopPropagation();
        const open = languageMenu?.classList.toggle('on');
        get('#langBtn')?.setAttribute('aria-expanded', String(Boolean(open)));
        return;
      }
      if (!target.closest('#lang')) languageMenu?.classList.remove('on');
      if (target.closest('.gr-mobile-nav')) {
        const header = get('#hd');
        const open = header?.classList.toggle('gr-menu-open');
        const button = get('.gr-mobile-nav');
        button?.setAttribute('aria-expanded', String(Boolean(open)));
        document.body.style.overflow = open ? 'hidden' : '';
        return;
      }
      const anchor = target.closest('[data-anchor]');
      if (anchor) {
        const name = anchor.getAttribute('data-anchor');
        const targetId = HOME_ANCHOR_TARGETS[name];
        if (!targetId) return;
        event.preventDefault();
        const hash = `#${name}`;
        const currentLocation = locationRef.current;
        if (currentLocation.pathname === '/' && currentLocation.hash === hash) {
          get(`#${targetId}`)?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
              .matches
              ? 'auto'
              : 'smooth',
            block: 'start',
          });
        } else {
          navigate({ pathname: '/', search: currentLocation.search, hash });
        }
        return;
      }
      const codeButton = target.closest('[data-code], [data-sdk]');
      if (codeButton) {
        if (codeButton.hasAttribute('data-code')) {
          selectCode('api', codeButton.getAttribute('data-code'));
        } else {
          selectCode('sdk', codeButton.getAttribute('data-sdk'));
        }
        return;
      }
      const categoryButton = target.closest('[data-qs]');
      if (categoryButton) {
        showCategory(categoryButton.getAttribute('data-qs'));
        return;
      }
      const copyButton = target.closest('[data-copy]');
      if (copyButton) {
        const value =
          get(copyButton.getAttribute('data-copy'))?.textContent || '';
        copyValue(copyButton, value, copyButton.getAttribute('data-copy'));
        return;
      }
      if (target.closest('#copyCode') || target.closest('#sdkCopy')) {
        const api = Boolean(target.closest('#copyCode'));
        copyValue(
          get(api ? '#copyCode' : '#sdkCopy'),
          get(api ? '#codeBox' : '#sdkCode')?.textContent || '',
          api ? 'api_code' : 'sdk_code',
        );
        return;
      }
      const costButton = target.closest('[data-cc]');
      if (costButton) {
        const scenario = costButton.getAttribute('data-cc');
        updateCost(scenario);
        trackEvent('cost_tab_switch', { scene: scenario });
        return;
      }
      const caseButton = target.closest('[data-uc]');
      if (caseButton) {
        selectedCase = caseButton.getAttribute('data-uc');
        getAll('[data-uc]').forEach((button) => {
          const selected = button === caseButton;
          button.classList.toggle('on', selected);
          const label = button.textContent.replace(/^✓\s*/, '');
          button.textContent = selected ? `✓ ${label}` : label;
        });
        applyHomeLanguage(root, live.current.language, live.current.i18n);
        updateBudget();
        return;
      }
      const levelButton = target.closest('[data-lv]');
      if (levelButton) {
        selectedLevel = levelButton.getAttribute('data-lv');
        getAll('[data-lv]').forEach((button) => {
          button.classList.toggle('on', button === levelButton);
        });
        updateBudget();
        return;
      }
      const auth = target.closest('[data-auth]');
      if (auth) {
        event.preventDefault();
        navigate('/login');
        return;
      }
      const link = target.closest('[data-to], [data-nav]');
      if (link) {
        const destination =
          link.getAttribute('data-to') || link.getAttribute('href') || '';
        if (!destination || destination === '#') return;
        event.preventDefault();
        const path = destination.replace(/^#/, '');
        if (path === '/home') navigate('/');
        else if (path.startsWith('/')) navigate(path);
        else window.location.href = destination;
        const hero = link.closest('.hero-cta');
        if (hero) {
          trackEvent('hero_cta_click', {
            target: path.includes('console') ? 'console' : 'trial',
          });
        }
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        languageMenu?.classList.remove('on');
        get('#langBtn')?.setAttribute('aria-expanded', 'false');
        get('#hd')?.classList.remove('gr-menu-open');
        document.body.style.overflow = '';
        return;
      }
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key))
        return;
      const current = event.target.closest(
        '[data-qs], [data-code], [data-sdk], [data-cc], [data-uc], [data-lv]',
      );
      if (!current) return;
      const selector = current.hasAttribute('data-qs')
        ? '[data-qs]'
        : current.hasAttribute('data-code')
          ? '[data-code]'
          : current.hasAttribute('data-sdk')
            ? '[data-sdk]'
            : current.hasAttribute('data-cc')
              ? '[data-cc]'
              : current.hasAttribute('data-uc')
                ? '[data-uc]'
                : '[data-lv]';
      const items = getAll(selector).filter(
        (item) => item.offsetParent !== null,
      );
      const index = items.indexOf(current);
      let next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : index;
      if (event.key === 'ArrowRight') next = (index + 1) % items.length;
      if (event.key === 'ArrowLeft')
        next = (index - 1 + items.length) % items.length;
      event.preventDefault();
      items[next]?.focus();
      items[next]?.click();
    };
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKeyDown);

    return () => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
      motionPreference.removeEventListener('change', syncMotionPreference);
      revealObserver.disconnect();
      timers.forEach(clearTimeout);
      animationFrames.forEach(cancelAnimationFrame);
      document.body.style.overflow = '';
      refreshCode.current = null;
    };
  }, [navigate, rootRef]);

  useLayoutEffect(() => {
    applyHomeLanguage(rootRef.current, language, i18n);
    const root = rootRef.current;
    const caseName =
      BUDGET_CASES[
        root?.querySelector('[data-uc].on')?.getAttribute('data-uc') ||
          'support'
      ];
    const levelName =
      BUDGET_LEVELS[
        root?.querySelector('[data-lv].on')?.getAttribute('data-lv') ||
          'standard'
      ];
    if (root && caseName && levelName) {
      setHomeText(
        root.querySelector('#tuSub'),
        `${caseName.name} · ${levelName.label} usage`,
        language,
        i18n,
        `${localizeHomeText(caseName.name, language, i18n)} · ${localizeHomeText(levelName.label, language, i18n)}用量`,
      );
      setHomeText(
        root.querySelector('#tuSub2'),
        `${caseName.detail} · Input/output ratio ≈ ${caseName.ratio}`,
        language,
        i18n,
        `${caseName.detailZh} · 输入输出比 ≈ ${caseName.ratio}`,
      );
    }
  }, [i18n, language, rootRef]);
}
