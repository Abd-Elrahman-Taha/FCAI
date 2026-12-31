const DEFAULT_SIDEBAR_ANIM_SECONDS = 0.38;

/**
 * Reads `--sidebar-anim-duration` from `:root` (e.g. `380ms` or `0.45s`)
 * so desktop/tablet CSS sidebar transitions and mobile Framer Motion drawer
 * animations stay perfectly in sync from one CSS token.
 */
export function readSidebarAnimDurationSeconds(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_SIDEBAR_ANIM_SECONDS;
  }
  try {
    const raw = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue('--sidebar-anim-duration')
      .trim()
      .toLowerCase();

    if (!raw) return DEFAULT_SIDEBAR_ANIM_SECONDS;

    if (raw.endsWith('ms')) {
      const ms = Number.parseFloat(raw.slice(0, -2));
      if (Number.isFinite(ms) && ms > 0) return ms / 1000;
    } else if (raw.endsWith('s')) {
      const sec = Number.parseFloat(raw.slice(0, -1));
      if (Number.isFinite(sec) && sec > 0) return sec;
    } else {
      const ms = Number.parseFloat(raw);
      if (Number.isFinite(ms) && ms > 0) return ms / 1000;
    }
  } catch {
    // Fallback cleanly
  }
  return DEFAULT_SIDEBAR_ANIM_SECONDS;
}
