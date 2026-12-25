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
      const viewportLimit = (window.innerHeight || 900) + 180;
      const allTargets = Array.from(
        root.querySelectorAll('.portal-hero, .hero, .kpi, .card, .glass-panel, [data-gsap-card]')
      ).filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.top < viewportLimit;
      });
      if (!allTargets.length) return;

      const targets = isMobile ? allTargets.slice(0, 4) : allTargets.slice(0, 12);

      gsap.fromTo(
        targets,
        { y: isMobile ? 8 : 12, scale: isMobile ? 1 : 0.992 },
        {
          y: 0,
          scale: 1,
          duration: isMobile ? 0.22 : 0.48,
          stagger: isMobile ? 0.025 : { amount: 0.14, from: 'start' },
          ease: isMobile ? 'power3.out' : 'expo.out',
          force3D: true,
          clearProps: 'transform',
          overwrite: 'auto',
        }
      );
    }, root);

    return () => ctx.revert();
  }, [containerRef, triggerKey]);
}
