import React, { useEffect, useRef, useState } from 'react';
import { bgmEngine, BgmSnapshot } from '../audio/bgmEngine';

interface FloatingControlsProps {
  activeAct: number;
  onJumpToAct: (actId: string) => void;
}

const CHAPTER_NAV = [
  { id: 'act-1', num: '01', label: '石屎海崖' },
  { id: 'act-2', num: '02', label: '細膩羽鄰' },
  { id: 'act-3', num: '03', label: '維港破迷' },
  { id: 'act-4', num: '04', label: '黃金五分' },
  { id: 'act-5', num: '05', label: '同一天空' },
];

/**
 * FIX 1.1 + PART B #1 + BGM GLASS TOGGLE:
 * - Stabilized GPU-composited top bar with >= 48px scroll hysteresis threshold
 *   (zero micro-reversal jitter, zero DOM unmounting, zero backdrop-filter toggling).
 * - Top 2px Iridescent "Feather-Light" Progress Filament driven purely via GPU
 *   transform: scaleX(progress) inside rAF (zero React re-renders, zero reflow).
 * - Delicate top-right translucent frosted glass musical-note BGM toggle.
 */
export const FloatingControls: React.FC<FloatingControlsProps> = ({
  activeAct,
  onJumpToAct,
}) => {
  const [hidden, setHidden] = useState(false);
  const [bgm, setBgm] = useState<BgmSnapshot>(() => bgmEngine.getSnapshot());
  const hiddenRef = useRef(false);
  const anchorYRef = useRef(0);
  const lastYRef = useRef(0);
  const filamentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => bgmEngine.subscribe(setBgm), []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initY = window.scrollY;
    anchorYRef.current = initY;
    lastYRef.current = initY;

    let rafId = 0;
    const updateOnFrame = () => {
      rafId = 0;
      const y = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, y / maxScroll));

      // Part B #1: Pure GPU scaleX progress filament (0 reflow, 0 re-render)
      if (filamentRef.current) {
        filamentRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      // TASK 4: >= 72px cumulative hysteresis prevents header flicker on micro scroll reversals
      const prevY = lastYRef.current;
      const movingDown = y > prevY;
      const movingUp = y < prevY;
      lastYRef.current = y;

      if (y <= 72) {
        if (hiddenRef.current) {
          hiddenRef.current = false;
          setHidden(false);
        }
        anchorYRef.current = y;
        return;
      }

      if (movingDown) {
        if (y < anchorYRef.current) anchorYRef.current = y;
        if (!hiddenRef.current && y - anchorYRef.current >= 72) {
          hiddenRef.current = true;
          setHidden(true);
          anchorYRef.current = y;
        }
      } else if (movingUp) {
        if (y > anchorYRef.current) anchorYRef.current = y;
        if (hiddenRef.current && anchorYRef.current - y >= 72) {
          hiddenRef.current = false;
          setHidden(false);
          anchorYRef.current = y;
        }
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateOnFrame);
      }
    };

    updateOnFrame();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const currentChapter = CHAPTER_NAV[Math.max(0, Math.min(CHAPTER_NAV.length - 1, activeAct - 1))];

  return (
    <>
      {/* Part B #1: Top 2px Iridescent "Feather-Light" Progress Filament */}
      <div className="progress-filament-track" aria-hidden="true">
        <div ref={filamentRef} id="scroll-progress-filament" className="progress-filament-bar" />
      </div>

      <header
        id="site-slim-header"
        className={`slim-topbar ${hidden ? 'slim-topbar--hidden' : ''}`}
        role="banner"
        data-header-hidden={hidden ? 'true' : 'false'}
      >
        <div className="slim-topbar__inner">
          <button
            id="nav-brand-top"
            type="button"
            className="slim-brand"
            onClick={() => onJumpToAct('act-1')}
            aria-label="返回頂部：生活在同一天空下"
          >
            <span className="slim-brand__zh">同一天空下</span>
            <span className="slim-brand__sep" aria-hidden="true">·</span>
            <span className="slim-brand__mono">HK 22.29°N</span>
          </button>

          <span className="slim-chapter-pill" aria-hidden="true">
            {currentChapter.num} · {currentChapter.label}
          </span>
        </div>
      </header>

      {/* Top-right delicate translucent frosted glass musical-note BGM toggle */}
      <button
        id="bgm-music-toggle"
        type="button"
        className={`bgm-glass-btn ${bgm.muted ? 'bgm-glass-btn--muted' : 'bgm-glass-btn--on'} ${bgm.awaitingGesture ? 'bgm-glass-btn--awaiting' : ''}`}
        onClick={() => bgmEngine.toggleMute()}
        aria-label={bgm.muted ? '開啟背景音樂' : '靜音背景音樂'}
        aria-pressed={!bgm.muted}
        title={bgm.muted ? '開啟背景音樂' : bgm.awaitingGesture ? '輕點畫面任意位置開始播放背景音樂' : '關閉背景音樂'}
        data-bgm-muted={bgm.muted ? 'true' : 'false'}
        data-bgm-playing={bgm.playing ? 'true' : 'false'}
        data-bgm-awaiting-gesture={bgm.awaitingGesture ? 'true' : 'false'}
        data-bgm-base-gain={bgm.baseGain.toFixed(3)}
      >
        <svg
          className="bgm-glass-btn__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" fill="currentColor" stroke="none" />
          <circle cx="18" cy="16" r="3" fill="currentColor" stroke="none" />
          {bgm.muted && <line x1="3.5" y1="3.5" x2="20.5" y2="20.5" strokeWidth="2.1" />}
        </svg>
      </button>

      <nav className="act-rail" aria-label="篇章導覽">
        {CHAPTER_NAV.map((item, idx) => {
          const isCurrent = activeAct === idx + 1;
          return (
            <button
              key={item.id}
              id={`rail-${item.id}`}
              type="button"
              className={`act-rail__item ${isCurrent ? 'act-rail__item--active' : ''}`}
              onClick={() => onJumpToAct(item.id)}
              aria-current={isCurrent ? 'step' : undefined}
              title={item.label}
            >
              <span className="act-rail__roman">{item.num}</span>
              <span className="act-rail__label">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
