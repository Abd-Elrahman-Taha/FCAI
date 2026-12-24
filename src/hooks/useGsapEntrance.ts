import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';

/**
 * useGsapEntrance
 * Runs a silky GPU-accelerated GSAP stagger entrance on cards, heroes, and panels
 * whenever `triggerKey` (e.g. current route) changes.
 *
 * CRITICAL FOR GLASSMORPHISM:
 * Intentionally animates ONLY `y` (never `opacity: 0` on glass surfaces) and clears
 * inline transform on completion (`clearProps: 'transform'`) so Chromium composites
 * `backdrop-filter` blur immediately on Frame 0 with zero 1s-1.5s pop-in delay.
 */
export function useGsapEntrance(
  containerRef: RefObject<HTMLElement | null>,
  triggerKey: string | number
): void {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const targets = root.querySelectorAll(
        '.portal-hero, .hero, .kpi, .card, .glass-panel, [data-gsap-card]'
      );
      if (!targets.length) return;

      gsap.fromTo(
        targets,
        { y: 14 },
        {
          y: 0,
          duration: 0.42,
          stagger: { amount: 0.16, from: 'start' },
          ease: 'power3.out',
          clearProps: 'transform',
          overwrite: 'auto',
        }
      );
    }, root);

    return () => ctx.revert();
  }, [containerRef, triggerKey]);
}
