/**
 * 100% Real Wildlife Field-Recording Audio Engine (Zero Oscillators / Zero Robotic Synths)
 *
 * - ITEM 2: Wing-flight SFX attenuated by 40% (mastered at 0.6x / -4.44 dB + 80ms fades + airy playback gain).
 * - ITEM 5: 10-Variation Real Rock Pigeon Vocalization Bank (/audio/rock-coo-01.mp3 .. rock-coo-10.mp3)
 *           driven by a no-repeat Fisher-Yates shuffle deck (never repeats consecutive calls).
 * - ITEM 7: Audio ON by default with immediate unlock attempt + invisible one-time global gesture unlocker
 *           (pointerdown, touchstart, click, wheel, keydown) — no top-right mute pill needed.
 */

import { bgmEngine } from './bgmEngine';

const ROCK_COO_IDS = [
  'rock-coo-01',
  'rock-coo-02',
  'rock-coo-03',
  'rock-coo-04',
  'rock-coo-05',
  'rock-coo-06',
  'rock-coo-07',
  'rock-coo-08',
  'rock-coo-09',
  'rock-coo-10',
] as const;

type RockCooId = (typeof ROCK_COO_IDS)[number];
type TrackId = RockCooId | 'spotted-dove-call' | 'pigeon-wing-flight';

const TRACK_URLS: Record<TrackId, string> = {
  'rock-coo-01': '/audio/rock-coo-01.mp3',
  'rock-coo-02': '/audio/rock-coo-02.mp3',
  'rock-coo-03': '/audio/rock-coo-03.mp3',
  'rock-coo-04': '/audio/rock-coo-04.mp3',
  'rock-coo-05': '/audio/rock-coo-05.mp3',
  'rock-coo-06': '/audio/rock-coo-06.mp3',
  'rock-coo-07': '/audio/rock-coo-07.mp3',
  'rock-coo-08': '/audio/rock-coo-08.mp3',
  'rock-coo-09': '/audio/rock-coo-09.mp3',
  'rock-coo-10': '/audio/rock-coo-10.mp3',
  'spotted-dove-call': '/audio/spotted-dove-call.mp3',
  'pigeon-wing-flight': '/audio/pigeon-wing-flight.mp3',
};

class RealPigeonAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<TrackId, AudioBuffer>();
  private loading = new Map<TrackId, Promise<AudioBuffer | null>>();
  private enabled = true; // ITEM 7: ON by default
  private unlocked = false;
  private gestureAttached = false;

  // ITEM 5: No-repeat Fisher-Yates shuffle deck over all 10 real Rock Pigeon calls
  private deck: RockCooId[] = [];
  private lastCooId: RockCooId | null = null;

  private lastPlayAt: Record<'rock-coo' | 'spotted-dove' | 'wing-flight' | 'feather', number> = {
    'rock-coo': 0,
    'spotted-dove': 0,
    'wing-flight': 0,
    feather: 0,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      this.attachSilentAutoUnlock();
      // Attempt immediate silent unlock for browsers/environments that permit autoplay
      void this.tryUnlockNow();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getLastPlayedCooId(): string | null {
    return this.lastCooId;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.84;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private attachSilentAutoUnlock(): void {
    if (this.gestureAttached || typeof window === 'undefined') return;
    this.gestureAttached = true;

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'click',
      'wheel',
      'keydown',
    ];

    const onFirstGesture = () => {
      void this.tryUnlockNow();
      events.forEach((ev) => window.removeEventListener(ev, onFirstGesture));
    };

    events.forEach((ev) =>
      window.addEventListener(ev, onFirstGesture, { once: true, passive: true })
    );
  }

  public async tryUnlockNow(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (!this.unlocked) {
        // Silent 1-sample buffer unlock for iOS Safari & Chrome autoplay policy
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        this.unlocked = true;
        // Warm cache with a few initial tracks in the background (non-blocking)
        void this.loadTrack('rock-coo-01');
        void this.loadTrack('rock-coo-02');
        void this.loadTrack('rock-coo-03');
        void this.loadTrack('spotted-dove-call');
        void this.loadTrack('pigeon-wing-flight');
      }
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  private nextShuffledRockCoo(): RockCooId {
    if (this.deck.length === 0) {
      const fresh: RockCooId[] = [...ROCK_COO_IDS];
      // Fisher-Yates shuffle
      for (let i = fresh.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
      }
      // Guarantee first card of new deck never matches the immediately previous played call
      if (this.lastCooId && fresh[fresh.length - 1] === this.lastCooId && fresh.length > 1) {
        [fresh[0], fresh[fresh.length - 1]] = [fresh[fresh.length - 1], fresh[0]];
      }
      this.deck = fresh;
    }
    const chosen = this.deck.pop()!;
    this.lastCooId = chosen;
    return chosen;
  }

  private async loadTrack(id: TrackId): Promise<AudioBuffer | null> {
    if (this.buffers.has(id)) return this.buffers.get(id)!;
    if (this.loading.has(id)) return this.loading.get(id)!;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = (async () => {
      try {
        const res = await fetch(TRACK_URLS[id]);
        if (!res.ok) return null;
        const arrBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrBuf);
        this.buffers.set(id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(id);
      }
    })();

    this.loading.set(id, promise);
    return promise;
  }

  private playBuffer(
    id: TrackId,
    channel: 'rock-coo' | 'spotted-dove' | 'wing-flight' | 'feather',
    opts: {
      panStart?: number;
      panEnd?: number;
      gain?: number;
      playbackRate?: number;
      cooldownMs?: number;
      maxDuration?: number;
      fadeIn?: number;
      fadeOut?: number;
    } = {}
  ): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const nowMs = performance.now();
    const cooldown = opts.cooldownMs ?? 480;
    if (nowMs - this.lastPlayAt[channel] < cooldown) return;
    this.lastPlayAt[channel] = nowMs;

    const fire = (buf: AudioBuffer | null) => {
      if (!buf || !this.enabled || !this.ctx || !this.masterGain) return;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const rate = opts.playbackRate ?? 1.0;
      src.playbackRate.value = rate;

      const rawDur = buf.duration / rate;
      const dur = opts.maxDuration ? Math.min(rawDur, opts.maxDuration) : rawDur;
      const fadeIn = opts.fadeIn ?? 0.045;
      const fadeOut = opts.fadeOut ?? 0.08;
      const targetGain = opts.gain ?? 0.78;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(targetGain, now + fadeIn);
      env.gain.setValueAtTime(targetGain, Math.max(now + fadeIn + 0.02, now + dur - fadeOut));
      env.gain.linearRampToValueAtTime(0.0001, now + dur);

      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        const pStart = Math.max(-0.9, Math.min(0.9, opts.panStart ?? 0));
        const pEnd = Math.max(-0.9, Math.min(0.9, opts.panEnd ?? pStart));
        panner.pan.setValueAtTime(pStart, now);
        if (pEnd !== pStart) {
          panner.pan.linearRampToValueAtTime(pEnd, now + Math.min(dur, 2.8));
        }
        src.connect(env).connect(panner).connect(this.masterGain);
      } else {
        src.connect(env).connect(this.masterGain);
      }

      bgmEngine.duckFor(dur);
      src.start(now);
      if (opts.maxDuration) {
        src.stop(now + dur + 0.02);
      }
    };

    const cached = this.buffers.get(id);
    if (cached) {
      fire(cached);
    } else {
      void this.loadTrack(id).then(fire);
    }
  }

  /** Plays a non-repeating real Rock Pigeon call from the 10-variation bank */
  public playRockPigeonCoo(pan = 0, gainOverride?: number): RockCooId {
    const id = this.nextShuffledRockCoo();
    const subtlePitch = 0.98 + Math.random() * 0.04;
    this.playBuffer(id, 'rock-coo', {
      panStart: pan,
      panEnd: pan,
      gain: gainOverride ?? 0.76,
      playbackRate: subtlePitch,
      cooldownMs: 420,
    });
    return id;
  }

  /** Plays genuine Hong Kong Spotted Dove (Spilopelia chinensis) call */
  public playSpottedDoveCall(pan = 0): void {
    const subtlePitch = 0.98 + Math.random() * 0.04;
    this.playBuffer('spotted-dove-call', 'spotted-dove', {
      panStart: pan,
      panEnd: pan,
      gain: 0.8,
      playbackRate: subtlePitch,
      cooldownMs: 700,
    });
  }

  /** ITEM 2: 40% quieter, airy, non-startling stereo-panned wing flight */
  public playWingFlight(panStart = -0.75, panEnd = 0.75): void {
    this.playBuffer('pigeon-wing-flight', 'wing-flight', {
      panStart,
      panEnd,
      gain: 0.54, // Compounded with -4.44 dB mastered file for soft, airy presence
      playbackRate: 1.0,
      cooldownMs: 2200,
      fadeIn: 0.08,
      fadeOut: 0.12,
    });
  }

  /** FIX 6: Gentle low-volume 2-beat wing flutter for 360° pixel pigeon "拍拍翼" */
  public playSoftWingFlutter(): void {
    this.playBuffer('pigeon-wing-flight', 'wing-flight', {
      panStart: -0.15,
      panEnd: 0.15,
      gain: 0.26,
      playbackRate: 1.16,
      maxDuration: 0.78,
      cooldownMs: 900,
      fadeIn: 0.05,
      fadeOut: 0.14,
    });
  }

  /** ITEM 10: Delicate whisper flutter when user clicks a floating feather */
  public playFeatherBreeze(pan = 0): void {
    this.playBuffer('pigeon-wing-flight', 'feather', {
      panStart: pan,
      panEnd: Math.max(-0.85, Math.min(0.85, pan + 0.25)),
      gain: 0.22,
      playbackRate: 1.38,
      maxDuration: 0.55,
      cooldownMs: 260,
      fadeIn: 0.06,
      fadeOut: 0.18,
    });
  }
}

export const pigeonAudio = new RealPigeonAudioEngine();
