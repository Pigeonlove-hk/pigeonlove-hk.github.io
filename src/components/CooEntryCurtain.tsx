import React, { useCallback, useEffect, useRef, useState } from 'react';
import { bgmEngine } from '../audio/bgmEngine';
import { pigeonAudio } from '../audio/pigeonAudio';
import { getViewportType, trackMilestone } from '../utils/analytics';

interface CooEntryCurtainProps {
  reducedMotion: boolean;
  onUnlockScroll: () => void;
  onComplete: () => void;
}

interface BurstFeatherSpec {
  id: number;
  src: string;
  side: -1 | 1; // -1 = left, +1 = right
  angleDeg: number;
  speedMul: number;
  scale: number;
  baseRot: number;
  rotSign: number;
  flutterFreq: number;
  flutterPhase: number;
  flutterAmp: number;
  depthBlur: boolean;
}

export type OrbPigeonFrameKey =
  | 'idle-base'
  | 'idle-blink'
  | 'idle-tilt'
  | 'preen-turn'
  | 'preen-tuck-1'
  | 'preen-tuck-2'
  | 'stretch-prep'
  | 'stretch-extend'
  | 'stretch-retract'
  | 'peck-lean'
  | 'peck-tap'
  | 'peck-lift'
  | 'takeoff-crouch'
  | 'flap-upstroke'
  | 'flap-downstroke'
  | 'flap-midglide'
  | 'flap-upstroke-2';

export type OrbPigeonIdleAction = 'blink' | 'tilt' | 'preen' | 'stretch' | 'peck';

interface PeckRipple {
  id: number;
  side: 'left' | 'right';
}

declare global {
  interface Window {
    __ORB_PIGEONS_QA__?: {
      triggerAction: (side: 'left' | 'right', action: OrbPigeonIdleAction) => void;
      setFrame: (side: 'left' | 'right', frame: OrbPigeonFrameKey) => void;
      getState: () => {
        phase: 'idle' | 'bursting';
        leftFrame: OrbPigeonFrameKey;
        rightFrame: OrbPigeonFrameKey;
        peckRipples: number;
      };
    };
  }
}

const ORB_PIGEON_FRAMES: Array<{ key: OrbPigeonFrameKey; src: string }> = [
  { key: 'idle-base', src: '/layers/orb-pigeons/idle-base.webp' },
  { key: 'idle-blink', src: '/layers/orb-pigeons/idle-blink.webp' },
  { key: 'idle-tilt', src: '/layers/orb-pigeons/idle-tilt.webp' },
  { key: 'preen-turn', src: '/layers/orb-pigeons/preen-turn.webp' },
  { key: 'preen-tuck-1', src: '/layers/orb-pigeons/preen-tuck-1.webp' },
  { key: 'preen-tuck-2', src: '/layers/orb-pigeons/preen-tuck-2.webp' },
  { key: 'stretch-prep', src: '/layers/orb-pigeons/stretch-prep.webp' },
  { key: 'stretch-extend', src: '/layers/orb-pigeons/stretch-extend.webp' },
  { key: 'stretch-retract', src: '/layers/orb-pigeons/stretch-retract.webp' },
  { key: 'peck-lean', src: '/layers/orb-pigeons/peck-lean.webp' },
  { key: 'peck-tap', src: '/layers/orb-pigeons/peck-tap.webp' },
  { key: 'peck-lift', src: '/layers/orb-pigeons/peck-lift.webp' },
  { key: 'takeoff-crouch', src: '/layers/orb-pigeons/takeoff-crouch.webp' },
  { key: 'flap-upstroke', src: '/layers/orb-pigeons/flap-upstroke.webp' },
  { key: 'flap-downstroke', src: '/layers/orb-pigeons/flap-downstroke.webp' },
  { key: 'flap-midglide', src: '/layers/orb-pigeons/flap-midglide.webp' },
  { key: 'flap-upstroke-2', src: '/layers/orb-pigeons/flap-upstroke-2.webp' },
];

const FLAP_CYCLE: OrbPigeonFrameKey[] = [
  'flap-upstroke',
  'flap-downstroke',
  'flap-midglide',
  'flap-upstroke-2',
];

const FEATHER_SPRITES = [
  '/layers/feather-1.png',
  '/layers/feather-2.png',
  '/layers/feather-3.png',
];

// 8 real transparent pigeon feathers: strictly 4 blown LEFT and 4 blown RIGHT from orb center
const BURST_SPECS: BurstFeatherSpec[] = [
  // 4 LEFT feathers
  {
    id: 0,
    src: '/layers/feather-1.png',
    side: -1,
    angleDeg: -148,
    speedMul: 1.05,
    scale: 0.92,
    baseRot: -28,
    rotSign: -1,
    flutterFreq: 5.4,
    flutterPhase: 0.2,
    flutterAmp: 24,
    depthBlur: false,
  },
  {
    id: 1,
    src: '/layers/feather-2.png',
    side: -1,
    angleDeg: -172,
    speedMul: 1.18,
    scale: 0.78,
    baseRot: -12,
    rotSign: 1,
    flutterFreq: 6.1,
    flutterPhase: 1.4,
    flutterAmp: 20,
    depthBlur: false,
  },
  {
    id: 2,
    src: '/layers/feather-3.png',
    side: -1,
    angleDeg: 164,
    speedMul: 0.94,
    scale: 0.72,
    baseRot: 18,
    rotSign: -1,
    flutterFreq: 5.0,
    flutterPhase: 2.3,
    flutterAmp: 22,
    depthBlur: false,
  },
  {
    id: 3,
    src: '/layers/feather-1.png',
    side: -1,
    angleDeg: -134,
    speedMul: 0.84,
    scale: 1.16,
    baseRot: -36,
    rotSign: 1,
    flutterFreq: 4.4,
    flutterPhase: 3.1,
    flutterAmp: 28,
    depthBlur: true,
  },
  // 4 RIGHT feathers
  {
    id: 4,
    src: '/layers/feather-2.png',
    side: 1,
    angleDeg: -32,
    speedMul: 1.06,
    scale: 0.94,
    baseRot: 28,
    rotSign: 1,
    flutterFreq: 5.3,
    flutterPhase: 0.7,
    flutterAmp: 24,
    depthBlur: false,
  },
  {
    id: 5,
    src: '/layers/feather-3.png',
    side: 1,
    angleDeg: -8,
    speedMul: 1.18,
    scale: 0.76,
    baseRot: 14,
    rotSign: -1,
    flutterFreq: 6.2,
    flutterPhase: 1.9,
    flutterAmp: 20,
    depthBlur: false,
  },
  {
    id: 6,
    src: '/layers/feather-1.png',
    side: 1,
    angleDeg: 16,
    speedMul: 0.95,
    scale: 0.7,
    baseRot: -16,
    rotSign: 1,
    flutterFreq: 5.1,
    flutterPhase: 2.8,
    flutterAmp: 22,
    depthBlur: false,
  },
  {
    id: 7,
    src: '/layers/feather-2.png',
    side: 1,
    angleDeg: -46,
    speedMul: 0.86,
    scale: 1.18,
    baseRot: 34,
    rotSign: -1,
    flutterFreq: 4.5,
    flutterPhase: 3.7,
    flutterAmp: 28,
    depthBlur: true,
  },
];

/**
 * Dreamy Minimalist Frosted-Glass "咕？" Entry Curtain
 * - Translucent liquid-crystal glass orb with LXGW WenKai TC "咕？" typography
 * - +20% larger semi-realistic metallic-neck illustrated Rock Pigeon pair perched on the orb rim
 * - Independent asynchronous idle life-cycle (blink, tilt, beak-preen, leg/wing stretch, playful orb-rim peck + glass ripple!)
 * - Line-1 synchronous audio unlock on click/tap: BGM (1.2s fade-in) + warm Rock Pigeon coo + soft wing flutter
 * - True multi-frame aerodynamic wing-flap take-off alongside 8 bursting real pigeon feathers
 * - Clean unmount at 1450ms (0% idle GPU cost)
 */
export const CooEntryCurtain: React.FC<CooEntryCurtainProps> = ({
  reducedMotion,
  onUnlockScroll,
  onComplete,
}) => {
  const [phase, setPhase] = useState<'idle' | 'bursting'>('idle');
  const [leftFrame, setLeftFrame] = useState<OrbPigeonFrameKey>('idle-base');
  const [rightFrame, setRightFrame] = useState<OrbPigeonFrameKey>('idle-base');
  const [peckRipples, setPeckRipples] = useState<PeckRipple[]>([]);

  const phaseRef = useRef<'idle' | 'bursting'>('idle');
  const leftFrameRef = useRef<OrbPigeonFrameKey>('idle-base');
  const rightFrameRef = useRef<OrbPigeonFrameKey>('idle-base');
  const peckRipplesRef = useRef<PeckRipple[]>([]);
  const triggeredRef = useRef(false);

  const featherElsRef = useRef<Array<HTMLImageElement | null>>([]);
  const leftBirdElRef = useRef<HTMLDivElement | null>(null);
  const rightBirdElRef = useRef<HTMLDivElement | null>(null);

  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const leftIdleTimersRef = useRef<number[]>([]);
  const rightIdleTimersRef = useRef<number[]>([]);
  const rippleSeqRef = useRef(1);
  const lastActionRef = useRef<{ left: OrbPigeonIdleAction; right: OrbPigeonIdleAction }>({
    left: 'blink',
    right: 'tilt',
  });

  const setSideFrame = useCallback((side: 'left' | 'right', frame: OrbPigeonFrameKey) => {
    if (side === 'left') {
      leftFrameRef.current = frame;
      setLeftFrame(frame);
    } else {
      rightFrameRef.current = frame;
      setRightFrame(frame);
    }
  }, []);

  const clearSideIdleTimers = useCallback((side: 'left' | 'right') => {
    const bag = side === 'left' ? leftIdleTimersRef : rightIdleTimersRef;
    bag.current.forEach((id) => window.clearTimeout(id));
    bag.current = [];
  }, []);

  const emitRimPeckRipple = useCallback((side: 'left' | 'right') => {
    const id = rippleSeqRef.current++;
    const next = [...peckRipplesRef.current.slice(-3), { id, side }];
    peckRipplesRef.current = next;
    setPeckRipples(next);
    const t = window.setTimeout(() => {
      const pruned = peckRipplesRef.current.filter((r) => r.id !== id);
      peckRipplesRef.current = pruned;
      setPeckRipples(pruned);
    }, 420);
    timersRef.current.push(t);
  }, []);

  // Run one charming, organically paced idle micro-action on either the left or right perched bird
  const runIdleAction = useCallback(
    (side: 'left' | 'right', action: OrbPigeonIdleAction, onDone?: () => void) => {
      if (phaseRef.current !== 'idle') return;
      clearSideIdleTimers(side);
      const bag = side === 'left' ? leftIdleTimersRef : rightIdleTimersRef;
      const pushTimer = (fn: () => void, ms: number) => {
        const id = window.setTimeout(() => {
          if (phaseRef.current === 'idle') fn();
        }, ms);
        bag.current.push(id);
      };

      if (action === 'blink') {
        setSideFrame(side, 'idle-blink');
        pushTimer(() => {
          setSideFrame(side, 'idle-base');
          onDone?.();
        }, 150);
        return;
      }

      if (action === 'tilt') {
        setSideFrame(side, 'idle-tilt');
        pushTimer(() => {
          setSideFrame(side, 'idle-base');
          onDone?.();
        }, 880);
        return;
      }

      if (action === 'preen') {
        // 用咀 R 羽毛: turn -> tuck-1 -> tuck-2 -> tuck-1 -> turn -> base
        setSideFrame(side, 'preen-turn');
        pushTimer(() => setSideFrame(side, 'preen-tuck-1'), 220);
        pushTimer(() => setSideFrame(side, 'preen-tuck-2'), 480);
        pushTimer(() => setSideFrame(side, 'preen-tuck-1'), 730);
        pushTimer(() => setSideFrame(side, 'preen-turn'), 980);
        pushTimer(() => {
          setSideFrame(side, 'idle-base');
          onDone?.();
        }, 1180);
        return;
      }

      if (action === 'stretch') {
        // 伸展爪腳: prep -> extend (~900ms hold) -> retract -> base
        setSideFrame(side, 'stretch-prep');
        pushTimer(() => setSideFrame(side, 'stretch-extend'), 220);
        pushTimer(() => setSideFrame(side, 'stretch-retract'), 1120);
        pushTimer(() => {
          setSideFrame(side, 'idle-base');
          onDone?.();
        }, 1380);
        return;
      }

      // action === 'peck' (烏低頭啄個 button + 18px pearl-glass rim ripple!)
      setSideFrame(side, 'peck-lean');
      pushTimer(() => {
        setSideFrame(side, 'peck-tap');
        emitRimPeckRipple(side);
      }, 175);
      pushTimer(() => setSideFrame(side, 'peck-lift'), 395);
      pushTimer(() => {
        setSideFrame(side, 'idle-base');
        onDone?.();
      }, 590);
    },
    [clearSideIdleTimers, emitRimPeckRipple, setSideFrame]
  );

  // Eagerly pre-decode all 17 orb pigeon WebPs + 3 burst feather PNGs so swaps & take-off have 0ms lag
  useEffect(() => {
    const urls = [...ORB_PIGEON_FRAMES.map((f) => f.src), ...FEATHER_SPRITES];
    for (const src of urls) {
      const img = new Image();
      img.decoding = 'sync';
      img.src = src;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    }
  }, []);

  // Independent asynchronous idle life-cycle schedulers (staggered 2.8–5.5s intervals)
  useEffect(() => {
    if (reducedMotion) return;

    const actionsPool: OrbPigeonIdleAction[] = ['preen', 'peck', 'stretch', 'tilt', 'blink'];

    const scheduleSide = (side: 'left' | 'right', initialDelayMs: number) => {
      const bag = side === 'left' ? leftIdleTimersRef : rightIdleTimersRef;
      const t = window.setTimeout(() => {
        if (phaseRef.current !== 'idle') return;
        const otherSide = side === 'left' ? 'right' : 'left';
        const candidates = actionsPool.filter(
          (a) => a !== lastActionRef.current[side] && a !== lastActionRef.current[otherSide]
        );
        const picked =
          candidates[Math.floor(Math.random() * candidates.length)] ||
          actionsPool[Math.floor(Math.random() * actionsPool.length)];
        lastActionRef.current[side] = picked;
        runIdleAction(side, picked, () => {
          const nextDelay = 2800 + Math.round(Math.random() * 2600); // 2.8s–5.4s
          scheduleSide(side, nextDelay);
        });
      }, initialDelayMs);
      bag.current.push(t);
    };

    scheduleSide('left', 1650);
    scheduleSide('right', 3350);

    return () => {
      clearSideIdleTimers('left');
      clearSideIdleTimers('right');
    };
  }, [clearSideIdleTimers, reducedMotion, runIdleAction]);

  // Deterministic QA hook for Playwright visual proof of idle micro-actions & wing-flap take-off
  useEffect(() => {
    window.__ORB_PIGEONS_QA__ = {
      triggerAction: (side, action) => runIdleAction(side, action),
      setFrame: (side, frame) => {
        clearSideIdleTimers(side);
        setSideFrame(side, frame);
        if (frame === 'peck-tap') emitRimPeckRipple(side);
      },
      getState: () => ({
        phase: phaseRef.current,
        leftFrame: leftFrameRef.current,
        rightFrame: rightFrameRef.current,
        peckRipples: peckRipplesRef.current.length,
      }),
    };
    return () => {
      delete window.__ORB_PIGEONS_QA__;
    };
  }, [clearSideIdleTimers, emitRimPeckRipple, runIdleAction, setSideFrame]);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      clearSideIdleTimers('left');
      clearSideIdleTimers('right');
    };
  }, [clearSideIdleTimers]);

  const triggerReveal = useCallback(() => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    phaseRef.current = 'bursting';

    // Stop idle schedulers immediately
    clearSideIdleTimers('left');
    clearSideIdleTimers('right');

    // LINE 1 — 100% SYNCHRONOUS AUDIO UNLOCK (zero await before .play() / resume()!)
    bgmEngine.attemptSyncPlayback(1.2);
    void pigeonAudio.tryUnlockNow();
    pigeonAudio.playRockPigeonCoo(0, 0.48);
    pigeonAudio.playSoftWingFlutter();
    trackMilestone('coo_curtain_entered', { viewport: getViewportType() });

    setPhase('bursting');
    setSideFrame('left', 'takeoff-crouch');
    setSideFrame('right', 'takeoff-crouch');

    // Reduced motion: gentle 300ms crossfade + immediate scroll unlock
    if (reducedMotion) {
      onUnlockScroll();
      const tDone = window.setTimeout(() => onComplete(), 340);
      timersRef.current.push(tDone);
      return;
    }

    // Unlock page / Lenis scrolling once mist begins clearing (~350ms)
    const tScroll = window.setTimeout(() => onUnlockScroll(), 350);
    timersRef.current.push(tScroll);

    // Unmount cleanly at 1450ms so zero overlay nodes remain in DOM (0% idle GPU cost)
    const tDone = window.setTimeout(() => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      onComplete();
    }, 1450);
    timersRef.current.push(tDone);

    // Analytical closed-form physics for BOTH the 8 bursting feathers AND the 2 wing-flapping pigeons!
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
    const dragK = 3.2;
    const radialReach = Math.min(360, Math.max(118, vw * 0.29));
    const breezeSpeedX = vw < 768 ? 46 : 110;
    const climbReachX = vw < 768 ? 132 : 185;
    const climbReachY = vw < 768 ? 148 : 190;
    const startTs = performance.now();
    let lastFlapBeat = -1;

    const renderFrameAt = (now: number) => {
      const elapsedMs = Math.max(0, now - startTs);
      const t = elapsedMs / 1000;
      const expTerm = 1 - Math.exp(-dragK * t);
      const u = Math.max(0, Math.min(1, (t - 0.08) / 0.37));
      const flutterEnv = u * u * (3 - 2 * u);

      // 1) Update 8 bursting feathers (4 left + 4 right)
      for (let i = 0; i < BURST_SPECS.length; i++) {
        const s = BURST_SPECS[i];
        const rad = (s.angleDeg * Math.PI) / 180;
        const reach = radialReach * s.speedMul;

        const impX = Math.cos(rad) * reach * expTerm;
        const impY = Math.sin(rad) * (reach * 0.85) * expTerm - 18 * expTerm;

        const breezeX = s.side * breezeSpeedX * t;
        const floatY = 22 * t * t;
        const swayX = Math.cos(t * (s.flutterFreq * 0.72) + s.flutterPhase) * (s.flutterAmp * 0.42) * flutterEnv;
        const swayY = Math.sin(t * s.flutterFreq + s.flutterPhase) * (s.flutterAmp * 0.62) * flutterEnv;

        const x = s.side * 14 + impX + breezeX + swayX;
        const rawY = -4 + impY + floatY + swayY;
        const maxY = vh * 0.42;
        const y = Math.max(-maxY, Math.min(maxY, rawY));

        const bank = Math.sin(t * s.flutterFreq + s.flutterPhase) * 24 * s.rotSign * flutterEnv;
        const rot = s.baseRot + s.side * Math.min(34, t * 28) + bank;

        let opacity = 0;
        if (elapsedMs < 50) {
          opacity = elapsedMs / 50;
        } else if (elapsedMs < 960) {
          opacity = s.depthBlur ? 0.84 : 0.98;
        } else {
          const fadeT = Math.min(1, (elapsedMs - 960) / 460);
          opacity = (s.depthBlur ? 0.84 : 0.98) * (1 - fadeT);
        }

        const el = featherElsRef.current[i];
        if (el) {
          el.style.opacity = opacity.toFixed(3);
          el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), 0) rotate(${rot.toFixed(1)}deg) scale(${s.scale.toFixed(3)})`;
          el.setAttribute('data-offset-x', x.toFixed(1));
        }
      }

      // 2) Update dual orb pigeons: 0–90ms coiled launch crouch -> 90–980ms aerodynamic wing-flap climb!
      if (elapsedMs < 90) {
        const crouchP = elapsedMs / 90;
        const squashY = 1 - 0.08 * Math.sin(crouchP * Math.PI);
        const shiftY = 2.2 * Math.sin(crouchP * Math.PI);
        if (leftBirdElRef.current) {
          leftBirdElRef.current.style.transform = `translate3d(0px, ${shiftY.toFixed(1)}px, 0) scaleY(${squashY.toFixed(3)})`;
          leftBirdElRef.current.style.opacity = '1';
        }
        if (rightBirdElRef.current) {
          rightBirdElRef.current.style.transform = `translate3d(0px, ${shiftY.toFixed(1)}px, 0) scaleY(${squashY.toFixed(3)})`;
          rightBirdElRef.current.style.opacity = '1';
        }
      } else {
        const flightMs = elapsedMs - 90;
        const beat = Math.floor(flightMs / 94); // ~94ms crisp wingbeat cadence
        if (beat !== lastFlapBeat) {
          lastFlapBeat = beat;
          setSideFrame('left', FLAP_CYCLE[beat % FLAP_CYCLE.length]);
          // Stagger right bird by 1 wingbeat phase for natural living motion
          setSideFrame('right', FLAP_CYCLE[(beat + 1) % FLAP_CYCLE.length]);
        }

        const p = Math.min(1, flightMs / 900);
        // Ease-out climb with lively upward lift on every downstroke
        const easeOut = 1 - Math.pow(1 - p, 2.15);
        const flapBobL = Math.sin(flightMs * 0.032) * 3.8 * (1 - p * 0.5);
        const flapBobR = Math.sin(flightMs * 0.032 + 1.4) * 3.8 * (1 - p * 0.5);

        const lx = -climbReachX * easeOut;
        const ly = -climbReachY * Math.pow(easeOut, 0.92) + flapBobL;
        const lRot = -10 - 15 * easeOut;
        const lScale = 1 + 0.16 * Math.sin(p * Math.PI * 0.75) - 0.14 * p;

        const rx = climbReachX * 1.04 * easeOut;
        const ry = -climbReachY * 1.05 * Math.pow(easeOut, 0.9) + flapBobR;
        const rRot = 11 + 15 * easeOut;
        const rScale = 1 + 0.15 * Math.sin(p * Math.PI * 0.78) - 0.14 * p;

        const birdOpacity = flightMs < 620 ? 1 : Math.max(0, 1 - (flightMs - 620) / 280);

        if (leftBirdElRef.current) {
          leftBirdElRef.current.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) rotate(${lRot.toFixed(1)}deg) scale(${lScale.toFixed(3)})`;
          leftBirdElRef.current.style.opacity = birdOpacity.toFixed(3);
        }
        if (rightBirdElRef.current) {
          rightBirdElRef.current.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) rotate(${rRot.toFixed(1)}deg) scale(${rScale.toFixed(3)})`;
          rightBirdElRef.current.style.opacity = birdOpacity.toFixed(3);
        }
      }

      if (elapsedMs < 1420) {
        rafRef.current = window.requestAnimationFrame(renderFrameAt);
      } else {
        rafRef.current = 0;
      }
    };

    renderFrameAt(startTs + 20);
  }, [clearSideIdleTimers, onComplete, onUnlockScroll, reducedMotion, setSideFrame]);

  return (
    <div
      id="coo-entry-curtain"
      className={`coo-curtain ${phase === 'bursting' ? 'coo-curtain--dissolving' : ''} ${reducedMotion ? 'coo-curtain--reduced' : ''}`}
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label="輕點「咕？」開啟香港鳩鴿聲景體驗"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Dreamy translucent frosted sky-glass veil (real Hong Kong skyline Hero glows through!) */}
      <div className="coo-curtain__veil" aria-hidden="true" />

      {/* 8 Aerodynamic Pigeon Feather Burst Sprites (4 left + 4 right) */}
      <div className="coo-curtain__feathers" aria-hidden="true">
        {BURST_SPECS.map((spec, idx) => (
          <img
            key={spec.id}
            ref={(node) => {
              featherElsRef.current[idx] = node;
            }}
            src={spec.src}
            alt=""
            draggable={false}
            loading="eager"
            decoding="sync"
            data-side={spec.side < 0 ? 'left' : 'right'}
            data-offset-x="0"
            className={`coo-burst-feather ${spec.depthBlur ? 'coo-burst-feather--blur' : ''}`}
          />
        ))}
      </div>

      {/* Centerpiece Translucent Liquid-Crystal "咕？" Orb + Semi-Realistic Metallic-Neck Pigeon Pair */}
      <div className={`coo-curtain__center ${phase === 'bursting' ? 'coo-curtain__center--burst' : ''}`}>
        <div className="coo-orb-stage">
          <span className="coo-orb-ripple" aria-hidden="true" />
          <span className="coo-orb-bloom-halo" aria-hidden="true" />

          {/* TASK 1: +20% Larger Semi-Realistic Metallic-Neck Illustrated Pigeon Pair on Orb Rim */}
          <div id="coo-perched-pigeons" className="coo-orb-pigeons" aria-hidden="true">
            {/* Soft contact reflections grounded on the orb's curved upper glass rim */}
            <span className="coo-orb-pigeon-shadow coo-orb-pigeon-shadow--left" />
            <span className="coo-orb-pigeon-shadow coo-orb-pigeon-shadow--right" />

            {/* Delicate 18px pearl-glass rim ripple arcs emitted on playful beak peck! */}
            {peckRipples.map((r) => (
              <span
                key={r.id}
                className={`coo-rim-peck-ripple coo-rim-peck-ripple--${r.side}`}
              />
            ))}

            {/* LEFT PIGEON — Perched at 10:30–11:30 facing inward (right); flips outward head-first when airborne up-left! */}
            <div
              id="coo-pigeon-left"
              ref={leftBirdElRef}
              className="coo-orb-bird coo-orb-bird--left"
              data-frame={leftFrame}
            >
              <div
                className={`coo-orb-bird__stack ${
                  leftFrame.startsWith('flap-') ? 'coo-orb-bird__stack--fly-left' : ''
                }`}
              >
                {ORB_PIGEON_FRAMES.map((frame) => (
                  <img
                    key={frame.key}
                    src={frame.src}
                    alt=""
                    draggable={false}
                    loading="eager"
                    decoding="sync"
                    className={`coo-orb-bird__sprite ${leftFrame === frame.key ? 'coo-orb-bird__sprite--shown' : ''}`}
                  />
                ))}
              </div>
            </div>

            {/* RIGHT PIGEON — Perched at 12:30–1:30 facing inward (mirrored left); flips outward head-first when airborne up-right! */}
            <div
              id="coo-pigeon-right"
              ref={rightBirdElRef}
              className="coo-orb-bird coo-orb-bird--right"
              data-frame={rightFrame}
            >
              <div
                className={`coo-orb-bird__stack ${
                  rightFrame.startsWith('flap-')
                    ? 'coo-orb-bird__stack--fly-right'
                    : 'coo-orb-bird__stack--flip'
                }`}
              >
                {ORB_PIGEON_FRAMES.map((frame) => (
                  <img
                    key={frame.key}
                    src={frame.src}
                    alt=""
                    draggable={false}
                    loading="eager"
                    decoding="sync"
                    className={`coo-orb-bird__sprite ${rightFrame === frame.key ? 'coo-orb-bird__sprite--shown' : ''}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <button
            id="coo-entry-orb"
            type="button"
            className="coo-orb-btn"
            aria-label="咕？輕點開啟聲景"
            onClick={triggerReveal}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerReveal();
              }
            }}
          >
            <span className="coo-orb-btn__ring" aria-hidden="true" />
            <span className="coo-orb-btn__gloss" aria-hidden="true" />
            <span className="coo-orb-btn__label">
              <span className="coo-orb-btn__char-coo">咕</span>
              <span className="coo-orb-btn__char-q">？</span>
            </span>
          </button>
        </div>
        <p className="coo-curtain__caption">輕點開啟聲景</p>
      </div>
    </div>
  );
};
