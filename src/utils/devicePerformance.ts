/**
 * Lightweight device capability & mobile viewport detection used to scale down
 * expensive GPU passes (continuous background rotation, nested blurs, heavy
 * staggers) on phones and lower-end devices while keeping full visual fidelity
 * on desktop/laptop hardware.
 */

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth <= 767 ||
    window.matchMedia?.('(max-width: 767px)').matches ||
    window.matchMedia?.('(pointer: coarse)').matches
  );
}

export function isWeakDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) {
    return true;
  }
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) {
    return true;
  }
  return false;
}

export function shouldUseMobileLiteMode(): boolean {
  return isMobileViewport() || isWeakDevice();
}
