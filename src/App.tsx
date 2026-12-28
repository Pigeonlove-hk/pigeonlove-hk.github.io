import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FloatingControls } from './components/FloatingControls';
import { FloatingFeathers } from './components/FloatingFeathers';
import { CooEntryCurtain } from './components/CooEntryCurtain';
import { Act1Tunnel } from './components/Act1Tunnel';
import { Act2SpeciesAndPeck } from './components/Act2SpeciesAndPeck';
import { Act3SunsetAndMyths } from './components/Act3SunsetAndMyths';
import { PigeonAnatomy3D } from './components/PigeonAnatomy3D/PigeonAnatomy3D';
import { Act4RescueCompass } from './components/Act4RescueCompass';
import { Act5GuardianHub } from './components/Act5GuardianHub';
import { readQaConfig, useMobileTilt4D } from './hooks/useMobileTilt4D';
import './audio/pigeonAudio'; // Initializes default-ON silent gesture auto-unlock immediately
import './audio/bgmEngine'; // Initializes immediate best-effort BGM autoplay & persistent gesture unlock

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({
  ignoreMobileResize: true,
  autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load',
});

declare global {
  interface Window {
    __QA_TEXT_BOXES__?: () => Array<{
      tag: string;
      text: string;
      x: number;
      y: number;
      width: number;
      height: number;
      fontSize: string;
      color: string;
      inViewport: boolean;
    }>;
  }
}

export const App: React.FC = () => {
  const qa = useMemo(() => readQaConfig(), []);
  const lenisRef = useRef<Lenis | null>(null);
  const velocityRef = useRef<number>(0);

  const [beat0Ready, setBeat0Ready] = useState(qa.screenshotMode || qa.p !== null);
  const [curtainMounted, setCurtainMounted] = useState(!(qa.screenshotMode || qa.p !== null));
  const [scrollLocked, setScrollLocked] = useState(!(qa.screenshotMode || qa.p !== null));
  const [activeAct, setActiveAct] = useState(1);
  const [scrollVelocity, setScrollVelocity] = useState(0);

  const { vector: parallax } = useMobileTilt4D(qa.reducedMotion);

  // Beat-0 readiness timeout safety fallback (never stalls on slow networks)
  useEffect(() => {
    if (beat0Ready) return;
    const timer = window.setTimeout(() => setBeat0Ready(true), 700);
    return () => window.clearTimeout(timer);
  }, [beat0Ready]);

  // Pause page & Lenis scroll cleanly while dreamy "咕？" entry curtain is active
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (scrollLocked) {
      document.documentElement.style.overflowY = 'hidden';
      lenisRef.current?.stop();
    } else {
      document.documentElement.style.overflowY = '';
      lenisRef.current?.start();
    }
    return () => {
      document.documentElement.style.overflowY = '';
    };
  }, [scrollLocked]);

  // Unified Scroll Clock: Lenis synced inside gsap.ticker with lagSmoothing(0)
  useEffect(() => {
    if (qa.reducedMotion || qa.p !== null) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.25,
    });
    lenisRef.current = lenis;
    if (scrollLocked) {
      lenis.stop();
    }

    let lastCommit = 0;
    lenis.on('scroll', (instance: Lenis) => {
      ScrollTrigger.update();
      const rawV = Number.isFinite(instance.velocity) ? instance.velocity : 0;
      const clampedV = Math.max(-40, Math.min(40, rawV));
      velocityRef.current = clampedV;

      const now = performance.now();
      if (now - lastCommit > 50) {
        lastCommit = now;
        setScrollVelocity(clampedV);
      }
    });

    const tick = (time: number) => {
      lenis.raf(time * 1000);
      if (Math.abs(velocityRef.current) > 0.08) {
        velocityRef.current *= 0.92;
      } else if (velocityRef.current !== 0) {
        velocityRef.current = 0;
        setScrollVelocity(0);
      }
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [qa.reducedMotion, qa.p]);

  // Track active Act (I..V) for desktop EXIF rail & subtle sky-glass atmosphere shift
  useEffect(() => {
    const ids = ['act-1', 'act-2', 'act-3', 'act-4', 'act-5'];
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!els.length || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = ids.indexOf(entry.target.id);
            if (idx >= 0) setActiveAct(idx + 1);
          }
        }
      },
      { rootMargin: '-40% 0px -45% 0px', threshold: 0.01 }
    );

    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Deterministic QA Hooks: ?p=<0..1>, ?reducedMotion=1, ?screenshot=1, dataset.qaReady, __QA_TEXT_BOXES__
  useEffect(() => {
    window.__QA_TEXT_BOXES__ = () => {
      const nodes = document.querySelectorAll('h1, h2, h3, h4, p, a, button, li, dt, dd');
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const results: Array<{
        tag: string;
        text: string;
        x: number;
        y: number;
        width: number;
        height: number;
        fontSize: string;
        color: string;
        inViewport: boolean;
      }> = [];

      nodes.forEach((node) => {
        const el = node as HTMLElement;
        const text = (el.innerText || '').trim().replace(/\s+/g, ' ');
        if (!text) return;
        const style = window.getComputedStyle(el);
        if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) {
          return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const inViewport =
          rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
        results.push({
          tag: el.tagName.toLowerCase(),
          text: text.slice(0, 80),
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          fontSize: style.fontSize,
          color: style.color,
          inViewport,
        });
      });

      return results;
    };

    const applyDeterministicPosition = () => {
      if (qa.p !== null) {
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        window.scrollTo(0, Math.round(qa.p * maxScroll));
        ScrollTrigger.refresh();
        ScrollTrigger.update();
      }
      if (beat0Ready) {
        document.body.dataset.qaReady = 'true';
      }
    };

    const raf = window.requestAnimationFrame(() => {
      window.setTimeout(applyDeterministicPosition, qa.p !== null ? 140 : 60);
    });

    return () => window.cancelAnimationFrame(raf);
  }, [qa.p, beat0Ready]);

  const handleJumpToAct = useCallback((actId: string) => {
    const target = document.getElementById(actId);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: 0 });
    } else {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const shellRef = useRef<HTMLDivElement | null>(null);

  // Part B #2: Lightweight rAF-driven magnetic specular rim (--glow-x / --glow-y) on desktop hover
  useEffect(() => {
    if (qa.reducedMotion || typeof window === 'undefined') return;
    let rafId = 0;
    let nextX = 50;
    let nextY = 32;

    const flush = () => {
      rafId = 0;
      const el = shellRef.current;
      if (!el) return;
      el.style.setProperty('--glow-x', `${nextX.toFixed(1)}%`);
      el.style.setProperty('--glow-y', `${nextY.toFixed(1)}%`);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      nextX = (e.clientX / Math.max(1, window.innerWidth)) * 100;
      nextY = (e.clientY / Math.max(1, window.innerHeight)) * 100;
      if (!rafId) rafId = window.requestAnimationFrame(flush);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [qa.reducedMotion]);

  // TASK 4: Debounced orientationchange-only ScrollTrigger refresh on touch devices (never mid-scroll address-bar jitter)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let timer: number | null = null;
    const onOrientationChange = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        ScrollTrigger.refresh();
      }, 260);
    };
    window.addEventListener('orientationchange', onOrientationChange, { passive: true });
    return () => {
      window.removeEventListener('orientationchange', onOrientationChange);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // TASK 3: Prevent accidental long-press download popups / image dragging while keeping <input>, <textarea>, and <a> 100% native
  const handleShellContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('input, textarea, a')) return;
    if (
      target.tagName === 'IMG' ||
      target.tagName === 'CANVAS' ||
      Boolean(
        target.closest(
          '.tunnel-stage, .doc-beat, .peck-stage, .lamp-kiss-stage, .depth-relief-stage, .sunset-stage, .park-stroll-stage, .pigeon-360-stage, .guardian-foil-card, .backdrop-thumb, .floating-feather'
        )
      )
    ) {
      e.preventDefault();
    }
  }, []);

  const handleShellDragStart = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target || target.closest('input, textarea')) return;
    if (target.tagName === 'IMG' || target.tagName === 'CANVAS') {
      e.preventDefault();
    }
  }, []);

  const prismX = qa.reducedMotion ? 50 : 50 + parallax.x * 36;
  const prismY = qa.reducedMotion ? 30 : 35 + parallax.y * 32;

  return (
    <div
      ref={shellRef}
      className={`app-shell app-shell--act-${activeAct} ${qa.reducedMotion ? 'app-shell--reduced' : ''}`}
      data-active-act={activeAct}
      onContextMenu={handleShellContextMenu}
      onDragStart={handleShellDragStart}
      style={
        {
          '--prism-x': `${prismX.toFixed(1)}%`,
          '--prism-y': `${prismY.toFixed(1)}%`,
          '--glow-x': `${prismX.toFixed(1)}%`,
          '--glow-y': `${prismY.toFixed(1)}%`,
        } as React.CSSProperties
      }
    >
      {/* Beat-0 gated sky-glass minimalist loader veil */}
      {!beat0Ready && (
        <div className="beat0-loader" aria-hidden="true">
          <span className="exif-caption">LOADING · 22.2855° N 114.1577° E</span>
          <p>生活在同一天空下</p>
        </div>
      )}

      {/* Dreamy Frosted-Glass "咕？" Entry Curtain (unmounts cleanly after 1.35s feather burst) */}
      {curtainMounted && (
        <CooEntryCurtain
          reducedMotion={qa.reducedMotion}
          onUnlockScroll={() => setScrollLocked(false)}
          onComplete={() => setCurtainMounted(false)}
        />
      )}

      {/* Global Interactive Floating Rock Pigeon Feathers (2–3 live max + scroll-velocity breeze) */}
      <FloatingFeathers reducedMotion={qa.reducedMotion} scrollVelocity={scrollVelocity} />

      <FloatingControls
        activeAct={activeAct}
        onJumpToAct={handleJumpToAct}
      />

      <main id="main-content">
        <Act1Tunnel
          parallax={parallax}
          scrollVelocity={scrollVelocity}
          reducedMotion={qa.reducedMotion}
          screenshotMode={qa.screenshotMode}
          curtainLocked={scrollLocked}
          onBeat0Ready={() => setBeat0Ready(true)}
        />
        <Act2SpeciesAndPeck
          parallax={parallax}
          reducedMotion={qa.reducedMotion}
          screenshotMode={qa.screenshotMode}
        />
        <Act3SunsetAndMyths
          parallax={parallax}
          scrollVelocity={scrollVelocity}
          reducedMotion={qa.reducedMotion}
          screenshotMode={qa.screenshotMode}
        />
        <PigeonAnatomy3D reducedMotion={qa.reducedMotion} />
        <Act4RescueCompass
          parallax={parallax}
          reducedMotion={qa.reducedMotion}
          screenshotMode={qa.screenshotMode}
        />
        <Act5GuardianHub
          parallax={parallax}
          reducedMotion={qa.reducedMotion}
          screenshotMode={qa.screenshotMode}
        />
      </main>
    </div>
  );
};

export default App;
