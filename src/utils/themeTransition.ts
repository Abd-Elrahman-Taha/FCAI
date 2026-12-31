import type React from 'react';
import { shouldUseMobileLiteMode } from './devicePerformance';

export type ThemeMode = 'light' | 'dark';
export type ThemeTransitionEvent =
  | React.MouseEvent<HTMLElement>
  | MouseEvent
  | null
  | undefined;

const WAVE_BOX_SIZE = 240;
const FLOW_EASING = 'cubic-bezier(0.32, 0.82, 0.22, 1)';
const DEFAULT_THEME_FLOW_DURATION_MS = 1350;

function readThemeFlowDurationMs(): number {
  try {
    const raw = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue('--theme-flow-duration')
      .trim()
      .toLowerCase();

    if (!raw) return DEFAULT_THEME_FLOW_DURATION_MS;

    if (raw.endsWith('ms')) {
      const parsed = Number.parseFloat(raw.slice(0, -2));
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (raw.endsWith('s')) {
      const parsed = Number.parseFloat(raw.slice(0, -1));
      if (Number.isFinite(parsed) && parsed > 0) return parsed * 1000;
    } else {
      const parsed = Number.parseFloat(raw);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  } catch {
    // Fallback to default duration if computed styles are unavailable
  }
  return DEFAULT_THEME_FLOW_DURATION_MS;
}

let activeTransition: ViewTransition | null = null;
let activeWaveEl: HTMLDivElement | null = null;
let activeFallbackEl: HTMLDivElement | null = null;
let transitionSequence = 0;

function resolveOrigin(event?: ThemeTransitionEvent): {
  x: number;
  y: number;
  triggerEl: HTMLElement | null;
} {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;

  // Prefer the exact center of the clicked toggle button/switch (works for mouse, touch, AND keyboard)
  const currentTarget =
    event && 'currentTarget' in event && event.currentTarget instanceof HTMLElement
      ? event.currentTarget
      : null;

  if (currentTarget) {
    const rect = currentTarget.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        triggerEl: currentTarget,
      };
    }
  }

  // Fallback to pointer coordinates if available
  if (
    event &&
    typeof event.clientX === 'number' &&
    typeof event.clientY === 'number' &&
    (event.clientX !== 0 || event.clientY !== 0)
  ) {
    return {
      x: event.clientX,
      y: event.clientY,
      triggerEl: currentTarget,
    };
  }

  // Last fallback: visible theme button center, else viewport center
  const visibleToggle = document.querySelector<HTMLElement>('.theme-toggle-btn');
  if (visibleToggle) {
    const rect = visibleToggle.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        triggerEl: visibleToggle,
      };
    }
  }

  return { x: vw / 2, y: vh / 2, triggerEl: null };
}

function triggerButtonPulse(triggerEl: HTMLElement | null): void {
  if (!triggerEl || !triggerEl.isConnected) return;
  triggerEl.classList.remove('is-theme-flowing');
  // Force reflow to restart keyframe animation cleanly on rapid clicks
  void triggerEl.offsetWidth;
  triggerEl.classList.add('is-theme-flowing');
  window.setTimeout(() => {
    triggerEl.classList.remove('is-theme-flowing');
  }, 620);
}

function createWavefrontElement(
  x: number,
  y: number,
  targetTheme: ThemeMode
): HTMLDivElement {
  const wave = document.createElement('div');
  wave.className = `theme-flow-wave theme-flow-wave--${targetTheme}`;
  wave.setAttribute('aria-hidden', 'true');
  wave.style.left = `${x - WAVE_BOX_SIZE / 2}px`;
  wave.style.top = `${y - WAVE_BOX_SIZE / 2}px`;
  wave.style.width = `${WAVE_BOX_SIZE}px`;
  wave.style.height = `${WAVE_BOX_SIZE}px`;
  return wave;
}

function cleanupOverlays(): void {
  if (activeWaveEl) {
    activeWaveEl.remove();
    activeWaveEl = null;
  }
  if (activeFallbackEl) {
    activeFallbackEl.remove();
    activeFallbackEl = null;
  }
}

function runFallbackFlow(
  nextTheme: ThemeMode,
  applyTheme: () => void,
  x: number,
  y: number,
  endRadius: number,
  duration: number
): void {
  cleanupOverlays();

  const overlay = document.createElement('div');
  overlay.className = `theme-flow-fallback theme-flow-fallback--${nextTheme}`;
  overlay.setAttribute('aria-hidden', 'true');
  document.body.appendChild(overlay);
  activeFallbackEl = overlay;

  applyTheme();

  if (typeof overlay.animate === 'function') {
    const anim = overlay.animate(
      [
        { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.72 },
        { clipPath: `circle(${endRadius * 0.65}px at ${x}px ${y}px)`, opacity: 0.34, offset: 0.55 },
        { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0 },
      ],
      {
        duration,
        easing: FLOW_EASING,
        fill: 'forwards',
      }
    );
    anim.finished
      .catch(() => undefined)
      .finally(() => {
        if (activeFallbackEl === overlay) {
          overlay.remove();
          activeFallbackEl = null;
        }
      });
  } else {
    overlay.remove();
    activeFallbackEl = null;
  }
}

/**
 * Runs a silky liquid radial flow transition originating from the clicked theme
 * toggle button and spreading across the entire viewport to reveal `nextTheme`.
 */
export function runThemeFlowTransition(
  nextTheme: ThemeMode,
  applyTheme: () => void,
  event?: ThemeTransitionEvent
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    applyTheme();
    return;
  }

  const { x, y, triggerEl } = resolveOrigin(event);
  triggerButtonPulse(triggerEl);

  const prefersReducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  if (prefersReducedMotion) {
    applyTheme();
    return;
  }

  const endRadius =
    Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    ) + 16;

  const isLite = shouldUseMobileLiteMode();
  const duration = readThemeFlowDurationMs();

  const startViewTransition =
    typeof document.startViewTransition === 'function'
      ? document.startViewTransition.bind(document)
      : null;

  if (!startViewTransition) {
    runFallbackFlow(nextTheme, applyTheme, x, y, endRadius, duration);
    return;
  }

  // Cancel any in-flight transition cleanly so rapid double-clicks never glitch
  if (activeTransition && typeof activeTransition.skipTransition === 'function') {
    try {
      activeTransition.skipTransition();
    } catch {
      // Ignore if already finished
    }
  }
  cleanupOverlays();

  const seq = ++transitionSequence;
  const root = document.documentElement;
  root.classList.add('theme-flow-active');
  root.dataset.themeFlowTarget = nextTheme;

  let waveEl: HTMLDivElement | null = null;

  try {
    const transition = startViewTransition(async () => {
      root.classList.add('theme-flow-no-transition');
      applyTheme();

      // Ensure newly swapped sculptural background image is decoded before snapshot capture
      const bgImg = document.querySelector<HTMLImageElement>('.fcai-sculpture-img');
      if (bgImg && !bgImg.complete) {
        await Promise.race([
          bgImg.decode().catch(() => undefined),
          new Promise<void>(resolve => window.setTimeout(resolve, 180)),
        ]);
      }

      // Mount the leading luminous wavefront halo only in the new view snapshot
      if (!isLite) {
        waveEl = createWavefrontElement(x, y, nextTheme);
        document.body.appendChild(waveEl);
        activeWaveEl = waveEl;
      }

      // Commit all target-theme styles before the browser captures the new frame
      void root.offsetHeight;
    });

    activeTransition = transition;

    transition.ready
      .then(() => {
        if (seq !== transitionSequence) return;

        // 1. Expand the actual new theme smoothly outward from the button center
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration,
            easing: FLOW_EASING,
            fill: 'both',
            pseudoElement: '::view-transition-new(root)',
          }
        );

        // 2. Ride a soft luminous liquid-glass wavefront along the expanding rim
        if (waveEl) {
          const targetScale = Math.max(1, endRadius / (WAVE_BOX_SIZE / 2));
          const waveAnim = root.animate(
            [
              { transform: 'scale(0.06)', opacity: 0.96 },
              { transform: `scale(${targetScale * 0.42})`, opacity: 0.84, offset: 0.32 },
              { transform: `scale(${targetScale * 0.82})`, opacity: 0.4, offset: 0.72 },
              { transform: `scale(${targetScale * 1.04})`, opacity: 0 },
            ],
            {
              duration: Math.max(300, duration - 28),
              easing: FLOW_EASING,
              fill: 'forwards',
              pseudoElement: '::view-transition-new(theme-flow-wave)',
            }
          );

          const capturedWave = waveEl;
          waveAnim.finished
            .catch(() => undefined)
            .finally(() => {
              capturedWave.style.opacity = '0';
              if (activeWaveEl === capturedWave) {
                capturedWave.remove();
                activeWaveEl = null;
              }
            });
        }
      })
      .catch(() => {
        // Transition was skipped or aborted — cleanup runs in `finished`
      });

    transition.finished
      .catch(() => undefined)
      .finally(() => {
        if (seq === transitionSequence) {
          activeTransition = null;
          root.classList.remove('theme-flow-active', 'theme-flow-no-transition');
          delete root.dataset.themeFlowTarget;
          cleanupOverlays();
        }
      });
  } catch {
    root.classList.remove('theme-flow-active', 'theme-flow-no-transition');
    delete root.dataset.themeFlowTarget;
    cleanupOverlays();
    applyTheme();
  }
}
