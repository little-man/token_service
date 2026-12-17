/*
 * Copyright (c) 2026 TokenBerth
 * Project: token-factory
 */

import React, { useEffect, useRef } from 'react';

const PARTICLE_COLORS = {
  dark: ['#69e7ff', '#70a7ff', '#ff83c8', '#b5b9ff'],
  light: ['#0786aa', '#3169d8', '#c13b84', '#665bc5'],
};

function createRandom(seed = 481516) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** A decorative, lifecycle-aware particle field. Model labels live in the DOM. */
export default function NebulaCanvas({ theme = 'dark' }) {
  const canvasRef = useRef(null);
  const themeRef = useRef(theme);
  const redrawRef = useRef(null);

  useEffect(() => {
    themeRef.current = theme;
    redrawRef.current?.();
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return undefined;

    const motionPreference = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    );
    const smallScreen = window.matchMedia('(max-width: 860px)').matches;
    const lowPower =
      smallScreen ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    const particleCount = lowPower ? 60 : 150;
    const random = createRandom();
    const particles = Array.from({ length: particleCount }, (_, index) => ({
      angle: random() * Math.PI * 2,
      radius: 0.1 + Math.pow(random(), 0.68) * 0.9,
      speed: (0.018 + random() * 0.04) * (index % 2 ? 1 : -1),
      size: 0.45 + random() * (lowPower ? 1.25 : 1.8),
      color: index % PARTICLE_COLORS.dark.length,
      outer: index % 4 === 0,
      drift: random() * Math.PI * 2,
    }));

    let width = 1;
    let height = 1;
    let frameId = 0;
    let running = false;
    let disposed = false;
    let intersecting = true;
    let reducedMotion = motionPreference.matches;
    let degraded = false;
    let lastFrame = 0;
    let sceneTime = 0;
    let sampleStarted = 0;
    let sampleFrames = 0;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (timestamp, advance = false) => {
      if (disposed) return;
      if (advance) {
        const delta = lastFrame ? Math.min(50, timestamp - lastFrame) : 16.67;
        sceneTime += delta / 1000;
      }
      lastFrame = timestamp;
      const dark = themeRef.current !== 'light';
      const colors = PARTICLE_COLORS[dark ? 'dark' : 'light'];
      context.clearRect(0, 0, width, height);

      const centerX = width * 0.56;
      const centerY = height * 0.49;
      const unit = Math.min(width, height);
      const halo = context.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        unit * 0.48,
      );
      halo.addColorStop(
        0,
        dark ? 'rgba(52,138,255,.18)' : 'rgba(38,123,205,.13)',
      );
      halo.addColorStop(
        0.5,
        dark ? 'rgba(52,99,211,.08)' : 'rgba(104,93,197,.07)',
      );
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = halo;
      context.fillRect(0, 0, width, height);

      context.save();
      context.translate(centerX, centerY);
      context.rotate(-0.24);
      for (let ring = 0; ring < 3; ring += 1) {
        context.beginPath();
        context.ellipse(
          0,
          0,
          unit * (0.29 + ring * 0.055),
          unit * (0.09 + ring * 0.025),
          0,
          0,
          Math.PI * 2,
        );
        context.strokeStyle = dark
          ? `rgba(127,205,255,${0.34 - ring * 0.08})`
          : `rgba(40,111,184,${0.3 - ring * 0.06})`;
        context.lineWidth = ring === 0 ? 1.4 : 0.8;
        context.stroke();
      }
      context.restore();

      for (const [index, particle] of particles.entries()) {
        const angle = particle.angle + sceneTime * particle.speed;
        const radial = particle.radius * unit * (particle.outer ? 0.56 : 0.4);
        const x = Math.cos(angle) * radial;
        const y = Math.sin(angle) * radial * (particle.outer ? 0.58 : 0.31);
        const tilt = -0.24;
        const rotatedX = x * Math.cos(tilt) - y * Math.sin(tilt);
        const rotatedY = x * Math.sin(tilt) + y * Math.cos(tilt);
        particle.index = index;
        particle.x =
          centerX + rotatedX + Math.cos(sceneTime * 0.08 + particle.drift) * 3;
        particle.y = centerY + rotatedY;
      }

      // A spatial grid keeps nearby-node links linear in the usual case.
      const linkDistance = Math.min(104, Math.max(42, unit * 0.1));
      const grid = new Map();
      for (const particle of particles) {
        particle.cellX = Math.floor(particle.x / linkDistance);
        particle.cellY = Math.floor(particle.y / linkDistance);
        const key = `${particle.cellX},${particle.cellY}`;
        const cell = grid.get(key);
        if (cell) cell.push(particle);
        else grid.set(key, [particle]);
      }

      context.lineWidth = 0.6;
      for (const particle of particles) {
        let linkCount = 0;
        const maxLinks = lowPower ? 1 : 2;
        for (
          let offsetY = -1;
          offsetY <= 1 && linkCount < maxLinks;
          offsetY += 1
        ) {
          for (
            let offsetX = -1;
            offsetX <= 1 && linkCount < maxLinks;
            offsetX += 1
          ) {
            const cell = grid.get(
              `${particle.cellX + offsetX},${particle.cellY + offsetY}`,
            );
            if (!cell) continue;
            for (const neighbor of cell) {
              if (neighbor.index <= particle.index) continue;
              const distance = Math.hypot(
                neighbor.x - particle.x,
                neighbor.y - particle.y,
              );
              if (distance === 0 || distance >= linkDistance) continue;
              context.beginPath();
              context.moveTo(particle.x, particle.y);
              context.lineTo(neighbor.x, neighbor.y);
              context.globalAlpha =
                (1 - distance / linkDistance) * (dark ? 0.2 : 0.14);
              context.strokeStyle = colors[particle.color];
              context.stroke();
              linkCount += 1;
              if (linkCount >= maxLinks) break;
            }
          }
        }
      }

      for (const [index, particle] of particles.entries()) {
        context.fillStyle = colors[particle.color];
        if (index % 5 === 0) {
          context.beginPath();
          context.arc(
            particle.x,
            particle.y,
            particle.size * 3.2,
            0,
            Math.PI * 2,
          );
          context.globalAlpha = dark ? 0.12 : 0.08;
          context.fill();
        }
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.globalAlpha = particle.outer ? 0.44 : 0.82;
        context.fill();
      }
      context.globalAlpha = 1;
    };

    redrawRef.current = () => draw(performance.now(), false);

    const canAnimate = () =>
      !disposed &&
      !reducedMotion &&
      !degraded &&
      intersecting &&
      !document.hidden;

    const stop = () => {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      running = false;
      lastFrame = 0;
    };

    const tick = (timestamp) => {
      if (!canAnimate()) {
        stop();
        return;
      }
      draw(timestamp, true);

      if (!sampleStarted) sampleStarted = timestamp;
      sampleFrames += 1;
      const sampleDuration = timestamp - sampleStarted;
      if (sampleDuration >= 2000) {
        const fps = (sampleFrames * 1000) / sampleDuration;
        if (fps < 30) {
          degraded = true;
          stop();
          draw(timestamp, false);
          return;
        }
        sampleStarted = timestamp;
        sampleFrames = 0;
      }
      frameId = requestAnimationFrame(tick);
    };

    const sync = () => {
      reducedMotion = motionPreference.matches;
      if (!canAnimate()) {
        stop();
        if (intersecting && !document.hidden) draw(performance.now(), false);
        return;
      }
      if (!running) {
        running = true;
        sampleStarted = 0;
        sampleFrames = 0;
        frameId = requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      resize();
      if (!running) draw(performance.now(), false);
    };
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(handleResize);
    resizeObserver?.observe(canvas);
    const intersectionObserver =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              intersecting = entry.isIntersecting;
              sync();
            },
            { threshold: 0.01 },
          );
    intersectionObserver?.observe(canvas);
    motionPreference.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    resize();
    sync();

    return () => {
      disposed = true;
      stop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      motionPreference.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      redrawRef.current = null;
    };
  }, []);

  return (
    <canvas ref={canvasRef} className='gr-nebula-canvas' aria-hidden='true' />
  );
}
