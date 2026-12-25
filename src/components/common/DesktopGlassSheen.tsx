import { useEffect } from 'react';
import { isWeakDevice } from '../../utils/devicePerformance';

const GLASS_SELECTOR =
  '.card, .kpi, .glass-panel, .portal-hero, .auth-modern-card, .auth-card, .btn-primary, .cta-primary, .btn-secondary, .cta-secondary, .btn-ice';

/**
 * DesktopGlassSheen
 * Adds a silky, zero-jank cursor-following specular light reflection across
 * frosted glass cards and buttons on large desktop screens (>= 1024px with a fine pointer).
 *
 * - Uses ONE delegated passive pointermove listener throttled via requestAnimationFrame.
 * - Updates CSS custom properties (--glass-mx, --glass-my) on at most ONE hovered element.
 * - Completely disabled on phones, touch devices, weak hardware, and reduced-motion setups.
 */
export function DesktopGlassSheen(): null {
  useEffect(() => {
    if (typeof window === 'undefined' || isWeakDevice()) return;

    const mq = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
    let activeEl: HTMLElement | null = null;
    let pendingEvent: PointerEvent | null = null;
    let rafId = 0;

    const clearActive = () => {
      if (activeEl) {
        activeEl.removeAttribute('data-glass-hover');
        activeEl = null;
      }
    };

    const flush = () => {
      rafId = 0;
      const e = pendingEvent;
      pendingEvent = null;
      if (!e || !mq.matches) {
        clearActive();
        return;
      }

      const target = e.target instanceof Element ? e.target.closest<HTMLElement>(GLASS_SELECTOR) : null;
      if (!target) {
        clearActive();
        return;
      }

      if (activeEl && activeEl !== target) {
        activeEl.removeAttribute('data-glass-hover');
      }

      const rect = target.getBoundingClientRect();
      const x = Math.round(e.clientX - rect.left);
      const y = Math.round(e.clientY - rect.top);
      target.style.setProperty('--glass-mx', `${x}px`);
      target.style.setProperty('--glass-my', `${y}px`);
      if (activeEl !== target) {
        target.setAttribute('data-glass-hover', 'true');
        activeEl = target;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!mq.matches) return;
      pendingEvent = e;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const onLeave = () => {
      pendingEvent = null;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      clearActive();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('blur', onLeave);
    document.addEventListener('mouseleave', onLeave);
    mq.addEventListener('change', onLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('mouseleave', onLeave);
      mq.removeEventListener('change', onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      clearActive();
    };
  }, []);

  return null;
}
