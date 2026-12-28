/**
 * Seamless Classical BGM Loop Engine with Immediate Autoplay, Persistent Synchronous
 * Capture-Phase Gesture Unlock, Auto-Ducking, and Tab-Visibility Politeness
 *
 * Acoustic Calibration (Verified via ffmpeg ebur128):
 * - Rock Pigeon coos (10 tracks): avg -16.61 LUFS, runtime gain 0.84 * 0.76 = 0.6384 (-3.90 dB) => -20.51 LUFS effective
 * - Mastered BGM (/audio/bgm-sky-loop.mp3): -24.00 LUFS, LRA 4.3 LU, baked 1.0s hsin fade-in & 1.0s hsin fade-out
 * - Target relative volume: 15% linear (-16.48 dB below pigeon coos) => -36.99 LUFS effective
 * - Required runtime base gain: 10^((-36.99 - (-24.00)) / 20) = 0.224
 * - Auto-ducking gain during coos/wing-flaps: 65% of base = 0.1456 (~9.75% relative to coos)
 */

const BGM_URL = '/audio/bgm-sky-loop.mp3';
export const BASE_BGM_GAIN = 0.224;
export const DUCK_RATIO = 0.65;

const UNLOCK_EVENTS: ReadonlyArray<keyof WindowEventMap> = [
  'pointerdown',
  'pointerup',
  'touchend',
  'click',
  'keydown',
];

export interface BgmSnapshot {
  muted: boolean;
  playing: boolean;
  unlocked: boolean;
  awaitingGesture: boolean;
  baseGain: number;
}

type BgmListener = (snap: BgmSnapshot) => void;

declare global {
  interface Window {
    __BGM_QA__?: {
      getSnapshot: () => BgmSnapshot;
      simulateBlockedAutoplay: () => void;
    };
  }
}

class BackgroundMusicEngine {
  private audioEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private usingWebAudio = false;

  private userMuted = false; // Default ON — independent of pigeonAudio.ts
  private playing = false;
  private unlocked = false;
  private awaitingGesture = false;
  private ducked = false;
  private initialized = false;
  private unlockListenersAttached = false;
  private playAttemptSeq = 0;

  private duckRecoverTimer: number | null = null;
  private pauseTimer: number | null = null;
  private volRafId = 0;
  private currentFallbackVol = 0;

  private listeners = new Set<BgmListener>();

  constructor() {
    if (typeof window !== 'undefined') {
      this.init();
    }
  }

  /**
   * Persistent capture-phase unlock handler:
   * - Runs in capture phase on window so stopPropagation() on cards/canvases never blocks unlock.
   * - Calls audioEl.play() and audioCtx.resume() SYNCHRONOUSLY on line 1 (zero await/fetch/setTimeout).
   * - Stays attached until verified playback (!audioEl.paused && audioCtx running) or explicit user mute.
   */
  private readonly onUserGestureCapture = (ev: Event): void => {
    if (this.userMuted || document.hidden) return;

    // Let direct clicks on the top-right mute button or entry orb handle playback directly without race conditions
    const target = ev.target as HTMLElement | null;
    if (
      target &&
      typeof target.closest === 'function' &&
      target.closest('#bgm-music-toggle, #coo-entry-orb')
    ) {
      return;
    }

    if (this.isPlaybackVerified()) {
      this.detachGestureUnlockers();
      return;
    }

    this.attemptSyncPlayback(1.0);
  };

  private init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    const audio = new Audio();
    audio.src = BGM_URL;
    audio.loop = true;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');
    audio.volume = 0;
    audio.load();
    this.audioEl = audio;

    // Keep playback status accurate if OS/browser interrupts media externally
    audio.addEventListener('pause', () => {
      if (!this.userMuted && !document.hidden && this.playing) {
        this.playing = false;
        this.emit();
      }
    });

    // Tab-visibility politeness: fade out & pause when tab hides, resume gently on return
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.handleTabHidden();
      } else {
        this.handleTabVisible();
      }
    });

    // Expose read/test hook for deterministic Playwright autoplay/unlock verification
    window.__BGM_QA__ = {
      getSnapshot: () => this.getSnapshot(),
      simulateBlockedAutoplay: () => {
        if (this.audioEl) {
          this.audioEl.pause();
          this.audioEl.currentTime = 0;
        }
        this.playing = false;
        this.unlocked = false;
        this.userMuted = false;
        this.awaitingGesture = true;
        this.attachGestureUnlockers();
        this.emit();
      },
    };

    // Attach persistent capture-phase unlockers up front; detached as soon as autoplay/unlock succeeds
    this.attachGestureUnlockers();

    // Immediate best-effort autoplay on mount (zero clicks needed on permissive browsers)
    if (!document.hidden) {
      this.attemptSyncPlayback(1.0);
    }
  }

  private attachGestureUnlockers(): void {
    if (this.unlockListenersAttached || typeof window === 'undefined') return;
    this.unlockListenersAttached = true;
    for (const ev of UNLOCK_EVENTS) {
      window.addEventListener(ev, this.onUserGestureCapture, { capture: true, passive: true });
    }
  }

  private detachGestureUnlockers(): void {
    if (!this.unlockListenersAttached || typeof window === 'undefined') return;
    this.unlockListenersAttached = false;
    for (const ev of UNLOCK_EVENTS) {
      window.removeEventListener(ev, this.onUserGestureCapture, { capture: true });
    }
  }

  private isPlaybackVerified(): boolean {
    if (!this.audioEl || this.audioEl.paused) return false;
    if (this.usingWebAudio && this.ctx && this.ctx.state !== 'running') return false;
    return this.playing && this.unlocked;
  }

  private ensureWebAudioGraph(): void {
    if (this.usingWebAudio || !this.audioEl || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(this.audioEl);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      source.connect(gain).connect(ctx.destination);

      this.audioEl.volume = 1; // Master gain controlled smoothly by GainNode
      this.ctx = ctx;
      this.gainNode = gain;
      this.usingWebAudio = true;
    } catch {
      this.usingWebAudio = false;
      if (this.audioEl) {
        this.audioEl.volume = 0;
        this.currentFallbackVol = 0;
      }
    }
  }

  private targetGain(): number {
    if (this.userMuted || document.hidden) return 0;
    return this.ducked ? BASE_BGM_GAIN * DUCK_RATIO : BASE_BGM_GAIN;
  }

  private rampGainTo(target: number, durationSec: number): void {
    const safeTarget = Math.max(0, Math.min(1, target));
    if (this.usingWebAudio && this.ctx && this.gainNode) {
      const now = this.ctx.currentTime;
      const g = this.gainNode.gain;
      try {
        g.cancelScheduledValues(now);
        const cur = Math.max(0.0001, g.value);
        g.setValueAtTime(cur, now);
        g.linearRampToValueAtTime(Math.max(0.0001, safeTarget), now + Math.max(0.02, durationSec));
        if (safeTarget === 0) {
          g.setValueAtTime(0, now + Math.max(0.02, durationSec) + 0.01);
        }
      } catch {
        g.value = safeTarget;
      }
      return;
    }

    // HTML5 Audio fallback smooth rAF volume ramp
    if (!this.audioEl) return;
    if (this.volRafId) {
      window.cancelAnimationFrame(this.volRafId);
      this.volRafId = 0;
    }
    const startVol = this.currentFallbackVol;
    const startTs = performance.now();
    const durMs = Math.max(20, durationSec * 1000);
    const step = (ts: number) => {
      const t = Math.min(1, (ts - startTs) / durMs);
      const next = startVol + (safeTarget - startVol) * t;
      this.currentFallbackVol = next;
      if (this.audioEl) this.audioEl.volume = Math.max(0, Math.min(1, next));
      if (t < 1) {
        this.volRafId = window.requestAnimationFrame(step);
      } else {
        this.volRafId = 0;
      }
    };
    this.volRafId = window.requestAnimationFrame(step);
  }

  /**
   * CRITICAL SYNCHRONOUS CALLSTACK ENTRYPOINT:
   * Invokes audioCtx.resume() and audioEl.play() synchronously without any preceding await/fetch/setTimeout
   * so iOS Safari, Android Chrome, and WhatsApp/Messenger in-app browsers always accept the gesture token.
   */
  public attemptSyncPlayback(fadeInSec = 1.0): void {
    if (!this.audioEl || this.userMuted || document.hidden) return;
    if (this.pauseTimer) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }

    this.ensureWebAudioGraph();

    const wasPlaying = this.playing && !this.audioEl.paused;
    if (!wasPlaying) {
      if (this.usingWebAudio && this.ctx && this.gainNode) {
        this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime);
        this.gainNode.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      } else {
        this.audioEl.volume = 0;
        this.currentFallbackVol = 0;
      }
    }

    const seq = ++this.playAttemptSeq;

    // 1. Synchronous AudioContext resume (no await before play!)
    let resumePromise: Promise<void> | null = null;
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        resumePromise = this.ctx.resume();
      } catch {
        resumePromise = null;
      }
    }

    // 2. Synchronous HTMLAudioElement.play() on the exact same gesture callstack
    let playPromise: Promise<void> | undefined;
    try {
      playPromise = this.audioEl.play();
    } catch {
      this.handleAutoplayBlocked();
      return;
    }

    const verifyAndFinalize = () => {
      if (seq !== this.playAttemptSeq) return;
      if (this.userMuted || document.hidden) {
        this.audioEl?.pause();
        this.playing = false;
        this.emit();
        return;
      }

      const audioRunning = Boolean(this.audioEl && !this.audioEl.paused);
      const ctxRunning = !this.usingWebAudio || !this.ctx || this.ctx.state === 'running';

      if (audioRunning && ctxRunning) {
        this.unlocked = true;
        this.awaitingGesture = false;
        this.playing = true;
        this.detachGestureUnlockers();
        this.rampGainTo(this.targetGain(), fadeInSec);
        this.emit();
      } else {
        // Browser allowed play() promise or suspended AudioContext — keep capture listeners armed!
        this.handleAutoplayBlocked();
      }
    };

    const handleFailure = () => {
      if (seq !== this.playAttemptSeq) return;
      this.handleAutoplayBlocked();
    };

    if (playPromise && typeof playPromise.then === 'function') {
      Promise.all([
        playPromise,
        resumePromise ? resumePromise.catch(() => undefined) : Promise.resolve(),
      ]).then(verifyAndFinalize, handleFailure);
    } else {
      verifyAndFinalize();
    }
  }

  private handleAutoplayBlocked(): void {
    this.playing = false;
    if (!this.userMuted) {
      this.awaitingGesture = true;
      this.attachGestureUnlockers();
    }
    this.emit();
  }

  /**
   * Independent BGM-only mute toggle:
   * - Never mutes, pauses, or suspends pigeonAudio.ts (Rock Pigeon coos & wing flight stay 100% audible).
   * - Muting sets userMuted = true and detaches gesture unlockers.
   * - Unmuting clears userMuted and starts playback synchronously inside the click gesture!
   */
  public toggleMute(): boolean {
    if (this.userMuted) {
      this.userMuted = false;
      this.emit();
      this.attemptSyncPlayback(0.5);
    } else {
      this.userMuted = true;
      this.awaitingGesture = false;
      this.detachGestureUnlockers();
      this.rampGainTo(0, 0.35);
      if (this.pauseTimer) window.clearTimeout(this.pauseTimer);
      this.pauseTimer = window.setTimeout(() => {
        if (this.userMuted && this.audioEl) {
          this.audioEl.pause();
          this.playing = false;
          this.emit();
        }
      }, 370);
      this.emit();
    }
    return this.userMuted;
  }

  /** Cinema-grade auto-ducking whenever a real pigeon coo or wing-flap plays */
  public duckFor(durationSec: number): void {
    if (this.userMuted || !this.playing) return;
    this.ducked = true;
    this.rampGainTo(BASE_BGM_GAIN * DUCK_RATIO, 0.18);

    if (this.duckRecoverTimer) {
      window.clearTimeout(this.duckRecoverTimer);
    }
    const holdMs = Math.max(450, Math.round((durationSec + 0.4) * 1000));
    this.duckRecoverTimer = window.setTimeout(() => {
      this.ducked = false;
      this.duckRecoverTimer = null;
      if (!this.userMuted && this.playing && !document.hidden) {
        this.rampGainTo(BASE_BGM_GAIN, 0.55);
      }
    }, holdMs);
  }

  private handleTabHidden(): void {
    if (!this.playing) return;
    this.rampGainTo(0, 0.28);
    if (this.pauseTimer) window.clearTimeout(this.pauseTimer);
    this.pauseTimer = window.setTimeout(() => {
      if (document.hidden && this.audioEl) {
        this.audioEl.pause();
        this.playing = false;
        this.emit();
      }
    }, 310);
  }

  private handleTabVisible(): void {
    if (this.userMuted) return;
    if (this.unlocked) {
      this.attemptSyncPlayback(0.75);
    } else {
      this.attachGestureUnlockers();
    }
  }

  public getSnapshot(): BgmSnapshot {
    return {
      muted: this.userMuted,
      playing: this.playing,
      unlocked: this.unlocked,
      awaitingGesture: this.awaitingGesture && !this.userMuted,
      baseGain: BASE_BGM_GAIN,
    };
  }

  public subscribe(listener: BgmListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }
}

export const bgmEngine = new BackgroundMusicEngine();
