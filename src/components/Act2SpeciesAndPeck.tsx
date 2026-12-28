import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACT2_EMPATHY_PORTRAITS,
  COMMON_HK_BIRD_SPECIES,
  PECK_MICRO_FACTS,
  PIGEON_DOVE_SPECIES,
  SpeciesId,
} from '../data/editorialData';
import { DepthReliefPortrait } from '../engine/DepthReliefPortrait';
import { Tilt4DVector } from '../hooks/useMobileTilt4D';
import { useSceneVisibility } from '../hooks/useSceneVisibility';
import { pigeonAudio } from '../audio/pigeonAudio';
import { scheduleScrollTriggerRefresh } from '../utils/scrollRefresh';
import { trackMilestone } from '../utils/analytics';
import { SilentGapDeck } from './SilentGapDeck';

interface Act2SpeciesAndPeckProps {
  parallax: Tilt4DVector;
  reducedMotion: boolean;
  screenshotMode: boolean;
}

interface GrainSeed {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  rx: number;
  ry: number;
  floorY: number;
  settled: boolean;
  eaten: boolean;
  popAtMs: number;
  hue: 'gold' | 'amber' | 'oat';
}

interface FloatingHeart {
  id: number;
  xPct: number;
}

interface SleepBubble {
  id: number;
  size: number;
  offsetX: number;
  driftY: number;
  driftX: number;
  durationMs: number;
  popping: boolean;
}

type PetSpriteKey =
  | 'idle'
  | 'walk-step'
  | 'peck-dip'
  | 'peck-eat'
  | 'loaf-awake'
  | 'loaf-look'
  | 'loaf-fluff-drowsy'
  | 'loaf-sleep'
  | 'loaf-wake-pop';

type LifeStage = 'idle_stand' | 'foraging' | 'loaf_sit' | 'loaf_fluff' | 'deep_sleep' | 'waking';

const PET_SPRITE_LIST: Array<{ key: PetSpriteKey; src: string; alt: string }> = [
  {
    key: 'idle',
    src: '/layers/pet-pigeon-idle.webp',
    alt: '在紐約華盛頓廣場公園草地上昂首站立的原鴿',
  },
  {
    key: 'walk-step',
    src: '/layers/pet-pigeon-walk-step.webp',
    alt: '在公園草地上輕快邁步走動的原鴿',
  },
  {
    key: 'peck-dip',
    src: '/layers/pet-pigeon-peck-dip.webp',
    alt: '低頭瞄準草地穀糧的原鴿',
  },
  {
    key: 'peck-eat',
    src: '/layers/pet-pigeon-peck-eat.webp',
    alt: '俯身輕啄草地上金黃穀糧的原鴿',
  },
  {
    key: 'loaf-awake',
    src: '/layers/pet-pigeon-loaf-awake.webp',
    alt: '把雙腳藏進蓬鬆腹羽、安坐草地的麵包坐姿原鴿',
  },
  {
    key: 'loaf-look',
    src: '/layers/pet-pigeon-loaf-look.webp',
    alt: '麵包坐姿下好奇微偏頭張望的原鴿',
  },
  {
    key: 'loaf-fluff-drowsy',
    src: '/layers/pet-pigeon-loaf-fluff-drowsy.webp',
    alt: '蓬起胸羽縮起脖子、半瞇雙眼準備打盹的原鴿',
  },
  {
    key: 'loaf-sleep',
    src: '/layers/pet-pigeon-loaf-sleep.webp',
    alt: '雙眼緊閉、將鳥喙埋進蓬鬆胸羽安睡的原鴿',
  },
  {
    key: 'loaf-wake-pop',
    src: '/layers/pet-pigeon-loaf-wake-pop.webp',
    alt: '聽見穀糧落下瞬間睜大亮眼醒來的原鴿',
  },
];

const MAX_ACTIVE_GRAINS = 110;
// TASK 3: Post-eating standing idle wait strictly shortened by 4000ms (old: 10000–12000ms -> new: 6000–8000ms)
const POST_EAT_IDLE_MIN_MS = 6000;
const POST_EAT_IDLE_MAX_MS = 8000;

declare global {
  interface Window {
    __PET_PIGEON_QA__?: {
      enterLoaf: () => void;
      enterFluff: () => void;
      enterSleep: () => void;
      triggerPostEatIdle: () => number;
      getStats: () => {
        lifeStage: LifeStage;
        activeSprite: PetSpriteKey;
        uneatenGrains: number;
        pecksEaten: number;
        sleepBubbles: number;
        lastWakeMs: number;
        postEatIdleRangeMs: [number, number];
        lastScheduledIdleMs: number;
      };
    };
  }
}

export const Act2SpeciesAndPeck: React.FC<Act2SpeciesAndPeckProps> = ({
  parallax,
  reducedMotion,
  screenshotMode,
}) => {
  const { ref: peckSecRef, visible: peckVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '30% 0px 30% 0px',
    true
  );
  const { ref: portraitsRef, visible: portraitsVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '50% 0px 50% 0px',
    true
  );
  const { ref: speciesRef, visible: speciesVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '50% 0px 50% 0px',
    true
  );
  const { ref: commonBirdsRef, visible: commonBirdsVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '50% 0px 50% 0px',
    true
  );

  // TASK 1: Living Pigeon Life-Cycle State Machine
  const [birdXPct, setBirdXPct] = useState(50);
  const [facing, setFacing] = useState<'left' | 'right'>('left');
  const [lifeStage, setLifeStage] = useState<LifeStage>('idle_stand');
  const [activeSprite, setActiveSprite] = useState<PetSpriteKey>('idle');
  const [isWalking, setIsWalking] = useState(false);
  const [walkDurationMs, setWalkDurationMs] = useState(520);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const [sleepBubbles, setSleepBubbles] = useState<SleepBubble[]>([]);
  const [factIndex, setFactIndex] = useState(0);
  const [factDir, setFactDir] = useState<'next' | 'prev'>('next');
  const [factAnimKey, setFactAnimKey] = useState(0);
  const [factDragX, setFactDragX] = useState(0);
  const [factDragging, setFactDragging] = useState(false);
  const [uneatenGrainCount, setUneatenGrainCount] = useState(0);
  const [pecksEatenCount, setPecksEatenCount] = useState(0);
  const [interactionCount, setInteractionCount] = useState(0);
  const [lastWakeMs, setLastWakeMs] = useState(0);

  // Section A: Dedicated 3-Species Pigeon & Dove Field Guide (原鴿 default + 珠頸斑鳩 2.0x loupe)
  const [activeSpeciesId, setActiveSpeciesId] = useState<SpeciesId>('rock');
  const [speciesSlideDir, setSpeciesSlideDir] = useState<'next' | 'prev'>('next');
  const [speciesAnimKey, setSpeciesAnimKey] = useState(0);
  const [speciesDragX, setSpeciesDragX] = useState(0);
  const [speciesDragging, setSpeciesDragging] = useState(false);
  const [speciesLoupeOpen, setSpeciesLoupeOpen] = useState(false);
  const [speciesDetailOpen, setSpeciesDetailOpen] = useState(false);
  const speciesStripRef = useRef<HTMLDivElement | null>(null);
  const speciesSwipeRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    axis: 'x' | 'y' | null;
  }>({ active: false, pointerId: null, startX: 0, startY: 0, axis: null });

  // Section B: Standalone 20 Common Hong Kong Urban & Park Birds Subsection (樹麻雀 01/20 default visible)
  const [activeCommonId, setActiveCommonId] = useState<SpeciesId>('tree-sparrow');
  const [commonSlideDir, setCommonSlideDir] = useState<'next' | 'prev'>('next');
  const [commonAnimKey, setCommonAnimKey] = useState(0);
  const [commonDragX, setCommonDragX] = useState(0);
  const [commonDragging, setCommonDragging] = useState(false);
  const [commonDetailOpen, setCommonDetailOpen] = useState(false);
  const commonStripRef = useRef<HTMLDivElement | null>(null);
  const commonSwipeRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    axis: 'x' | 'y' | null;
  }>({ active: false, pointerId: null, startX: 0, startY: 0, axis: null });

  // 2D Grain-Scattering Physics Canvas & Living Lifecycle Refs
  const stageRef = useRef<HTMLDivElement | null>(null);
  const grainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const grainsRef = useRef<GrainSeed[]>([]);
  const grainSeqRef = useRef(1);
  const birdXRef = useRef(50);
  const facingRef = useRef<'left' | 'right'>('left');
  const lifeStageRef = useRef<LifeStage>('idle_stand');
  const activeSpriteRef = useRef<PetSpriteKey>('idle');
  const pecksEatenRef = useRef(0);
  const lastWakeMsRef = useRef(0);
  const lastScheduledIdleMsRef = useRef(0);
  const sleepBubblesRef = useRef<SleepBubble[]>([]);
  const timersRef = useRef<number[]>([]);
  const walkStrideIntervalRef = useRef<number | null>(null);
  const bubbleIntervalRef = useRef<number | null>(null);
  const foragingUntilRef = useRef(0);
  const burstToggleRef = useRef(false);
  const lastCooAtRef = useRef(0);
  const heartSeqRef = useRef(1);
  const bubbleSeqRef = useRef(1);

  // TASK 2: Avian Cognition Info Card swipe gesture tracker (touch-action: pan-y vertical-scroll safe)
  const factSwipeRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    axis: 'x' | 'y' | null;
  }>({ active: false, pointerId: null, startX: 0, startY: 0, dx: 0, dy: 0, axis: null });

  // Feature Card #3 (黃昏交喙) Kiss Animation + EDIT 2 Floating Mini Hearts on every ambient & tap kiss
  const [lampKissing, setLampKissing] = useState(false);
  const [lampKissHearts, setLampKissHearts] = useState<
    Array<{
      id: number;
      xPct: number;
      yPct: number;
      size: number;
      delayMs: number;
      durationMs: number;
      driftX: number;
      driftY: number;
      rotDeg: number;
      color: string;
    }>
  >([]);
  const kissTimerRef = useRef<number | null>(null);
  const kissHeartTimersRef = useRef<number[]>([]);
  const kissHeartSeqRef = useRef(1);

  const setLifeStageSync = useCallback((next: LifeStage) => {
    lifeStageRef.current = next;
    setLifeStage(next);
  }, []);

  const setSpriteSync = useCallback((next: PetSpriteKey) => {
    activeSpriteRef.current = next;
    setActiveSprite(next);
  }, []);

  const stopWalkStride = useCallback(() => {
    if (walkStrideIntervalRef.current !== null) {
      window.clearInterval(walkStrideIntervalRef.current);
      walkStrideIntervalRef.current = null;
    }
    setIsWalking(false);
  }, []);

  const stopSleepBubbles = useCallback((popExisting = false) => {
    if (bubbleIntervalRef.current !== null) {
      window.clearInterval(bubbleIntervalRef.current);
      bubbleIntervalRef.current = null;
    }
    if (popExisting && sleepBubblesRef.current.length > 0) {
      const popping = sleepBubblesRef.current.map((b) => ({ ...b, popping: true }));
      sleepBubblesRef.current = popping;
      setSleepBubbles(popping);
      window.setTimeout(() => {
        sleepBubblesRef.current = [];
        setSleepBubbles([]);
      }, 180);
    } else {
      sleepBubblesRef.current = [];
      setSleepBubbles([]);
    }
  }, []);

  const clearPeckTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    stopWalkStride();
  }, [stopWalkStride]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Pre-decode all 9 living pigeon sprites eagerly so frame swaps are 100% zero-flicker
  useEffect(() => {
    if (typeof window === 'undefined') return;
    PET_SPRITE_LIST.forEach(({ src }) => {
      const img = new Image();
      img.decoding = 'sync';
      img.src = src;
      if (typeof img.decode === 'function') {
        void img.decode().catch(() => {});
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      clearPeckTimers();
      stopSleepBubbles(false);
      if (kissTimerRef.current) window.clearTimeout(kissTimerRef.current);
      kissHeartTimersRef.current.forEach((id) => window.clearTimeout(id));
      kissHeartTimersRef.current = [];
    };
  }, [clearPeckTimers, stopSleepBubbles]);

  const triggerLampKiss = useCallback((withSound = false) => {
    setLampKissing(true);
    if (withSound) {
      pigeonAudio.playRockPigeonCoo(0);
    }

    // EDIT 2: Spawn 3 delicate coral-pink/rose mini hearts floating upward-right above their kissing heads (never blocking beaks!)
    const baseId = kissHeartSeqRef.current;
    kissHeartSeqRef.current += 3;
    const burst = [
      {
        id: baseId,
        xPct: 71.2,
        yPct: 17.0,
        size: 13,
        delayMs: 90,
        durationMs: 1750,
        driftX: 6,
        driftY: -30,
        rotDeg: -10,
        color: '#FB7185',
      },
      {
        id: baseId + 1,
        xPct: 73.8,
        yPct: 10.5,
        size: 16,
        delayMs: 220,
        durationMs: 2050,
        driftX: -5,
        driftY: -44,
        rotDeg: 14,
        color: '#F43F5E',
      },
      {
        id: baseId + 2,
        xPct: 79.4,
        yPct: 14.5,
        size: 15,
        delayMs: 350,
        durationMs: 1950,
        driftX: 11,
        driftY: -36,
        rotDeg: 18,
        color: '#FDA4AF',
      },
    ];
    const burstIds = new Set(burst.map((h) => h.id));
    setLampKissHearts((prev) => [...prev.slice(-6), ...burst]);
    const cleanId = window.setTimeout(() => {
      setLampKissHearts((prev) => prev.filter((h) => !burstIds.has(h.id)));
    }, 2650);
    kissHeartTimersRef.current.push(cleanId);

    if (kissTimerRef.current) window.clearTimeout(kissTimerRef.current);
    kissTimerRef.current = window.setTimeout(() => {
      setLampKissing(false);
    }, 1380);
  }, []);

  useEffect(() => {
    if (reducedMotion || screenshotMode || !portraitsVisible) return;
    const interval = window.setInterval(() => {
      triggerLampKiss(false);
    }, 5200);
    return () => window.clearInterval(interval);
  }, [reducedMotion, screenshotMode, portraitsVisible, triggerLampKiss]);

  // Spawn 1–2 delicate translucent frosted-glass sleep bubbles near tucked beak
  const emitSleepBubbles = useCallback(() => {
    if (lifeStageRef.current !== 'deep_sleep') return;
    const count = Math.random() > 0.45 ? 2 : 1;
    const newOnes: SleepBubble[] = [];
    for (let i = 0; i < count; i++) {
      const id = bubbleSeqRef.current++;
      newOnes.push({
        id,
        size: i === 0 ? 9 + Math.round(Math.random() * 4) : 6 + Math.round(Math.random() * 3),
        offsetX: (i === 0 ? 0 : -8) + (Math.random() - 0.5) * 8,
        driftY: -(26 + Math.round(Math.random() * 18)),
        driftX: (Math.random() - 0.5) * 14,
        durationMs: 2100 + Math.round(Math.random() * 550),
        popping: false,
      });
    }
    const addedIds = new Set(newOnes.map((b) => b.id));
    const nextList = [...sleepBubblesRef.current.slice(-4), ...newOnes];
    sleepBubblesRef.current = nextList;
    setSleepBubbles(nextList);

    window.setTimeout(() => {
      const pruned = sleepBubblesRef.current.filter((b) => !addedIds.has(b.id));
      sleepBubblesRef.current = pruned;
      setSleepBubbles(pruned);
    }, 2800);
  }, []);

  const enterDeepSleep = useCallback(() => {
    clearPeckTimers();
    setLifeStageSync('deep_sleep');
    setSpriteSync('loaf-sleep');
    emitSleepBubbles();
    if (bubbleIntervalRef.current !== null) {
      window.clearInterval(bubbleIntervalRef.current);
    }
    bubbleIntervalRef.current = window.setInterval(() => {
      emitSleepBubbles();
    }, 2450);
  }, [clearPeckTimers, emitSleepBubbles, setLifeStageSync, setSpriteSync]);

  const enterLoafCycle = useCallback(() => {
    clearPeckTimers();
    stopSleepBubbles(false);
    setLifeStageSync('loaf_sit');
    setSpriteSync('loaf-awake');

    // Cozy 10s loafing: gentle curious head turns, then pre-sleep fluff-up -> deep sleep
    scheduleTimer(() => {
      if (lifeStageRef.current === 'loaf_sit') setSpriteSync('loaf-look');
    }, 2600);
    scheduleTimer(() => {
      if (lifeStageRef.current === 'loaf_sit') setSpriteSync('loaf-awake');
    }, 4900);
    scheduleTimer(() => {
      if (lifeStageRef.current === 'loaf_sit') setSpriteSync('loaf-look');
    }, 6400);
    scheduleTimer(() => {
      if (lifeStageRef.current === 'loaf_sit') {
        setLifeStageSync('loaf_fluff');
        setSpriteSync('loaf-fluff-drowsy');
      }
    }, 7600);
    scheduleTimer(() => {
      if (lifeStageRef.current === 'loaf_fluff') {
        enterDeepSleep();
      }
    }, 10200);
  }, [clearPeckTimers, enterDeepSleep, scheduleTimer, setLifeStageSync, setSpriteSync, stopSleepBubbles]);

  const enterIdleRestCycle = useCallback((): number => {
    clearPeckTimers();
    stopSleepBubbles(false);
    setLifeStageSync('idle_stand');
    setSpriteSync('idle');

    // TASK 3: Post-eating standing idle strictly shortened by 4000ms (old 10–12s -> new 6–8s)
    const idleMs =
      POST_EAT_IDLE_MIN_MS + Math.round(Math.random() * (POST_EAT_IDLE_MAX_MS - POST_EAT_IDLE_MIN_MS));
    lastScheduledIdleMsRef.current = idleMs;
    scheduleTimer(() => {
      if (lifeStageRef.current === 'idle_stand') {
        enterLoafCycle();
      }
    }, idleMs);
    return idleMs;
  }, [clearPeckTimers, enterLoafCycle, scheduleTimer, setLifeStageSync, setSpriteSync, stopSleepBubbles]);

  // Begin natural idle -> loaf -> sleep lifecycle once stage enters viewport
  useEffect(() => {
    if (reducedMotion || screenshotMode || !peckVisible) return;
    if (lifeStageRef.current === 'idle_stand' && timersRef.current.length === 0) {
      enterIdleRestCycle();
    }
  }, [reducedMotion, screenshotMode, peckVisible, enterIdleRestCycle]);

  // Expose lightweight QA control hook for deterministic Playwright life-cycle testing
  useEffect(() => {
    window.__PET_PIGEON_QA__ = {
      enterLoaf: () => enterLoafCycle(),
      enterFluff: () => {
        clearPeckTimers();
        stopSleepBubbles(false);
        setLifeStageSync('loaf_fluff');
        setSpriteSync('loaf-fluff-drowsy');
      },
      enterSleep: () => enterDeepSleep(),
      triggerPostEatIdle: () => enterIdleRestCycle(),
      getStats: () => ({
        lifeStage: lifeStageRef.current,
        activeSprite: activeSpriteRef.current,
        uneatenGrains: grainsRef.current.filter((g) => !g.eaten).length,
        pecksEaten: pecksEatenRef.current,
        sleepBubbles: sleepBubblesRef.current.length,
        lastWakeMs: lastWakeMsRef.current,
        postEatIdleRangeMs: [POST_EAT_IDLE_MIN_MS, POST_EAT_IDLE_MAX_MS],
        lastScheduledIdleMs: lastScheduledIdleMsRef.current,
      }),
    };
    return () => {
      delete window.__PET_PIGEON_QA__;
    };
  }, [clearPeckTimers, enterDeepSleep, enterIdleRestCycle, enterLoafCycle, setLifeStageSync, setSpriteSync, stopSleepBubbles]);

  // 2D Canvas Parabolic Grain-Scattering & 120ms Crumb-Pop Physics Loop
  useEffect(() => {
    const canvas = grainCanvasRef.current;
    const host = stageRef.current;
    if (!canvas || !host) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let rafId = 0;
    let lastTs = performance.now();
    let lastReported = -1;

    const drawFrame = (ts: number) => {
      rafId = window.requestAnimationFrame(drawFrame);
      const dt = Math.min(0.08, Math.max(0.012, (ts - lastTs) / 1000));
      lastTs = ts;

      const w = host.clientWidth;
      const h = host.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const list = grainsRef.current;
      let uneatenNow = 0;

      for (let i = list.length - 1; i >= 0; i--) {
        const g = list[i];

        // 120ms tiny crumb-pop fade when eaten 1-for-1
        if (g.eaten) {
          const elapsed = ts - g.popAtMs;
          if (elapsed >= 130) {
            list.splice(i, 1);
            continue;
          }
          const t = Math.max(0, Math.min(1, elapsed / 120));
          const popScale = 1 + t * 0.45;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.translate(g.x, g.y - t * 6);
          ctx.scale(popScale, popScale);
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(-3, -1, 1.6, 0, Math.PI * 2);
          ctx.arc(3.5, -2.5, 1.4, 0, Math.PI * 2);
          ctx.arc(0.5, 2, 1.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }

        uneatenNow++;
        if (!g.settled) {
          g.vy += 1650 * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.rot += g.vrot * dt;

          if (g.x < 18) {
            g.x = 18;
            g.vx = Math.abs(g.vx) * 0.45;
          } else if (g.x > w - 18) {
            g.x = w - 18;
            g.vx = -Math.abs(g.vx) * 0.45;
          }

          if (g.y >= g.floorY) {
            g.y = g.floorY;
            if (Math.abs(g.vy) > 95) {
              g.vy = -g.vy * 0.28;
              g.vx *= 0.5;
              g.vrot *= 0.45;
            } else {
              g.vy = 0;
              g.vx = 0;
              g.vrot = 0;
              g.settled = true;
            }
          }
        }

        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);

        ctx.fillStyle = 'rgba(20, 32, 18, 0.42)';
        ctx.beginPath();
        ctx.ellipse(1.2, 2.5, g.rx * 1.18, g.ry * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle =
          g.hue === 'gold' ? '#F7C95B' : g.hue === 'amber' ? '#E59B2E' : '#F6E19C';
        ctx.beginPath();
        ctx.ellipse(0, 0, g.rx, g.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 253, 236, 0.82)';
        ctx.beginPath();
        ctx.ellipse(-g.rx * 0.24, -g.ry * 0.24, g.rx * 0.44, g.ry * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      if (uneatenNow !== lastReported) {
        lastReported = uneatenNow;
        setUneatenGrainCount(uneatenNow);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Scatter 14–22 tracked individual grain seeds around tap coordinate
  const spawnGrainsAt = useCallback((clientX: number, clientY: number) => {
    const host = stageRef.current;
    if (!host) return 50;
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const sx = Math.max(28, Math.min(w - 28, clientX - rect.left));
    const sy = Math.max(56, Math.min(h * 0.72, clientY - rect.top));

    const count = 14 + Math.floor(Math.random() * 9); // 14 to 22 individual tracked seeds
    const hues: Array<'gold' | 'amber' | 'oat'> = ['gold', 'amber', 'oat'];

    for (let i = 0; i < count; i++) {
      const spreadX = (Math.random() - 0.5) * 140;
      const floorY = h * (0.76 + Math.random() * 0.11);
      grainsRef.current.push({
        id: grainSeqRef.current++,
        x: sx + (Math.random() - 0.5) * 26,
        y: sy + (Math.random() - 0.5) * 16,
        vx: spreadX,
        vy: -(55 + Math.random() * 85),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        rx: 4.3 + Math.random() * 1.7,
        ry: 2.7 + Math.random() * 1.1,
        floorY,
        settled: false,
        eaten: false,
        popAtMs: 0,
        hue: hues[Math.floor(Math.random() * hues.length)],
      });
    }

    const active = grainsRef.current.filter((g) => !g.eaten);
    if (active.length > MAX_ACTIVE_GRAINS) {
      let toDrop = active.length - MAX_ACTIVE_GRAINS;
      grainsRef.current = grainsRef.current.filter((g) => {
        if (!g.eaten && toDrop > 0) {
          toDrop--;
          return false;
        }
        return true;
      });
    }
    setUneatenGrainCount(grainsRef.current.filter((g) => !g.eaten).length);
    return (sx / w) * 100;
  }, []);

  // Strict 1-for-1 grain consumption on every downward beak-touch
  const consumeSingleNearestGrain = useCallback((): boolean => {
    const host = stageRef.current;
    const w = Math.max(1, host?.clientWidth || 360);
    const beakOffsetPct = facingRef.current === 'right' ? 6 : -6;
    const beakX = ((birdXRef.current + beakOffsetPct) / 100) * w;

    let best: GrainSeed | null = null;
    let bestDist = Infinity;
    for (const g of grainsRef.current) {
      if (g.eaten) continue;
      const d = Math.abs(g.x - beakX);
      if (d < bestDist) {
        bestDist = d;
        best = g;
      }
    }
    if (!best) return false;

    best.eaten = true;
    best.popAtMs = performance.now();
    pecksEatenRef.current += 1;
    setPecksEatenCount(pecksEatenRef.current);
    setUneatenGrainCount(grainsRef.current.filter((g) => !g.eaten).length);
    return true;
  }, []);

  const spawnHeart = useCallback(
    (xPct: number) => {
      const id = heartSeqRef.current++;
      setHearts((prev) => [...prev.slice(-3), { id, xPct }]);
      scheduleTimer(() => {
        setHearts((prev) => prev.filter((h) => h.id !== id));
      }, 1050);
    },
    [scheduleTimer]
  );

  // Lively 12–18s Autonomous Uneven Foraging Loop (walks -> burst 2-3 or 4-5 pecks -> natural pause -> repeat)
  const runForagingLoop = useCallback(
    (forcedFirstXPct?: number) => {
      if (lifeStageRef.current !== 'foraging') return;

      const now = Date.now();
      const uneaten = grainsRef.current.filter((g) => !g.eaten);
      if (now >= foragingUntilRef.current || uneaten.length === 0) {
        // Feeding window ended — leave remaining seeds naturally on the grass & enter relaxed idle!
        enterIdleRestCycle();
        return;
      }

      const host = stageRef.current;
      const w = Math.max(1, host?.clientWidth || 360);
      const curX = birdXRef.current;

      // Pick nearest uneaten grain cluster
      let targetGrainXPct = forcedFirstXPct;
      if (targetGrainXPct === undefined) {
        const curPx = (curX / 100) * w;
        let nearest = uneaten[0];
        let bestD = Infinity;
        for (const g of uneaten) {
          const d = Math.abs(g.x - curPx);
          if (d < bestD) {
            bestD = d;
            nearest = g;
          }
        }
        targetGrainXPct = (nearest.x / w) * 100;
      }

      const nextFacing: 'left' | 'right' = targetGrainXPct >= curX ? 'right' : 'left';
      facingRef.current = nextFacing;
      setFacing(nextFacing);

      const beakOffset = nextFacing === 'right' ? -6 : 6;
      const targetX = Math.max(18, Math.min(82, targetGrainXPct + beakOffset));
      const dist = Math.abs(targetX - curX);
      const travelMs = reducedMotion ? 0 : dist > 2.5 ? Math.max(240, Math.min(580, Math.round(dist * 11))) : 0;

      if (travelMs > 0) {
        setWalkDurationMs(travelMs);
        setIsWalking(true);
        birdXRef.current = targetX;
        setBirdXPct(targetX);
        let stepToggle = true;
        setSpriteSync('walk-step');
        if (walkStrideIntervalRef.current !== null) window.clearInterval(walkStrideIntervalRef.current);
        walkStrideIntervalRef.current = window.setInterval(() => {
          stepToggle = !stepToggle;
          setSpriteSync(stepToggle ? 'walk-step' : 'idle');
        }, 125);
      }

      // Arrive beside grain -> execute organic uneven peck burst (alternating 2-3 vs 4-5 pecks!)
      scheduleTimer(() => {
        stopWalkStride();
        if (lifeStageRef.current !== 'foraging') return;

        burstToggleRef.current = !burstToggleRef.current;
        const avail = grainsRef.current.filter((g) => !g.eaten).length;
        const desiredBurst = burstToggleRef.current
          ? 2 + Math.floor(Math.random() * 2) // 2–3 quick pecks
          : 4 + Math.floor(Math.random() * 2); // 4–5 quick pecks
        const burstCount = Math.min(desiredBurst, Math.max(1, avail));

        // Occasional natural soft coo (never spamming, spaced >= 3.2s)
        const tsNow = Date.now();
        if (tsNow - lastCooAtRef.current >= 3200) {
          lastCooAtRef.current = tsNow;
          const pan = (targetX / 100 - 0.5) * 1.2;
          pigeonAudio.playRockPigeonCoo(pan);
        }

        let offsetMs = 0;
        for (let p = 0; p < burstCount; p++) {
          const peckPeriod = 185 + Math.round(Math.random() * 55); // 185–240ms uneven cadence
          const dipAt = offsetMs;
          const eatAt = offsetMs + 75;
          const liftAt = offsetMs + 165;

          scheduleTimer(() => {
            if (lifeStageRef.current === 'foraging') setSpriteSync('peck-dip');
          }, dipAt);

          scheduleTimer(() => {
            if (lifeStageRef.current !== 'foraging') return;
            setSpriteSync('peck-eat');
            const ate = consumeSingleNearestGrain();
            if (ate && p === 0 && Math.random() > 0.35) {
              spawnHeart(birdXRef.current);
            }
          }, eatAt);

          scheduleTimer(() => {
            if (lifeStageRef.current === 'foraging') setSpriteSync('peck-dip');
          }, liftAt);

          offsetMs += peckPeriod;
        }

        // Lift head & natural alert look-around pause (0.9–1.45s) before walking to next seeds
        scheduleTimer(() => {
          if (lifeStageRef.current === 'foraging') setSpriteSync('idle');
        }, offsetMs + 40);

        const pauseMs = 900 + Math.round(Math.random() * 550);
        scheduleTimer(() => {
          runForagingLoop();
        }, offsetMs + pauseMs);
      }, travelMs);
    },
    [
      consumeSingleNearestGrain,
      enterIdleRestCycle,
      reducedMotion,
      scheduleTimer,
      setSpriteSync,
      spawnHeart,
      stopWalkStride,
    ]
  );

  const handleStageTap = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const tapTs = performance.now();
      trackMilestone('park_pigeon_fed');
      setInteractionCount((c) => c + 1);
      setFactIndex((idx) => (idx + 1) % PECK_MICRO_FACTS.length);

      const grainXPct = spawnGrainsAt(e.clientX, e.clientY);
      const prevStage = lifeStageRef.current;
      const wasResting =
        prevStage === 'loaf_sit' || prevStage === 'loaf_fluff' || prevStage === 'deep_sleep';

      clearPeckTimers();
      foragingUntilRef.current = Date.now() + (12000 + Math.round(Math.random() * 6000)); // 12–18s uneven foraging

      if (wasResting) {
        // STAGE 4: Instant <= 1.0s Wake-Up & Rush Back to Eat!
        stopSleepBubbles(true); // 180ms bubble pop
        setLifeStageSync('waking');
        setSpriteSync('loaf-wake-pop'); // Eye snaps wide open + head perks up (220ms)

        scheduleTimer(() => {
          setSpriteSync('idle'); // Stand right back up (220ms spring rise)
        }, 220);

        scheduleTimer(() => {
          const wakeElapsed = Math.round(performance.now() - tapTs);
          lastWakeMsRef.current = wakeElapsed;
          setLastWakeMs(wakeElapsed);
          setLifeStageSync('foraging');
          runForagingLoop(grainXPct);
        }, 440);
      } else {
        stopSleepBubbles(false);
        setLifeStageSync('foraging');
        runForagingLoop(grainXPct);
      }
    },
    [
      clearPeckTimers,
      runForagingLoop,
      scheduleTimer,
      setLifeStageSync,
      setSpriteSync,
      spawnGrainsAt,
      stopSleepBubbles,
    ]
  );

  const activeFact = PECK_MICRO_FACTS[factIndex];

  // Section A (3 Pigeons & Doves)
  const activeSpeciesIndex = Math.max(
    0,
    PIGEON_DOVE_SPECIES.findIndex((s) => s.id === activeSpeciesId)
  );
  const activeSpecies = PIGEON_DOVE_SPECIES[activeSpeciesIndex] || PIGEON_DOVE_SPECIES[0];

  const selectSpecies = useCallback(
    (nextId: SpeciesId, dir: 'next' | 'prev' = 'next', playCall = true) => {
      const target = PIGEON_DOVE_SPECIES.find((s) => s.id === nextId);
      if (!target) return;
      setSpeciesSlideDir(dir);
      setActiveSpeciesId(target.id);
      setSpeciesAnimKey((k) => k + 1);
      setSpeciesLoupeOpen(false);
      setSpeciesDetailOpen(false);

      if (playCall) {
        if (target.id === 'dove') {
          pigeonAudio.playSpottedDoveCall(0);
        } else if (target.id === 'rock' || target.id === 'white') {
          pigeonAudio.playRockPigeonCoo(0);
        }
      }

      window.requestAnimationFrame(() => {
        const strip = speciesStripRef.current;
        const btn = strip?.querySelector<HTMLElement>(`#species-tab-${target.id}`);
        if (strip && btn) {
          const btnLeft = btn.offsetLeft;
          const btnRight = btnLeft + btn.offsetWidth;
          if (btnLeft < strip.scrollLeft + 16 || btnRight > strip.scrollLeft + strip.clientWidth - 16) {
            strip.scrollTo({
              left: Math.max(0, btnLeft - strip.clientWidth * 0.25),
              behavior: reducedMotion ? 'auto' : 'smooth',
            });
          }
        }
      });
    },
    [reducedMotion]
  );

  const stepSpecies = useCallback(
    (delta: 1 | -1) => {
      const nextIdx = (activeSpeciesIndex + delta + PIGEON_DOVE_SPECIES.length) % PIGEON_DOVE_SPECIES.length;
      selectSpecies(PIGEON_DOVE_SPECIES[nextIdx].id, delta > 0 ? 'next' : 'prev', true);
    },
    [activeSpeciesIndex, selectSpecies]
  );

  // Section B (20 Common Hong Kong Urban & Park Birds — defaulting to 樹麻雀 01/20)
  const activeCommonIndex = Math.max(
    0,
    COMMON_HK_BIRD_SPECIES.findIndex((s) => s.id === activeCommonId)
  );
  const activeCommonBird = COMMON_HK_BIRD_SPECIES[activeCommonIndex] || COMMON_HK_BIRD_SPECIES[0];

  const selectCommonBird = useCallback(
    (nextId: SpeciesId, dir: 'next' | 'prev' = 'next') => {
      const target = COMMON_HK_BIRD_SPECIES.find((s) => s.id === nextId);
      if (!target) return;
      setCommonSlideDir(dir);
      setActiveCommonId(target.id);
      setCommonAnimKey((k) => k + 1);
      setCommonDetailOpen(false);

      window.requestAnimationFrame(() => {
        const strip = commonStripRef.current;
        const btn = strip?.querySelector<HTMLElement>(`#common-bird-tab-${target.id}`);
        if (strip && btn) {
          const btnLeft = btn.offsetLeft;
          const btnRight = btnLeft + btn.offsetWidth;
          if (btnLeft < strip.scrollLeft + 16 || btnRight > strip.scrollLeft + strip.clientWidth - 16) {
            strip.scrollTo({
              left: Math.max(0, btnLeft - strip.clientWidth * 0.25),
              behavior: reducedMotion ? 'auto' : 'smooth',
            });
          }
        }
      });
    },
    [reducedMotion]
  );

  const stepCommonBird = useCallback(
    (delta: 1 | -1) => {
      const nextIdx =
        (activeCommonIndex + delta + COMMON_HK_BIRD_SPECIES.length) % COMMON_HK_BIRD_SPECIES.length;
      selectCommonBird(COMMON_HK_BIRD_SPECIES[nextIdx].id, delta > 0 ? 'next' : 'prev');
    },
    [activeCommonIndex, selectCommonBird]
  );

  const fgX = reducedMotion ? 0 : parallax.fgX;
  const fgY = reducedMotion ? 0 : parallax.fgY;
  const bgX = reducedMotion ? 0 : parallax.bgX;
  const bgY = reducedMotion ? 0 : parallax.bgY;
  const lampSheenX = 50 + parallax.x * 42;
  const lampSheenY = 42 + parallax.y * 38;
  // Only 珠頸斑鳩 ('dove') has a loupe in the Field Guide
  const speciesHasLoupe = activeSpecies.id === 'dove' && !reducedMotion;
  const hideSpeciesExif = speciesHasLoupe && speciesLoupeOpen;

  // Source images face LEFT natively -> flip horizontally (scaleX(-1)) when heading RIGHT!
  const spriteFlipX = facing === 'right' ? -1 : 1;
  const isLoafingOrSleeping =
    lifeStage === 'loaf_sit' ||
    lifeStage === 'loaf_fluff' ||
    lifeStage === 'deep_sleep' ||
    lifeStage === 'waking';

  return (
    <section id="act-2" className="act-section act-2" aria-label="溫柔科學與香港三種常見鴿鳩取景器">
      <div className="container">
        <header className="section-intro">
          <p className="exif-caption">鳥類科學與都市觀察 · AVIAN COGNITION</p>
          <h2 className="section-title">細膩深情又聰明絕頂的羽毛鄰居</h2>
          <p className="section-lead">
            在忙碌的都市步伐以外，原鴿會認人臉、終身忠誠伴侶、父母輪流分泌鴿乳育雛。點一點美國紐約華盛頓廣場公園草地，看小原鴿踱步走過來低頭啄食、聽牠真實的咕咕聲。
          </p>
        </header>

        {/* DIRECTIVE 4 + TASK 1: Living Life-Cycle "摸摸鴿~" Washington Square Park, NY */}
        <div ref={peckSecRef} className="peck-interactive-grid">
          <div className="peck-stage-column">
            <div className="peck-stage-frame">
              <div
                ref={stageRef}
                id="interactive-peck-stage"
                className={`peck-viewfinder peck-viewfinder--lawn feather-glass prism-card ${lifeStage === 'foraging' ? 'peck-viewfinder--active' : ''}`}
                onClick={handleStageTap}
                onContextMenu={(e) => e.preventDefault()}
                role="button"
                tabIndex={0}
                aria-label="摸摸鴿：點擊美國紐約華盛頓廣場公園草地撒下穀糧，看原鴿走過來低頭啄食並聆聽真實鴿聲"
                data-settled-grains={uneatenGrainCount}
                data-uneaten-grains={uneatenGrainCount}
                data-pecks-eaten={pecksEatenCount}
                data-life-stage={lifeStage}
                data-active-sprite={activeSprite}
                data-wake-ms={lastWakeMs}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    handleStageTap({
                      clientX: rect.left + rect.width * (birdXRef.current > 50 ? 0.3 : 0.7),
                      clientY: rect.top + rect.height * 0.45,
                      currentTarget: e.currentTarget,
                    } as React.MouseEvent<HTMLDivElement>);
                  }
                }}
              >
                <img
                  src="/layers/act2-park-lawn-bg.webp"
                  alt="陽光溫柔灑落的美國紐約華盛頓廣場公園綠草地與野花背景"
                  className="peck-lawn-bg"
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  style={{
                    transform: reducedMotion
                      ? 'none'
                      : `translate3d(${(bgX * 0.75).toFixed(1)}px, ${(bgY * 0.6).toFixed(1)}px, 0) scale(1.14)`,
                  }}
                />
                <div className="peck-lawn-vignette" aria-hidden="true" />

                <div className="vf-hud-top">
                  <span className="exif-caption exif-caption--light">
                    INTERACTIVE · WASHINGTON SQUARE PARK, NY
                  </span>
                  <span id="pill-pet-pigeon" className="vf-pill vf-pill--pet">
                    摸摸鴿~
                  </span>
                </div>

                {/* Part B #3: Subtle GPU-only warm sunlight shimmer over Washington Square Park lawn */}
                {!reducedMotion && (
                  <div
                    className="sunbeam-breathe-overlay sunbeam-breathe-overlay--lawn"
                    aria-hidden="true"
                    style={{
                      opacity: Math.min(0.42, 0.24 + Math.abs(parallax.x) * 0.12),
                      transform: `translate3d(${(parallax.x * 12).toFixed(1)}px, ${(parallax.y * 8).toFixed(1)}px, 0)`,
                    }}
                  />
                )}

                {/* Floating warm hearts on happy peck */}
                {hearts.map((h) => (
                  <span
                    key={h.id}
                    className="pet-heart-float"
                    style={{ left: `${h.xPct.toFixed(1)}%` }}
                    aria-hidden="true"
                  >
                    ♥
                  </span>
                ))}

                {/* Full-body 9-sprite Living Rock Pigeon (walk, uneven peck, cozy loaf, fluff, deep sleep + bubbles, instant wake) */}
                <div
                  id="pet-pigeon-rig"
                  className={`peck-bird-rig peck-bird-rig--patrol ${isWalking ? 'peck-bird-rig--walking' : ''} ${lifeStage === 'deep_sleep' ? 'peck-bird-rig--sleeping' : ''} ${isLoafingOrSleeping ? 'peck-bird-rig--loaf' : ''}`}
                  data-facing={facing}
                  data-bird-x={birdXPct.toFixed(1)}
                  data-life-stage={lifeStage}
                  data-active-sprite={activeSprite}
                  style={{
                    visibility: peckVisible ? 'visible' : 'hidden',
                    left: `${birdXPct.toFixed(1)}%`,
                    transition: reducedMotion
                      ? 'none'
                      : `left ${walkDurationMs}ms cubic-bezier(0.25, 0.85, 0.35, 1)`,
                    transform: `translate3d(calc(-50% + ${(fgX * 0.55).toFixed(1)}px), ${(fgY * 0.35).toFixed(1)}px, 0)`,
                  }}
                >
                  <span className="peck-ground-shadow" aria-hidden="true" />
                  <div
                    className={`peck-sprite-flip ${lifeStage === 'deep_sleep' ? 'peck-sprite-flip--breathing' : ''}`}
                    style={
                      {
                        '--flip-x': spriteFlipX,
                      } as React.CSSProperties
                    }
                  >
                    {PET_SPRITE_LIST.map((sp) => (
                      <img
                        key={sp.key}
                        src={sp.src}
                        alt={sp.key === 'idle' ? sp.alt : ''}
                        aria-hidden={sp.key !== 'idle'}
                        draggable={false}
                        loading="eager"
                        decoding="sync"
                        className={`peck-frame ${activeSprite === sp.key ? 'peck-frame--shown' : 'peck-frame--hidden'}`}
                      />
                    ))}

                    {/* Floating Translucent Frosted-Glass Sleep Bubbles near tucked beak (flips naturally with bird facing!) */}
                    <div className="sleep-bubbles-anchor" aria-hidden="true">
                      {sleepBubbles.map((b) => (
                        <span
                          key={b.id}
                          className={`sleep-bubble ${b.popping ? 'sleep-bubble--pop' : ''}`}
                          style={
                            {
                              width: `${b.size}px`,
                              height: `${b.size}px`,
                              left: `${b.offsetX}px`,
                              animationDuration: `${b.durationMs}ms`,
                              '--sb-dx': `${b.driftX}px`,
                              '--sb-dy': `${b.driftY}px`,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Real 2D parabolic grain-scattering canvas */}
                <canvas
                  ref={grainCanvasRef}
                  className="grain-physics-canvas"
                  aria-hidden="true"
                />

                <div className="vf-hud-bottom">
                  <span className="exif-caption exif-caption--light">
                    美國紐約・華盛頓廣場公園｜輕點草地左右任意位置，看小原鴿走來啄食
                  </span>
                </div>
              </div>

              {/* EDIT 1: Unclipped Translucent Frosted Glass 'Touch it!' + Curved Glass Arrow perched on top-right corner */}
              <div
                id="touch-it-glass-callout"
                className={`touch-it-callout ${interactionCount >= 2 ? 'touch-it-callout--soft' : ''} ${reducedMotion ? 'touch-it-callout--static' : ''}`}
                data-interactions={interactionCount}
                aria-hidden="true"
              >
                <span className="touch-it-callout__pill">Touch it!</span>
                <img
                  src="/layers/touch-it-glass-arrow.webp"
                  alt=""
                  draggable={false}
                  className="touch-it-callout__arrow"
                  loading="eager"
                  decoding="async"
                />
              </div>
            </div>

            {/* DIRECTIVE 4: Exact authorized Hong Kong vs. New York coexistence footnote directly below 摸摸鴿~ */}
            <aside
              id="ny-park-legal-notice"
              className="ny-legal-footnote feather-glass"
              aria-label="香港與美國紐約餵鴿法規與共存提示"
            >
              <span className="ny-legal-footnote__dot" aria-hidden="true" />
              <p>
                <strong>注意：</strong>在香港餵鴿會被定額罰款 $5,000，最高更可被罰款 $100,000 及監禁 1 年！不過在美國紐約（如華盛頓廣場公園 Washington Square Park），餵鴿則是人與動物之間和平共處的日常。
              </p>
            </aside>
          </div>

          <aside
            id="avian-cognition-card"
            className={`peck-fact-panel feather-glass prism-card ${factDragging ? 'peck-fact-panel--dragging' : ''}`}
            aria-live="polite"
            aria-roledescription="carousel"
            aria-label="原鴿與雀鳥科學冷知識輪播卡片"
            data-slide-index={factIndex}
            data-slide-dir={factDir}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                setFactDir('next');
                setFactIndex((prev) => (prev + 1) % PECK_MICRO_FACTS.length);
                setFactAnimKey((k) => k + 1);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setFactDir('prev');
                setFactIndex((prev) => (prev - 1 + PECK_MICRO_FACTS.length) % PECK_MICRO_FACTS.length);
                setFactAnimKey((k) => k + 1);
              }
            }}
            onPointerDown={(e) => {
              const target = e.target as HTMLElement | null;
              if (target && target.closest('a, button')) return;
              factSwipeRef.current = {
                active: true,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                dx: 0,
                dy: 0,
                axis: null,
              };
            }}
            onPointerMove={(e) => {
              const s = factSwipeRef.current;
              if (!s.active || s.pointerId !== e.pointerId) return;
              const dx = e.clientX - s.startX;
              const dy = e.clientY - s.startY;
              s.dx = dx;
              s.dy = dy;

              if (s.axis === null && Math.hypot(dx, dy) >= 8) {
                if (Math.abs(dx) > Math.abs(dy) * 1.2) {
                  s.axis = 'x';
                  setFactDragging(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Synthetic pointer events may not support pointer capture
                  }
                } else {
                  s.axis = 'y';
                }
              }

              if (s.axis === 'x') {
                const damped = Math.max(-52, Math.min(52, dx * 0.42));
                setFactDragX(damped);
              }
            }}
            onPointerUp={(e) => {
              const s = factSwipeRef.current;
              if (!s.active || s.pointerId !== e.pointerId) return;
              const dx = e.clientX - s.startX;
              const dy = e.clientY - s.startY;
              const isHorizontalSwipe = Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.2;

              if (s.axis === 'x') {
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore if not captured
                }
              }

              factSwipeRef.current = {
                active: false,
                pointerId: null,
                startX: 0,
                startY: 0,
                dx: 0,
                dy: 0,
                axis: null,
              };
              setFactDragging(false);
              setFactDragX(0);

              if (isHorizontalSwipe) {
                if (dx < 0) {
                  setFactDir('next');
                  setFactIndex((prev) => (prev + 1) % PECK_MICRO_FACTS.length);
                  setFactAnimKey((k) => k + 1);
                } else {
                  setFactDir('prev');
                  setFactIndex((prev) => (prev - 1 + PECK_MICRO_FACTS.length) % PECK_MICRO_FACTS.length);
                  setFactAnimKey((k) => k + 1);
                }
              }
            }}
            onPointerCancel={() => {
              factSwipeRef.current = {
                active: false,
                pointerId: null,
                startX: 0,
                startY: 0,
                dx: 0,
                dy: 0,
                axis: null,
              };
              setFactDragging(false);
              setFactDragX(0);
            }}
          >
            {/* TASK 2: Translucent Frosted-Glass Left Arrow (‹) */}
            <button
              id="fact-arrow-prev"
              type="button"
              className="fact-carousel-arrow fact-carousel-arrow--prev"
              aria-label="上一則鴿鳩科學小知識"
              onClick={() => {
                setFactDir('prev');
                setFactIndex((prev) => (prev - 1 + PECK_MICRO_FACTS.length) % PECK_MICRO_FACTS.length);
                setFactAnimKey((k) => k + 1);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            {/* TASK 2: Translucent Frosted-Glass Right Arrow (›) */}
            <button
              id="fact-arrow-next"
              type="button"
              className="fact-carousel-arrow fact-carousel-arrow--next"
              aria-label="下一則鴿鳩科學小知識"
              onClick={() => {
                setFactDir('next');
                setFactIndex((prev) => (prev + 1) % PECK_MICRO_FACTS.length);
                setFactAnimKey((k) => k + 1);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>

            <div
              key={factAnimKey}
              className={`fact-panel__slide ${factAnimKey > 0 && !reducedMotion ? (factDir === 'next' ? 'fact-panel__slide--from-right' : 'fact-panel__slide--from-left') : ''}`}
              style={{
                transform: factDragX !== 0 ? `translate3d(${factDragX.toFixed(1)}px, 0, 0)` : undefined,
                transition: factDragging ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <span className="teal-tag">{activeFact.tag}</span>
              <h3 className="fact-panel__title">{activeFact.headline}</h3>
              <p className="fact-panel__body">{activeFact.body}</p>
              <div className="fact-panel__footer">
                <a
                  id="fact-citation-link"
                  href={activeFact.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="citation-link"
                >
                  實證出處：{activeFact.citationLabel} ↗
                </a>
                <div className="fact-dots" role="tablist" aria-label="選擇鴿鳩科學小知識">
                  {PECK_MICRO_FACTS.map((f, idx) => (
                    <button
                      key={f.id}
                      id={`fact-dot-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={idx === factIndex}
                      aria-label={`小知識 ${idx + 1}：${f.headline}`}
                      className={`fact-dot ${idx === factIndex ? 'fact-dot--active' : ''}`}
                      onClick={() => {
                        if (idx === factIndex) return;
                        setFactDir(idx > factIndex ? 'next' : 'prev');
                        setFactIndex(idx);
                        setFactAnimKey((k) => k + 1);
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Empathy Portrait Gallery — ONLY 潔淨羽粉 ('portrait-loaf') mounts the 2.0x Fisheye Loupe! */}
        <div
          ref={portraitsRef}
          className={`empathy-gallery rack-focus-reveal ${portraitsVisible ? 'rack-focus-reveal--sharp' : 'rack-focus-reveal--pending'}`}
        >
          {ACT2_EMPATHY_PORTRAITS.map((item) => {
            const allowLoupe = item.id === 'portrait-loaf' && !reducedMotion;
            return (
              <figure key={item.id} className="portrait-story">
                {item.kind === 'depth-relief' && item.depthSrc ? (
                  <DepthReliefPortrait
                    imageSrc={item.photoSrc}
                    depthSrc={item.depthSrc}
                    alt={item.title}
                    parallax={parallax}
                    reducedMotion={reducedMotion}
                    active={portraitsVisible}
                    aspectRatio="4 / 5"
                    className="portrait-story__frame portrait-story__frame--depth"
                    loupeEnabled={allowLoupe}
                    loupeExif={allowLoupe ? item.loupeExif : undefined}
                    loupeBiologyNote={allowLoupe ? item.loupeNote : undefined}
                  />
                ) : (
                  /* Feature Card #3 (黃昏交喙): Unobstructed photo + tender beak-to-beak nuzzle + 3-Layer Physical 3D Tilt (ZERO loupe!) */
                  <div className="tilt3d-shell">
                    <div
                      id="lamp-kiss-stage"
                      className={`portrait-story__frame lamp-kiss-stage ${lampKissing ? 'lamp-kiss-stage--kissing' : ''}`}
                      data-kiss-state={lampKissing ? 'kissing' : 'idle'}
                      data-tilt-x={parallax.x.toFixed(3)}
                      data-tilt-y={parallax.y.toFixed(3)}
                      data-rot-y={reducedMotion ? '0' : parallax.rotY.toFixed(2)}
                      data-rot-x={reducedMotion ? '0' : parallax.rotX.toFixed(2)}
                      style={{
                        visibility: portraitsVisible ? 'visible' : 'hidden',
                        transform: reducedMotion
                          ? 'none'
                          : `perspective(1000px) rotateY(${parallax.rotY.toFixed(2)}deg) rotateX(${parallax.rotX.toFixed(2)}deg)`,
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label="輕點讓街燈上的一對原鴿伴侶輕輕交喙"
                      onClick={() => triggerLampKiss(true)}
                      onContextMenu={(e) => e.preventDefault()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerLampKiss(true);
                        }
                      }}
                    >
                      {/* ITEM 2: Single locked rigid-body container — lamp + both pigeons move 100% together so feet NEVER detach! */}
                      <div
                        id="lamp-kiss-rigid-unit"
                        className="lamp-kiss__rigid-unit"
                        style={{
                          transform: reducedMotion
                            ? 'scale(1.04)'
                            : `translate3d(${(parallax.midX * 0.45).toFixed(1)}px, ${(parallax.midY * 0.35).toFixed(1)}px, 0) scale(1.08)`,
                        }}
                      >
                        <img
                          src={item.emptyBgSrc || item.photoSrc}
                          alt="暖金黃昏下的街燈與樹影背景"
                          draggable={false}
                          className="lamp-kiss__layer lamp-kiss__bg"
                          loading="lazy"
                          decoding="async"
                        />
                        {item.leftBirdSrc && (
                          <img
                            src={item.leftBirdSrc}
                            alt="街燈左側微微前傾交喙的原鴿伴侶"
                            draggable={false}
                            className="lamp-kiss__layer lamp-kiss__bird lamp-kiss__bird--left"
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                        {item.rightBirdSrc && (
                          <img
                            src={item.rightBirdSrc}
                            alt="街燈右側溫柔回頭交喙的原鴿伴侶"
                            draggable={false}
                            className="lamp-kiss__layer lamp-kiss__bird lamp-kiss__bird--right"
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                        {/* FIX 3: 2 tiny warm golden sparkle glints right at the beak contact midpoint (62.4%, 15.1%) */}
                        <span className="lamp-kiss__sparkle lamp-kiss__sparkle--a" aria-hidden="true" />
                        <span className="lamp-kiss__sparkle lamp-kiss__sparkle--b" aria-hidden="true" />
                      </div>
                      {!reducedMotion && (
                        <div
                          className="tilt3d-sheen"
                          aria-hidden="true"
                          style={
                            {
                              '--sheen-x': `${lampSheenX.toFixed(1)}%`,
                              '--sheen-y': `${lampSheenY.toFixed(1)}%`,
                            } as React.CSSProperties
                          }
                        />
                      )}
                      {/* EDIT 2: 3 delicate floating coral-pink mini hearts rising & fading into sunset sky on every kiss */}
                      <div className="lamp-kiss-hearts-layer" aria-hidden="true">
                        {lampKissHearts.map((h) => (
                          <span
                            key={h.id}
                            className="lamp-kiss-heart"
                            style={
                              {
                                left: `${h.xPct}%`,
                                top: `${h.yPct}%`,
                                width: `${h.size}px`,
                                height: `${h.size}px`,
                                color: h.color,
                                animationDelay: `${h.delayMs}ms`,
                                animationDuration: `${h.durationMs}ms`,
                                '--kh-dx': `${h.driftX}px`,
                                '--kh-dy': `${h.driftY}px`,
                                '--kh-rot': `${h.rotDeg}deg`,
                              } as React.CSSProperties
                            }
                          >
                            <svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%">
                              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                            </svg>
                          </span>
                        ))}
                      </div>
                      <span className="lamp-kiss-pill" aria-hidden="true">
                        {lampKissing ? '伴侶輕輕交喙中…' : '輕點街燈・雙鴿輕輕交喙'}
                      </span>
                    </div>
                  </div>
                )}

                <figcaption className="portrait-story__caption">
                  <span className="exif-caption">{item.tag}</span>
                  <h4>{item.title}</h4>
                  <p>{item.caption}</p>
                </figcaption>
              </figure>
            );
          })}
        </div>

        {/* SECTION A: Dedicated 3-Species Pigeon & Dove Field Guide (原鴿 default + 珠頸斑鳩 2.0x Fisheye Loupe intact) */}
        <div
          id="hk-field-guide"
          ref={speciesRef}
          className={`species-viewfinder feather-glass prism-card rack-focus-reveal ${speciesVisible ? 'rack-focus-reveal--sharp' : 'rack-focus-reveal--pending'}`}
          data-active-species={activeSpecies.id}
          data-species-index={activeSpeciesIndex}
        >
          <div className="species-viewfinder__header">
            <div className="species-viewfinder__title-wrap">
              <p className="exif-caption">HONG KONG FIELD GUIDE · 香港街頭三種鳩鴿辨認</p>
              <h3 className="species-viewfinder__title">原鴿、白鴿、珠頸斑鳩，一分鐘認識牠們的羽色與日常</h3>
            </div>

            <div className="species-controls-bar">
              <span id="species-counter" className="species-counter" aria-live="polite">
                {String(activeSpeciesIndex + 1).padStart(2, '0')} / {String(PIGEON_DOVE_SPECIES.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* 3-species frosted-glass selector strip with circular thumbnails */}
          <div className="species-strip-shell">
            <div
              ref={speciesStripRef}
              id="species-pill-strip"
              className="species-pill-strip"
              role="tablist"
              aria-label="選擇香港街頭三種鳩鴿"
            >
              {PIGEON_DOVE_SPECIES.map((sp) => {
                const isSelected = sp.id === activeSpeciesId;
                return (
                  <button
                    key={sp.id}
                    id={`species-tab-${sp.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`species-pill ${isSelected ? 'species-pill--active' : ''}`}
                    onClick={() => {
                      const nextIdx = PIGEON_DOVE_SPECIES.findIndex((p) => p.id === sp.id);
                      selectSpecies(sp.id, nextIdx >= activeSpeciesIndex ? 'next' : 'prev', true);
                    }}
                  >
                    <img
                      src={sp.thumbSrc || sp.photoSrc}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                      className="species-pill__thumb"
                    />
                    <span className="species-pill__label">{sp.shortLabel || sp.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Swipeable card deck + translucent glass ‹/› arrows (strictly ignoring gestures inside 珠頸斑鳩 2.0x loupe!) */}
          <div
            className={`species-stage-shell ${speciesDragging ? 'species-stage-shell--dragging' : ''}`}
            onPointerDown={(e) => {
              const target = e.target as HTMLElement | null;
              if (target && target.closest('button, a, .depth-relief-stage--loupe')) return;
              speciesSwipeRef.current = {
                active: true,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                axis: null,
              };
            }}
            onPointerMove={(e) => {
              const s = speciesSwipeRef.current;
              if (!s.active || s.pointerId !== e.pointerId) return;
              const dx = e.clientX - s.startX;
              const dy = e.clientY - s.startY;
              if (s.axis === null && Math.hypot(dx, dy) >= 8) {
                if (Math.abs(dx) > Math.abs(dy) * 1.2) {
                  s.axis = 'x';
                  setSpeciesDragging(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore synthetic pointer capture rejection
                  }
                } else {
                  s.axis = 'y';
                }
              }
              if (s.axis === 'x') {
                setSpeciesDragX(Math.max(-48, Math.min(48, dx * 0.38)));
              }
            }}
            onPointerUp={(e) => {
              const s = speciesSwipeRef.current;
              if (!s.active || s.pointerId !== e.pointerId) return;
              const dx = e.clientX - s.startX;
              const dy = e.clientY - s.startY;
              const isHorizontalSwipe = Math.abs(dx) >= 38 && Math.abs(dx) > Math.abs(dy) * 1.2;
              if (s.axis === 'x') {
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }
              speciesSwipeRef.current = { active: false, pointerId: null, startX: 0, startY: 0, axis: null };
              setSpeciesDragging(false);
              setSpeciesDragX(0);
              if (isHorizontalSwipe) {
                stepSpecies(dx < 0 ? 1 : -1);
              }
            }}
            onPointerCancel={() => {
              speciesSwipeRef.current = { active: false, pointerId: null, startX: 0, startY: 0, axis: null };
              setSpeciesDragging(false);
              setSpeciesDragX(0);
            }}
          >
            <button
              id="species-arrow-prev"
              type="button"
              className="species-nav-arrow species-nav-arrow--prev"
              aria-label="上一種香港街頭鳩鴿"
              onClick={() => stepSpecies(-1)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            <button
              id="species-arrow-next"
              type="button"
              className="species-nav-arrow species-nav-arrow--next"
              aria-label="下一種香港街頭鳩鴿"
              onClick={() => stepSpecies(1)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>

            <div
              key={speciesAnimKey}
              className={`species-stage ${speciesAnimKey > 0 && !reducedMotion ? (speciesSlideDir === 'next' ? 'species-stage--from-right' : 'species-stage--from-left') : ''}`}
              style={{
                transform: speciesDragX !== 0 ? `translate3d(${speciesDragX.toFixed(1)}px, 0, 0)` : undefined,
                transition: speciesDragging ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <div
                className="species-stage__visual"
                style={{ visibility: speciesVisible ? 'visible' : 'hidden' }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {activeSpecies.depthSrc ? (
                  <DepthReliefPortrait
                    key={activeSpecies.id}
                    imageSrc={activeSpecies.photoSrc}
                    depthSrc={activeSpecies.depthSrc}
                    alt={`${activeSpecies.tabLabel}香港實景攝影`}
                    parallax={parallax}
                    reducedMotion={reducedMotion}
                    active={speciesVisible}
                    aspectRatio="4 / 3"
                    loupeEnabled={speciesHasLoupe}
                    loupeExif={speciesHasLoupe ? activeSpecies.loupeExif : undefined}
                    loupeBiologyNote={speciesHasLoupe ? activeSpecies.loupeNote : undefined}
                    onLoupeActiveChange={setSpeciesLoupeOpen}
                  />
                ) : (
                  <div className="depth-relief-stage" style={{ aspectRatio: '4 / 3' }}>
                    <img
                      src={activeSpecies.photoSrc}
                      alt={`${activeSpecies.tabLabel}香港實景攝影`}
                      className="depth-relief-fallback"
                      draggable={false}
                      loading="eager"
                      decoding="async"
                    />
                  </div>
                )}
                <span
                  className={`species-stage__exif exif-caption ${hideSpeciesExif ? 'species-stage__exif--hidden' : ''}`}
                >
                  {activeSpecies.exif}
                </span>
              </div>

              <div className="species-stage__info">
                <div className="species-meta-row">
                  <span className="teal-tag">{activeSpecies.statusTag}</span>
                  <span className="latin-name">{activeSpecies.latin}</span>
                </div>
                <h4 className="species-info__headline">{activeSpecies.headline}</h4>
                <p className="species-info__call">代表聲線／狀態：{activeSpecies.callCue}</p>

                {/* Default-Collapsed 3D Glass Unfold Drawer for Detailed Traits & Ecology */}
                <button
                  id="species-detail-toggle"
                  type="button"
                  className="drawer-toggle-btn"
                  aria-expanded={speciesDetailOpen}
                  onClick={() => {
                    setSpeciesDetailOpen((v) => !v);
                    scheduleScrollTriggerRefresh(180);
                  }}
                >
                  <span>
                    {speciesDetailOpen ? '收起詳細辨認與生態檔案' : '展開詳細辨認與生態檔案'}
                  </span>
                  <span className="drawer-toggle-chevron" aria-hidden="true">
                    {speciesDetailOpen ? '▴' : '▾'}
                  </span>
                </button>

                <div className={`glass-accordion-body ${speciesDetailOpen ? 'glass-accordion-body--open' : ''}`}>
                  <div className="glass-accordion-inner">
                    {speciesDetailOpen && (
                      <div className="species-drawer-content">
                        <dl className="species-cues">
                          {activeSpecies.idCues.map((cue) => (
                            <div key={cue.label} className="species-cue">
                              <dt>{cue.label}</dt>
                              <dd>{cue.value}</dd>
                            </div>
                          ))}
                        </dl>

                        <p className="species-info__story">{activeSpecies.story}</p>
                        <p className="species-info__empathy">{activeSpecies.empathyNote}</p>

                        <a
                          href={activeSpecies.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="citation-link"
                        >
                          {activeSpecies.sourceLabel || '鳥類誌／研究出處'} ↗
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION B: Standalone 20-Bird Urban Neighbors Subsection directly below Section A & directly ABOVE SILENT GAP */}
        <div
          id="hk-common-birds-section"
          ref={commonBirdsRef}
          className={`species-viewfinder species-viewfinder--neighbors feather-glass prism-card rack-focus-reveal ${commonBirdsVisible ? 'rack-focus-reveal--sharp' : 'rack-focus-reveal--pending'}`}
          data-active-bird={activeCommonBird.id}
          data-bird-index={activeCommonIndex}
          data-total-birds={COMMON_HK_BIRD_SPECIES.length}
        >
          <div className="species-viewfinder__header">
            <div className="species-viewfinder__title-wrap">
              <p className="exif-caption">URBAN NEIGHBORS · 同一天空下的 20 位香港羽毛街坊</p>
              <h3 className="species-viewfinder__title">除了原鴿，香港公園與屋邨裡還有這 20 位常見鄰居</h3>
            </div>

            <div className="species-controls-bar">
              <span id="common-bird-counter" className="species-counter" aria-live="polite">
                {String(activeCommonIndex + 1).padStart(2, '0')} / {String(COMMON_HK_BIRD_SPECIES.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* Single-row horizontally scrollable circular-thumb frosted-glass pill strip for all 20 common HK birds */}
          <div className="species-strip-shell">
            <div
              ref={commonStripRef}
              id="common-bird-pill-strip"
              className="species-pill-strip"
              role="tablist"
              aria-label="選擇 20 位香港常見公園與屋邨雀鳥鄰居"
            >
              {COMMON_HK_BIRD_SPECIES.map((bird, idx) => {
                const isSelected = bird.id === activeCommonId;
                return (
                  <button
                    key={bird.id}
                    id={`common-bird-tab-${bird.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`species-pill ${isSelected ? 'species-pill--active' : ''}`}
                    onClick={() => {
                      selectCommonBird(bird.id, idx >= activeCommonIndex ? 'next' : 'prev');
                    }}
                  >
                    <img
                      src={bird.thumbSrc || bird.photoSrc}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                      className="species-pill__thumb"
                    />
                    <span className="species-pill__label">{bird.shortLabel || bird.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Swipeable 20-bird card deck + translucent glass ‹/› arrows */}
          <div
            className={`species-stage-shell ${commonDragging ? 'species-stage-shell--dragging' : ''}`}
            onPointerDown={(e) => {
              const target = e.target as HTMLElement | null;
              if (target && target.closest('button, a')) return;
              commonSwipeRef.current = {
                active: true,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                axis: null,
              };
            }}
            onPointerMove={(e) => {
              const s = commonSwipeRef.current;
              if (!s.active || s.pointerId !== e.pointerId) return;
              const dx = e.clientX - s.startX;
              const dy = e.clientY - s.startY;
              if (s.axis === null && Math.hypot(dx, dy) >= 8) {
                if (Math.abs(dx) > Math.abs(dy) * 1.2) {
                  s.axis = 'x';
                  setCommonDragging(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore synthetic pointer capture rejection
                  }
                } else {
                  s.axis = 'y';
                }
              }
              if (s.axis === 'x') {
                setCommonDragX(Math.max(-48, Math.min(48, dx * 0.38)));
              }
            }}
            onPointerUp={(e) => {
              const s = commonSwipeRef.current;
              if (!s.active || s.pointerId !== e.pointerId) return;
              const dx = e.clientX - s.startX;
              const dy = e.clientY - s.startY;
              const isHorizontalSwipe = Math.abs(dx) >= 38 && Math.abs(dx) > Math.abs(dy) * 1.2;
              if (s.axis === 'x') {
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }
              commonSwipeRef.current = { active: false, pointerId: null, startX: 0, startY: 0, axis: null };
              setCommonDragging(false);
              setCommonDragX(0);
              if (isHorizontalSwipe) {
                stepCommonBird(dx < 0 ? 1 : -1);
              }
            }}
            onPointerCancel={() => {
              commonSwipeRef.current = { active: false, pointerId: null, startX: 0, startY: 0, axis: null };
              setCommonDragging(false);
              setCommonDragX(0);
            }}
          >
            <button
              id="common-bird-arrow-prev"
              type="button"
              className="species-nav-arrow species-nav-arrow--prev"
              aria-label="上一位香港常見雀鳥鄰居"
              onClick={() => stepCommonBird(-1)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            <button
              id="common-bird-arrow-next"
              type="button"
              className="species-nav-arrow species-nav-arrow--next"
              aria-label="下一位香港常見雀鳥鄰居"
              onClick={() => stepCommonBird(1)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>

            <div
              key={commonAnimKey}
              className={`species-stage ${commonAnimKey > 0 && !reducedMotion ? (commonSlideDir === 'next' ? 'species-stage--from-right' : 'species-stage--from-left') : ''}`}
              style={{
                transform: commonDragX !== 0 ? `translate3d(${commonDragX.toFixed(1)}px, 0, 0)` : undefined,
                transition: commonDragging ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <div
                className="species-stage__visual"
                style={{ visibility: commonBirdsVisible ? 'visible' : 'hidden' }}
                onContextMenu={(e) => e.preventDefault()}
              >
                <div className="depth-relief-stage" style={{ aspectRatio: '4 / 3' }}>
                  <img
                    key={activeCommonBird.id}
                    src={activeCommonBird.photoSrc}
                    alt={`${activeCommonBird.tabLabel}香港實景攝影`}
                    className="depth-relief-fallback"
                    draggable={false}
                    loading={activeCommonIndex === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                  />
                </div>
                <span className="species-stage__exif exif-caption">{activeCommonBird.exif}</span>
              </div>

              <div className="species-stage__info">
                <div className="species-meta-row">
                  <span className="teal-tag">{activeCommonBird.statusTag}</span>
                  <span className="latin-name">{activeCommonBird.latin}</span>
                </div>
                <h4 className="species-info__headline">{activeCommonBird.headline}</h4>
                <p className="species-info__call">代表聲線／狀態：{activeCommonBird.callCue}</p>

                <button
                  id="common-bird-detail-toggle"
                  type="button"
                  className="drawer-toggle-btn"
                  aria-expanded={commonDetailOpen}
                  onClick={() => {
                    setCommonDetailOpen((v) => !v);
                    scheduleScrollTriggerRefresh(180);
                  }}
                >
                  <span>
                    {commonDetailOpen ? '收起詳細辨認與生態檔案' : '展開詳細辨認與生態檔案'}
                  </span>
                  <span className="drawer-toggle-chevron" aria-hidden="true">
                    {commonDetailOpen ? '▴' : '▾'}
                  </span>
                </button>

                <div className={`glass-accordion-body ${commonDetailOpen ? 'glass-accordion-body--open' : ''}`}>
                  <div className="glass-accordion-inner">
                    {commonDetailOpen && (
                      <div className="species-drawer-content">
                        <dl className="species-cues">
                          {activeCommonBird.idCues.map((cue) => (
                            <div key={cue.label} className="species-cue">
                              <dt>{cue.label}</dt>
                              <dd>{cue.value}</dd>
                            </div>
                          ))}
                        </dl>

                        <p className="species-info__story">{activeCommonBird.story}</p>
                        <p className="species-info__empathy">{activeCommonBird.empathyNote}</p>

                        <a
                          href={activeCommonBird.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="citation-link"
                        >
                          {activeCommonBird.sourceLabel || '鳥類誌／研究出處'} ↗
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION C: Compact Half-Screen Horizontal Interactive "SILENT GAP · 同城不同命" Section directly below the 20-Bird Subsection */}
        <SilentGapDeck reducedMotion={reducedMotion} />
      </div>
    </section>
  );
};
