import React, { useEffect, useRef, useState } from 'react';
import { pigeonAudio } from '../audio/pigeonAudio';

interface FloatingFeathersProps {
  reducedMotion: boolean;
  scrollVelocity?: number;
}

type EdgeLane = 'left' | 'right';

interface FeatherState {
  id: number;
  src: string;
  lane: EdgeLane;
  freeFlight: boolean;
  anchorX: number;
  ampX: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  phase: number;
  phaseSpeed: number;
  size: number;
  baseOpacity: number;
  gustCount: number;
}

const FEATHER_SRCS = [
  '/layers/feather-1.png',
  '/layers/feather-2.png',
  '/layers/feather-3.png',
];

// Strictly 2 to 3 live feathers maximum on screen at any time
const MIN_FEATHERS = 2;
const MAX_FEATHERS = 3;

function computeLaneBounds(lane: EdgeLane, vw: number, size: number) {
  // Strictly lock default passive drift inside LEFT [0%, 15%] and RIGHT [85%, 100%] outer corridors
  if (lane === 'left') {
    const minX = 2;
    const maxX = Math.max(minX, vw * 0.15 - size);
    const center = (minX + maxX) * 0.5;
    // Peak-to-peak horizontal Z-sway strictly capped at <= 4 * featherWidth (half-amp <= 1.6 * size) & inside lane
    const halfSpan = Math.max(0, (maxX - minX) * 0.48);
    const ampX = Math.min(size * 1.4, halfSpan);
    return { minX, maxX, anchorX: center, ampX };
  }
  const minX = Math.min(vw - size - 2, vw * 0.85);
  const maxX = Math.max(minX, vw - size - 2);
  const center = (minX + maxX) * 0.5;
  const halfSpan = Math.max(0, (maxX - minX) * 0.48);
  const ampX = Math.min(size * 1.4, halfSpan);
  return { minX, maxX, anchorX: center, ampX };
}

/**
 * TASK 2 — Edge-Corridor Z-Sway Interactive Floating Rock Pigeon Feathers (2–3 live max)
 * - Default passive drift stays strictly inside LEFT [0%, 15%] and RIGHT [85%, 100%] outer margins
 *   so the central reading/photo zone [18%, 82%] remains 100% unobstructed.
 * - Slow organic Z-shaped sinusoidal leaf-fall glide with peak-to-peak sway <= 4 × featherWidth.
 * - Clicking/tapping any feather releases it into free-flight across the entire viewport with a
 *   sea-breeze gust & whisper wing flutter; after drifting off-screen, it respawns cleanly in an edge lane.
 */
export const FloatingFeathers: React.FC<FloatingFeathersProps> = ({
  reducedMotion,
  scrollVelocity = 0,
}) => {
  const [feathers, setFeathers] = useState<FeatherState[]>([]);
  const feathersRef = useRef<FeatherState[]>([]);
  const scrollVelRef = useRef(0);
  const nextIdRef = useRef(1);
  const lastScrollYRef = useRef(0);
  const scrollAccumRef = useRef(0);

  useEffect(() => {
    scrollVelRef.current = scrollVelocity;
  }, [scrollVelocity]);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const makeFeather = (startY?: number, lane?: EdgeLane): FeatherState => {
      const id = nextIdRef.current++;
      const curW = window.innerWidth;
      const chosenLane: EdgeLane = lane ?? (id % 2 === 0 ? 'right' : 'left');
      const size = curW < 640 ? 28 + (id % 3) * 4 : 38 + (id % 3) * 6;
      const { anchorX, ampX, minX, maxX } = computeLaneBounds(chosenLane, curW, size);
      const phase = Math.random() * Math.PI * 2;
      const zWave = (Math.sin(phase) + 0.18 * Math.sin(phase * 3)) / 1.18;
      const x = Math.max(minX, Math.min(maxX, anchorX + zWave * ampX));

      return {
        id,
        src: FEATHER_SRCS[id % FEATHER_SRCS.length],
        lane: chosenLane,
        freeFlight: false,
        anchorX,
        ampX,
        x,
        y: startY ?? -size - Math.random() * 45,
        vx: 0,
        vy: 0.36 + (id % 3) * 0.08,
        rot: Math.cos(phase) * 16,
        vrot: 0,
        phase,
        phaseSpeed: 0.017 + (id % 3) * 0.003,
        size,
        baseOpacity: 0.58 + (id % 3) * 0.06,
        gustCount: 0,
      };
    };

    // Start cleanly with 2 serene feathers hugging opposite outer edge corridors
    const initial: FeatherState[] = [
      makeFeather(vh * 0.22, 'left'),
      makeFeather(vh * 0.58, 'right'),
    ];
    feathersRef.current = initial;
    setFeathers([...initial]);
    lastScrollYRef.current = window.scrollY;

    const onScroll = () => {
      const dy = Math.abs(window.scrollY - lastScrollYRef.current);
      lastScrollYRef.current = window.scrollY;
      scrollAccumRef.current += dy;

      if (scrollAccumRef.current > 420) {
        scrollAccumRef.current = 0;
        if (feathersRef.current.length < MAX_FEATHERS) {
          const leftCount = feathersRef.current.filter((f) => f.lane === 'left').length;
          const rightCount = feathersRef.current.filter((f) => f.lane === 'right').length;
          feathersRef.current.push(makeFeather(undefined, leftCount <= rightCount ? 'left' : 'right'));
        }
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      rafId = window.requestAnimationFrame(step);
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const dt60 = dt * 60;
      const curW = window.innerWidth;
      const curH = window.innerHeight;
      const breezeY = Math.max(-0.9, Math.min(0.9, -scrollVelRef.current * 0.03));

      const list = feathersRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.phase += f.phaseSpeed * dt60;

        if (!f.freeFlight) {
          // Recompute corridor bounds dynamically on resize while preserving strict [0..15%] & [85..100%] lanes
          const { minX, maxX, anchorX, ampX } = computeLaneBounds(f.lane, curW, f.size);
          f.anchorX = anchorX;
          f.ampX = ampX;

          const terminalVy = 0.36 + (f.id % 3) * 0.07 + breezeY;
          f.vy += (terminalVy - f.vy) * 0.03 * dt60;
          f.y += Math.max(0.14, f.vy) * dt60;

          // Graceful Z-shaped sinusoidal leaf-fall oscillation strictly inside lane & <= 4 * featherWidth
          const zWave = (Math.sin(f.phase) + 0.18 * Math.sin(f.phase * 3)) / 1.18;
          f.x = Math.max(minX, Math.min(maxX, f.anchorX + zWave * f.ampX));
          // Synchronized aerodynamic bank tilt (-18deg .. +18deg)
          f.rot = Math.cos(f.phase) * 17.5;
        } else {
          // Free-flight gust physics across ANY area of the screen
          const terminalVy = 0.48 + (f.id % 2) * 0.12 + breezeY;
          f.vy += (terminalVy - f.vy) * 0.024 * dt60;
          f.vx *= Math.pow(0.982, dt60);
          f.vrot *= Math.pow(0.978, dt60);

          const swayX = Math.sin(f.phase * 1.4) * 0.45;
          f.x += (f.vx + swayX) * dt60;
          f.y += f.vy * dt60;
          f.rot += (f.vrot + Math.cos(f.phase) * 0.4) * dt60;
        }

        const outBottom = f.y > curH + f.size + 36;
        const outTop = f.freeFlight && f.y < -f.size - 160;
        const outSide = f.freeFlight && (f.x < -f.size - 56 || f.x > curW + f.size + 56);

        if (outBottom || outTop || outSide) {
          if (list.length > MIN_FEATHERS) {
            list.splice(i, 1);
          } else {
            // Respawn cleanly back inside outer edge corridor with freeFlight = false
            const nextLane: EdgeLane = f.lane === 'left' ? 'right' : 'left';
            const bounds = computeLaneBounds(nextLane, curW, f.size);
            f.lane = nextLane;
            f.freeFlight = false;
            f.anchorX = bounds.anchorX;
            f.ampX = bounds.ampX;
            f.y = -f.size - 16;
            f.x = bounds.anchorX;
            f.vx = 0;
            f.vy = 0.36 + (f.id % 3) * 0.07;
            f.vrot = 0;
          }
        }
      }

      // Strictly enforce [MIN_FEATHERS=2 .. MAX_FEATHERS=3]
      while (list.length < MIN_FEATHERS) {
        const leftCount = list.filter((f) => f.lane === 'left').length;
        const rightCount = list.filter((f) => f.lane === 'right').length;
        list.push(makeFeather(undefined, leftCount <= rightCount ? 'left' : 'right'));
      }
      if (list.length > MAX_FEATHERS) {
        list.splice(MAX_FEATHERS);
      }

      setFeathers(list.map((f) => ({ ...f })));
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const handleFeatherGust = (e: React.MouseEvent<HTMLButtonElement>, id: number) => {
    e.stopPropagation();
    const target = feathersRef.current.find((f) => f.id === id);
    if (!target) return;

    const vw = Math.max(1, window.innerWidth);
    const pan = (target.x / vw - 0.5) * 1.4;
    // Release from edge corridor into playful cross-screen free flight!
    target.freeFlight = true;
    const inwardDir = target.x < vw * 0.5 ? 1 : -1;
    target.vy = -(4.4 + Math.random() * 1.6);
    target.vx = inwardDir * (2.8 + Math.random() * 1.8);
    target.vrot = inwardDir * (3.2 + Math.random() * 2.2);
    target.gustCount += 1;

    pigeonAudio.playFeatherBreeze(pan);
    setFeathers(feathersRef.current.map((f) => ({ ...f })));
  };

  if (reducedMotion) return null;

  const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1440;

  return (
    <div className="floating-feathers-layer" aria-hidden="false">
      {feathers.map((f) => {
        const centerPct = ((f.x + f.size * 0.5) / vw) * 100;
        const inCenterBand = centerPct > 20 && centerPct < 80;
        const effectiveOpacity = inCenterBand ? f.baseOpacity * 0.72 : f.baseOpacity;
        return (
          <button
            key={f.id}
            type="button"
            className={`floating-feather ${f.gustCount > 0 ? 'floating-feather--gusted' : ''}`}
            data-feather-id={f.id}
            data-lane={f.lane}
            data-free-flight={f.freeFlight ? 'true' : 'false'}
            data-center-pct={centerPct.toFixed(1)}
            data-gust-count={f.gustCount}
            aria-label="輕撥飄落的原鴿羽毛，讓牠乘海風輕揚"
            onClick={(e) => handleFeatherGust(e, f.id)}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              width: `${f.size.toFixed(0)}px`,
              height: `${f.size.toFixed(0)}px`,
              opacity: Number(effectiveOpacity.toFixed(2)),
              transform: `translate3d(${f.x.toFixed(1)}px, ${f.y.toFixed(1)}px, 0) rotate(${f.rot.toFixed(1)}deg)`,
            }}
          >
            <img src={f.src} alt="" draggable={false} decoding="async" />
          </button>
        );
      })}
    </div>
  );
};
