import { ScrollTrigger } from 'gsap/ScrollTrigger';

let refreshTimer: number | null = null;

/**
 * FIX 1.2: Debounces ScrollTrigger.refresh() after CSS Grid accordion height
 * transitions (180ms) to eliminate mid-animation layout reflow thrashing.
 */
export function scheduleScrollTriggerRefresh(delayMs = 180): void {
  if (typeof window === 'undefined') return;
  if (refreshTimer !== null) {
    window.clearTimeout(refreshTimer);
  }
  refreshTimer = window.setTimeout(() => {
    refreshTimer = null;
    try {
      ScrollTrigger.refresh();
    } catch {
      // Ignore if ScrollTrigger is unmounted
    }
  }, delayMs);
}
