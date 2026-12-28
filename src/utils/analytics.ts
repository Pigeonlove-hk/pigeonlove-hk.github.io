// Privacy-first, zero-cookie Umami Cloud analytics loader & session-deduplicated milestone tracker

const UMAMI_WEBSITE_ID = '2ce625b2-4bba-4b09-a46b-5c00408a7666';
const UMAMI_SCRIPT_URL = 'https://cloud.umami.is/script.js';
const UMAMI_ALLOWED_HOST = 'pigeonlove-hk.github.io';
const UMAMI_DISABLED_KEY = 'umami.disabled';

type MilestoneProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: {
      track?: (eventName: string, data?: MilestoneProps) => void;
    };
  }
}

let analyticsInitialized = false;
const firedMilestones = new Set<string>();

function isOwnerStealthDisabled(): boolean {
  try {
    return window.localStorage.getItem(UMAMI_DISABLED_KEY) === '1';
  } catch {
    return false;
  }
}

function showStealthToast(message: string): void {
  if (typeof document === 'undefined') return;
  const render = () => {
    const existing = document.getElementById('umami-stealth-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'umami-stealth-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = message;
    Object.assign(toast.style, {
      position: 'fixed',
      left: '50%',
      bottom: 'max(22px, env(safe-area-inset-bottom, 22px))',
      transform: 'translate3d(-50%, 10px, 0)',
      zIndex: '99999',
      padding: '10px 18px',
      borderRadius: '999px',
      background: 'rgba(18, 26, 38, 0.78)',
      color: '#F5F7FA',
      border: '1px solid rgba(255, 255, 255, 0.22)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      boxShadow: '0 10px 30px rgba(8, 14, 24, 0.28)',
      fontFamily: "'Noto Sans HK', -apple-system, BlinkMacSystemFont, sans-serif",
      fontSize: '13px',
      fontWeight: '500',
      letterSpacing: '0.02em',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
      opacity: '0',
      transition: 'opacity 220ms ease, transform 220ms ease',
    });

    document.body.appendChild(toast);
    window.requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translate3d(-50%, 0, 0)';
    });

    window.setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translate3d(-50%, 8px, 0)';
      window.setTimeout(() => toast.remove(), 260);
    }, 2500);
  };

  if (document.body) {
    render();
  } else {
    window.addEventListener('DOMContentLoaded', render, { once: true });
  }
}

export function getViewportType(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

export function initAnalytics(): void {
  if (analyticsInitialized || typeof window === 'undefined') return;
  analyticsInitialized = true;

  // 1. Owner Exclusion Switch (?me=1 enables stealth mode; ?me=0 disables it)
  try {
    const params = new URLSearchParams(window.location.search);
    const meFlag = params.get('me');
    if (meFlag === '1' || meFlag === '0') {
      if (meFlag === '1') {
        window.localStorage.setItem(UMAMI_DISABLED_KEY, '1');
        showStealthToast('已開啟站主隱身模式（不計入訪客統計）');
      } else {
        window.localStorage.removeItem(UMAMI_DISABLED_KEY);
        showStealthToast('已關閉站主隱身模式');
      }
      params.delete('me');
      const nextSearch = params.toString();
      const cleanUrl =
        window.location.pathname +
        (nextSearch ? `?${nextSearch}` : '') +
        (window.location.hash || '');
      window.history.replaceState(null, '', cleanUrl);
    }
  } catch {
    // Ignore restricted storage / history environments
  }

  // 2. Conditional Umami Script Injection (strictly live domain only & never when disabled)
  if (isOwnerStealthDisabled()) return;
  if (window.location.hostname !== UMAMI_ALLOWED_HOST) return;
  if (
    document.head.querySelector(
      `script[data-umami-loader="1"], script[src="${UMAMI_SCRIPT_URL}"]`
    )
  ) {
    return;
  }

  const script = document.createElement('script');
  script.defer = true;
  script.src = UMAMI_SCRIPT_URL;
  script.setAttribute('data-website-id', UMAMI_WEBSITE_ID);
  script.setAttribute('data-domains', UMAMI_ALLOWED_HOST);
  script.setAttribute('data-umami-loader', '1');
  document.head.appendChild(script);
}

export function trackMilestone(eventName: string, props?: MilestoneProps): void {
  if (typeof window === 'undefined') return;
  if (isOwnerStealthDisabled()) return;
  if (firedMilestones.has(eventName)) return;
  if (typeof window.umami?.track !== 'function') return;

  firedMilestones.add(eventName);
  try {
    if (props) {
      window.umami.track(eventName, props);
    } else {
      window.umami.track(eventName);
    }
  } catch {
    // Never let analytics disrupt user interactions
  }
}
