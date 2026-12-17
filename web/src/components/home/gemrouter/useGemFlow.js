/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import GemFlow from './generated/gemFlow';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MODEL_NAMES = [
  'GPT-5 mini',
  'Claude Sonnet 4.5',
  'Gemini 2.0 Flash',
  'DeepSeek V3.1',
  'Kimi K2',
  'Qwen3 Max',
  'Grok',
];

function createLabel(svg, name) {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', 'jm-model');
  group.setAttribute('opacity', '0');
  const aura = document.createElementNS(SVG_NS, 'circle');
  aura.setAttribute('r', '13');
  aura.setAttribute('fill', 'url(#gemLabelGlow)');
  aura.setAttribute('class', 'model-aura');
  const halo = document.createElementNS(SVG_NS, 'circle');
  halo.setAttribute('r', '4');
  halo.setAttribute('class', 'model-halo');
  const core = document.createElementNS(SVG_NS, 'circle');
  core.setAttribute('r', '1.5');
  core.setAttribute('class', 'model-core');
  const caption = document.createElementNS(SVG_NS, 'g');
  caption.setAttribute('class', 'model-caption');
  const guide = document.createElementNS(SVG_NS, 'path');
  guide.setAttribute('class', 'model-guide');
  const text = document.createElementNS(SVG_NS, 'text');
  text.setAttribute('class', 'model-text');
  text.textContent = name;
  caption.append(guide, text);
  group.append(aura, halo, core, caption);
  svg.appendChild(group);
  return { group, caption, aura, halo, core, text, guide, side: 0, vert: 0 };
}

function mountGemFlow(canvas, svg, initialTheme) {
  const field = GemFlow(canvas);
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lowPower =
    window.matchMedia('(max-width: 860px)').matches ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  let reduced = motionPreference.matches;
  let degraded = false;
  let visible = true;
  let dirty = true;
  let disposed = false;
  let frameId = 0;
  let elapsed = 0;
  let last = null;
  let slowSince = 0;
  let slowFrames = 0;
  const labels = MODEL_NAMES.map((name) => createLabel(svg, name));
  const phase = field.phase || [];
  const cycle = field.cycle || 5;

  field.configure({
    light: initialTheme === 'light',
    density: lowPower ? 0.6 : 1,
    bokeh: lowPower ? 0 : 1,
  });

  const place = (label, x, y) => {
    if (!label.side) {
      label.side = x > 300 ? 1 : -1;
      if (x < 210) label.side = 1;
      label.vert = y < 165 ? -1 : 1;
      const sx = label.side * 11;
      const sy = label.vert * 7;
      const hx = label.side * 23;
      label.guide.setAttribute('d', `M0 0 L${sx} ${sy} H${hx}`);
      label.text.setAttribute('x', label.side * 26);
      label.text.setAttribute('y', label.vert * 10 + 3.4);
      label.text.setAttribute('text-anchor', label.side > 0 ? 'start' : 'end');
    }
    label.group.setAttribute(
      'transform',
      `translate(${x.toFixed(2)} ${y.toFixed(2)})`,
    );
  };

  const writeCaptions = () => {
    const anchors = field.anchors() || [];
    const progress = elapsed / cycle;
    labels.forEach((label, index) => {
      const point = anchors[index];
      if (!point) return;
      const u = 0.5 + 0.5 * Math.sin((progress + (phase[index] || 0)) * Math.PI * 2);
      const brightness = u * u * (3 - 2 * u);
      place(label, point[0] / 2, point[1] / 2);
      label.group.setAttribute('opacity', (0.18 + 0.8 * brightness).toFixed(3));
      label.caption.setAttribute(
        'transform',
        `scale(${(0.86 + 0.22 * brightness).toFixed(3)})`,
      );
      label.aura.setAttribute('r', (8 + 9 * brightness).toFixed(2));
      label.halo.setAttribute('r', (3.4 + 2.6 * brightness).toFixed(2));
      label.core.setAttribute('r', (1.1 + 1.1 * brightness).toFixed(2));
    });
  };

  const queue = () => {
    if (
      !frameId &&
      visible &&
      !document.hidden &&
      !disposed &&
      (!(reduced || degraded) || dirty)
    ) {
      frameId = requestAnimationFrame(tick);
    }
  };

  const tick = (now) => {
    frameId = 0;
    if (!visible || document.hidden || disposed) return;
    const delta = last === null ? 0 : Math.min(100, Math.max(0, now - last));
    if (!(reduced || degraded)) elapsed += delta / 1000;
    last = now;
    field.draw(elapsed);
    writeCaptions();
    dirty = false;

    if (!reduced && !degraded && delta > 33.4) {
      if (!slowSince) slowSince = now;
      slowFrames += 1;
      if (slowFrames >= 20 && now - slowSince >= 2000) {
        degraded = true;
      }
    } else if (delta <= 33.4) {
      slowSince = 0;
      slowFrames = 0;
    }
    queue();
  };

  const layout = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
    field.resize(Math.min(1440, Math.max(480, canvas.clientWidth * ratio)));
    dirty = true;
    queue();
  };
  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else {
      last = null;
      dirty = true;
      queue();
    }
  };
  const onMotionChange = (event) => {
    reduced = event.matches;
    last = null;
    dirty = true;
    queue();
  };
  const resizeObserver = new ResizeObserver(layout);
  resizeObserver.observe(canvas);
  const intersectionObserver = new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
    if (visible) {
      last = null;
      dirty = true;
      queue();
    } else {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
  });
  intersectionObserver.observe(canvas);
  document.addEventListener('visibilitychange', onVisibility);
  motionPreference.addEventListener('change', onMotionChange);
  layout();
  field.draw(0);
  writeCaptions();

  return {
    setTheme(theme) {
      field.configure({ light: theme === 'light' });
      dirty = true;
      queue();
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motionPreference.removeEventListener('change', onMotionChange);
      labels.forEach((label) => label.group.remove());
      field.destroy();
    },
  };
}

export function useGemFlow(rootRef, theme) {
  const controller = useRef(null);
  useLayoutEffect(() => {
    const canvas = rootRef.current?.querySelector('#gem-field');
    const svg = rootRef.current?.querySelector('#gem-labels');
    if (!canvas || !svg) return undefined;
    canvas.setAttribute('aria-hidden', 'true');
    controller.current = mountGemFlow(canvas, svg, theme);
    return () => {
      controller.current?.destroy();
      controller.current = null;
    };
    // The canvas survives theme and language changes; only geometry is remounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootRef]);
  useEffect(() => controller.current?.setTheme(theme), [theme]);
}
