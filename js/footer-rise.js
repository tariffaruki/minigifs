import React, { useEffect, useMemo, useRef, useState } from 'https://esm.sh/react@18.3.1';
import { createRoot } from 'https://esm.sh/react-dom@18.3.1/client';

const h = React.createElement;

const BASE_SPEC = {
  id: 'per-character-rise',
  target: 'per-character',
  enter: {
    durationMs: 700,
    staggerMs: 24,
    easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    from: { opacity: 0, yPx: 32 },
    to: { opacity: 1, yPx: 0 }
  },
  exit: {
    durationMs: 420,
    staggerMs: 14,
    easing: 'cubic-bezier(0.7, 0, 0.84, 0)',
    from: { opacity: 1, yPx: 0 },
    to: { opacity: 0, yPx: -24 }
  },
  swap: { mode: 'sequential' }
};

const DEFAULT_RUNTIME = {
  tileSpeed: 1.1,
  tileHoldMs: 3600,
  tileGapMs: 450,
  tileYTravel: 0.58
};

function toAnimationFrame(values, yTravel) {
  const f = values || {};
  return {
    filter: `blur(${f.blurPx ?? 0}px)`,
    opacity: f.opacity ?? 1,
    transform: `translate3d(${f.xPx ?? 0}px, ${(f.yPx ?? 0) * yTravel}px, ${f.zPx ?? 0}px) rotateX(${f.rotateXDeg ?? 0}deg) rotateY(${f.rotateYDeg ?? 0}deg) rotate(${f.rotateDeg ?? 0}deg) scale(${f.scale ?? 1})`
  };
}

function makeTitle(doc, text, prefixLen) {
  const title = doc.createElement('h3');
  title.className = 'text-animation-title footer-apple-brand';
  const units = [];
  [...text].forEach((ch, idx) => {
    const unit = doc.createElement('span');
    unit.className = `text-animation-unit ${idx < prefixLen ? 'brand-dark' : 'brand-light'}`;
    unit.textContent = ch;
    title.appendChild(unit);
    units.push(unit);
  });
  return { title, units };
}

function BrandPerCharacterRise({ delayOffsetMs = 0 }) {
  const stageRef = useRef(null);
  const [failed, setFailed] = useState(false);

  const prefix = window.STORE_CONFIG?.brandPrefix || 'MINI';
  const suffix = window.STORE_CONFIG?.brandSuffix || 'GIFS';
  const brandText = useMemo(() => `${prefix}${suffix}`, [prefix, suffix]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      const { title } = makeTitle(stage.ownerDocument, brandText, prefix.length);
      stage.appendChild(title);
      return () => {
        while (stage.firstChild) stage.removeChild(stage.firstChild);
      };
    }

    stage.dataset.animationId = BASE_SPEC.id;
    const animations = new Set();
    const timers = new Set();
    const pendingResolvers = new Set();
    let cancelled = false;

    const clearStage = () => {
      while (stage.firstChild) stage.removeChild(stage.firstChild);
    };

    const schedule = (cb, delay) => {
      if (cancelled) return;
      const t = window.setTimeout(() => {
        timers.delete(t);
        if (!cancelled) cb();
      }, delay);
      timers.add(t);
    };

    const sleep = delay => {
      if (cancelled || delay <= 0) return Promise.resolve();
      return new Promise(resolve => {
        const wrapped = () => {
          pendingResolvers.delete(wrapped);
          resolve();
        };
        pendingResolvers.add(wrapped);
        schedule(wrapped, delay);
      });
    };

    const registerAnimation = a => {
      animations.add(a);
      void a.finished.catch(() => undefined).finally(() => animations.delete(a));
      return a;
    };

    const applyPhaseStart = (units, phase) => {
      const kf = toAnimationFrame(BASE_SPEC[phase].from, DEFAULT_RUNTIME.tileYTravel);
      units.forEach(unit => Object.assign(unit.style, kf));
      stage.dataset.animationPhase = phase;
    };

    const animatePhase = (units, phase) => {
      const current = BASE_SPEC[phase];
      const fromK = toAnimationFrame(current.from, DEFAULT_RUNTIME.tileYTravel);
      const toK = toAnimationFrame(current.to, DEFAULT_RUNTIME.tileYTravel);
      const duration = Math.max(140, Math.round(current.durationMs * DEFAULT_RUNTIME.tileSpeed));
      const delayStep = Math.max(0, Math.round(current.staggerMs * DEFAULT_RUNTIME.tileSpeed));
      units.forEach((unit, idx) => {
        registerAnimation(
          unit.animate([fromK, toK], {
            delay: idx * delayStep,
            duration,
            easing: current.easing,
            fill: 'forwards'
          })
        );
      });
      return duration + Math.max(0, units.length - 1) * delayStep;
    };

    const runLoop = async () => {
      let currentUnits = [];
      const enterSample = () => {
        const { title, units } = makeTitle(stage.ownerDocument, brandText, prefix.length);
        applyPhaseStart(units, 'enter');
        clearStage();
        stage.appendChild(title);
        currentUnits = units;
        return animatePhase(units, 'enter');
      };

      const firstEnter = enterSample();
      await sleep(firstEnter + DEFAULT_RUNTIME.tileHoldMs);

      while (!cancelled) {
        const exitTotal = currentUnits.length ? animatePhase(currentUnits, 'exit') : 0;
        await sleep(exitTotal);
        if (cancelled) break;

        const next = makeTitle(stage.ownerDocument, brandText, prefix.length);
        applyPhaseStart(next.units, 'enter');
        clearStage();
        stage.appendChild(next.title);
        currentUnits = next.units;

        await sleep(DEFAULT_RUNTIME.tileGapMs);
        if (cancelled) break;

        const nextEnter = animatePhase(next.units, 'enter');
        await sleep(nextEnter + DEFAULT_RUNTIME.tileHoldMs);
      }
    };

    schedule(() => {
      void runLoop().catch(() => {
        if (!cancelled) setFailed(true);
      });
    }, delayOffsetMs);

    return () => {
      cancelled = true;
      timers.forEach(t => window.clearTimeout(t));
      timers.clear();
      animations.forEach(a => a.cancel());
      animations.clear();
      pendingResolvers.forEach(res => res());
      pendingResolvers.clear();
      clearStage();
    };
  }, [brandText, prefix.length, delayOffsetMs]);

  return h(
    'div',
    { className: 'footer-rise-wrap', 'aria-label': brandText },
    h(
      'div',
      { ref: stageRef, className: 'text-animation-stage' },
      failed
        ? h(
            'h3',
            { className: 'text-animation-title footer-apple-brand text-animation-fallback' },
            h('span', { className: 'brand-dark' }, prefix),
            h('span', { className: 'brand-light' }, suffix)
          )
        : null
    )
  );
}

const headerMount = document.getElementById('headerBrand');
if (headerMount) {
  createRoot(headerMount).render(h(BrandPerCharacterRise, { delayOffsetMs: 30 }));
}

const footerMount = document.getElementById('footerBrand');
if (footerMount) {
  createRoot(footerMount).render(h(BrandPerCharacterRise, { delayOffsetMs: 60 }));
}
