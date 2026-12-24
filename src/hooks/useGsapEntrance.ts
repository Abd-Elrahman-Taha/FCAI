import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { isMobileViewport, isWeakDevice } from '../utils/devicePerformance';

/**
 * useGsapEntrance
 * Runs a silky GPU-accelerated GSAP stagger entrance on cards, heroes, and panels
 * whenever `triggerKey` (e.g. current route) changes.
 *
 * - Never animates `opacity: 0` on glass surfaces so `backdrop-filter` blur renders
 *   immediately on Frame 0 with zero delay.
 * - Automatically scales down on phones (animates only the first 4 visible cards in
 *   0.22s) and skips JS stagger on weak/low-memory devices for instant 60fps scrolling.
 */
export function useGsapEntrance(
  containerRef: RefObject<HTMLElement | null>,
  triggerKey: string | number
): void {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    if (isWeakDevice()) return;

    const isMobile = isMobileViewport();

    const ctx = gsap.context(() => {
      const allTargets = Array.from(
        root.querySelectorAll('.portal-hero, .hero, .kpi, .card, .glass-panel, [data-gsap-card]')
      );
      if (!allTargets.length) return;

      const targets = isMobile ? allTargets.slice(0, 4) : allTargets;

      gsap.fromTo(
        targets,
        { y: isMobile ? 8 : 14 },
        {
          y: 0,
          duration: isMobile ? 0.22 : 0.42,
          stagger: isMobile ? 0.025 : { amount: 0.16, from: 'start' },
          ease: 'power3.out',
          clearProps: 'transform',
          overwrite: 'auto',
        }
      );
    }, root);

    return () => ctx.revert();
  }, [containerRef, triggerKey]);
}
