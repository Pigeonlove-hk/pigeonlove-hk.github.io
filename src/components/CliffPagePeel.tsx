import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Tilt4DVector } from '../hooks/useMobileTilt4D';
import { pigeonAudio } from '../audio/pigeonAudio';
import { getViewportType, trackMilestone } from '../utils/analytics';

interface CliffPagePeelProps {
  beatRef: React.RefObject<HTMLElement | null>;
  beatVisible: boolean;
  beatProgress: number;
  parallax: Tilt4DVector;
  kineticPitch: number;
  reducedMotion: boolean;
  exif: string;
  eyebrow: string;
  title: string;
  body: string;
  alt: string;
}

interface Pt {
  x: number;
  y: number;
}

declare global {
  interface Window {
    __CLIFF_PEEL_QA__?: {
      setTipNormalized: (nx: number, ny: number) => void;
      setRevealed: (revealed: boolean) => void;
      getState: () => {
        revealed: boolean;
        dragging: boolean;
        tipNorm: { x: number; y: number };
        box: { w: number; h: number };
      };
    };
  }
}

/**
 * Exact Sutherland-Hodgman polygon clipping of a 2D polygon against half-plane:
 *   keepSide === 'neg' -> (Q - M) · N <= 0   (unpeeled Concrete side)
 *   keepSide === 'pos' -> (Q - M) · N >= 0   (peeled-away corner side)
 */
function clipPolygonHalfPlane(
  poly: Pt[],
  m: Pt,
  n: Pt,
  keepSide: 'neg' | 'pos'
): Pt[] {
  if (poly.length === 0) return [];
  const sign = keepSide === 'neg' ? -1 : 1;
  const dist = (p: Pt) => ((p.x - m.x) * n.x + (p.y - m.y) * n.y) * sign;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dist(a);
    const db = dist(b);
    const aIn = da >= -1e-6;
    const bIn = db >= -1e-6;
    if (aIn && bIn) {
      out.push(b);
    } else if (aIn && !bIn) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    } else if (!aIn && bIn) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push(b);
    }
  }
  return out;
}

/** Reflect point V across the fold line passing through M with unit normal N */
function reflectAcrossLine(v: Pt, m: Pt, n: Pt): Pt {
  const proj = (v.x - m.x) * n.x + (v.y - m.y) * n.y;
  return {
    x: v.x - 2 * proj * n.x,
    y: v.y - 2 * proj * n.y,
  };
}

/** Extract the 2 endpoints of the crease segment lying on the bisector line within the clipped polygon */
function findCreaseSegment(poly: Pt[], m: Pt, n: Pt): [Pt, Pt] | null {
  const onLine = poly.filter((p) => Math.abs((p.x - m.x) * n.x + (p.y - m.y) * n.y) < 0.75);
  if (onLine.length < 2) return null;
  let bestA = onLine[0];
  let bestB = onLine[1];
  let bestDist = -1;
  for (let i = 0; i < onLine.length; i++) {
    for (let j = i + 1; j < onLine.length; j++) {
      const d = Math.hypot(onLine[i].x - onLine[j].x, onLine[i].y - onLine[j].y);
      if (d > bestDist) {
        bestDist = d;
        bestA = onLine[i];
        bestB = onLine[j];
      }
    }
  }
  return bestDist > 1 ? [bestA, bestB] : null;
}

/**
 * Gallery-Grade Real-Time 2D Paper-Fold Engine for "石屎海崖" (Mobile + Desktop)
 * - ZERO pill buttons: the ONLY visual affordance is the luminous fluorescent-yellow curled corner itself!
 * - ZERO heavy dark scrim: full natural photography brightness + refined optical multi-layer text-shadow.
 * - True 1:1 60 FPS finger/mouse perpendicular-bisector fold physics + spring release + quick-tap fallback.
 * - Single shared transform wrapper guarantees 0.0px drift between Concrete & Coastal Cliff plates.
 */
export const CliffPagePeel: React.FC<CliffPagePeelProps> = ({
  beatRef,
  beatVisible,
  beatProgress,
  parallax,
  kineticPitch,
  reducedMotion,
  exif,
  eyebrow,
  title,
  body,
  alt,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 390, h: 692 });
  const [revealed, setRevealed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Live 2D curled tip position in normalized stage coords (1,1 = bottom-right corner; -1.08,-1.08 = fully peeled off top-left)
  const [tipNorm, setTipNorm] = useState<Pt>({ x: 0.855, y: 0.915 });
  const [breathPhase, setBreathPhase] = useState(0);

  const tipNormRef = useRef<Pt>({ x: 0.855, y: 0.915 });
  const revealedRef = useRef(false);
  const isDraggingRef = useRef(false);
  const animRafRef = useRef(0);
  const dragMetaRef = useRef<{
    active: boolean;
    mode: 'open' | 'close';
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    maxDragDist: number;
  }>({
    active: false,
    mode: 'open',
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    maxDragDist: 0,
  });

  const isDesktop = box.w >= 768;

  // Compute exact resting curled corner in normalized coords (~54px mobile / ~72px desktop true square corner!)
  const getRestTipNorm = useCallback((w: number, h: number): Pt => {
    const restPx = w >= 768 ? 72 : 54;
    return {
      x: 1 - restPx / Math.max(120, w),
      y: 1 - restPx / Math.max(120, h),
    };
  }, []);

  // Measure real CSS stage box via ResizeObserver for true 1:1 visual 45° corners on every viewport
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const syncSize = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 20 && r.height > 20) {
        const w = Math.round(r.width);
        const h = Math.round(r.height);
        setBox({ w, h });
        if (!revealedRef.current && !isDraggingRef.current && !animRafRef.current) {
          const rest = getRestTipNorm(w, h);
          tipNormRef.current = rest;
          setTipNorm(rest);
        }
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [getRestTipNorm]);

  // Eagerly pre-decode all 4 locked WebP plates so live drag is 100% lag-free
  useEffect(() => {
    [
      '/layers/act1-lamps-concrete-mobile.webp',
      '/layers/act1-lamps-cliff-mobile.webp',
      '/layers/act1-lamps-concrete-desktop.webp',
      '/layers/act1-lamps-cliff-desktop.webp',
    ].forEach((src) => {
      const im = new Image();
      im.decoding = 'sync';
      im.src = src;
      if (typeof im.decode === 'function') im.decode().catch(() => {});
    });
  }, []);

  // Serene 3.0s breathing curl lift (±4px) + golden shimmer wave when parked at rest or revealed
  useEffect(() => {
    if (reducedMotion || !beatVisible || isDragging) return;
    let raf = 0;
    const tick = (ts: number) => {
      setBreathPhase((ts % 3000) / 3000);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [reducedMotion, beatVisible, isDragging]);

  const cancelAnim = useCallback(() => {
    if (animRafRef.current) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = 0;
    }
  }, []);

  const setTipSync = useCallback((pt: Pt) => {
    tipNormRef.current = pt;
    setTipNorm(pt);
  }, []);

  const revealMethodRef = useRef<'drag' | 'tap'>('drag');

  const setRevealedSync = useCallback((val: boolean) => {
    revealedRef.current = val;
    setRevealed(val);
    if (val) {
      trackMilestone('cliff_peel_revealed', {
        method: revealMethodRef.current,
        viewport: getViewportType(),
      });
    }
  }, []);

  const animateTipTo = useCallback(
    (target: Pt, nextRevealed: boolean, durationMs = 740) => {
      cancelAnim();
      const from = { ...tipNormRef.current };
      if (reducedMotion) {
        setTipSync(target);
        setRevealedSync(nextRevealed);
        return;
      }
      const startTs = performance.now();
      const step = (now: number) => {
        const rawT = Math.min(1, (now - startTs) / durationMs);
        // Smooth gallery paper-turn cubic ease-out with slight graceful diagonal arc
        const eased = 1 - Math.pow(1 - rawT, 3.1);
        const arc = Math.sin(rawT * Math.PI) * 0.05;
        const cur: Pt = {
          x: from.x + (target.x - from.x) * eased - arc,
          y: from.y + (target.y - from.y) * eased + arc * 0.6,
        };
        setTipSync(cur);
        if (rawT < 1) {
          animRafRef.current = window.requestAnimationFrame(step);
        } else {
          animRafRef.current = 0;
          setTipSync(target);
          setRevealedSync(nextRevealed);
        }
      };
      animRafRef.current = window.requestAnimationFrame(step);
    },
    [cancelAnim, reducedMotion, setRevealedSync, setTipSync]
  );

  const openToCliff = useCallback(
    (method: 'drag' | 'tap' = 'drag') => {
      revealMethodRef.current = method;
      pigeonAudio.playFeatherBreeze(0.22);
      animateTipTo({ x: -1.08, y: -1.08 }, true, 750);
    },
    [animateTipTo]
  );

  const closeToConcrete = useCallback(() => {
    const rest = getRestTipNorm(box.w, box.h);
    animateTipTo(rest, false, 720);
  }, [animateTipTo, box.h, box.w, getRestTipNorm]);

  // Expose deterministic QA hook for Playwright visual proofs
  useEffect(() => {
    window.__CLIFF_PEEL_QA__ = {
      setTipNormalized: (nx: number, ny: number) => {
        cancelAnim();
        setTipSync({ x: nx, y: ny });
        setRevealedSync(nx <= -0.95 && ny <= -0.95);
      },
      setRevealed: (val: boolean) => {
        cancelAnim();
        if (val) {
          setTipSync({ x: -1.08, y: -1.08 });
          setRevealedSync(true);
        } else {
          setTipSync(getRestTipNorm(box.w, box.h));
          setRevealedSync(false);
        }
      },
      getState: () => ({
        revealed: revealedRef.current,
        dragging: isDraggingRef.current,
        tipNorm: {
          x: Number(tipNormRef.current.x.toFixed(3)),
          y: Number(tipNormRef.current.y.toFixed(3)),
        },
        box: { w: box.w, h: box.h },
      }),
    };
    return () => {
      delete window.__CLIFF_PEEL_QA__;
      cancelAnim();
    };
  }, [box.h, box.w, cancelAnim, getRestTipNorm, setRevealedSync, setTipSync]);

  // Live 1:1 pointer mapping: convert pointer client coords directly to paper tip P inside [−1.08W..W−16]
  const updateTipFromClient = useCallback(
    (clientX: number, clientY: number, mode: 'open' | 'close') => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width < 10 || rect.height < 10) return;
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;

      if (mode === 'open') {
        // Map bottom-right drag smoothly across full diagonal so dragging near top-left reveals 100%
        // When finger is at (localX, localY), tip P tracks the finger 1:1 (and accelerates gently past top-left quadrant)
        let nx = localX / rect.width;
        let ny = localY / rect.height;
        // Clamp right/bottom cleanly so corner never inverts
        nx = Math.min(1 - 24 / rect.width, Math.max(-1.05, nx));
        ny = Math.min(1 - 24 / rect.height, Math.max(-1.05, ny));
        setTipSync({ x: nx, y: ny });
      } else {
        // Dragging down-right from top-left return curl pulls the Concrete page back smoothly!
        const fracX = Math.max(0, Math.min(1, localX / rect.width));
        const fracY = Math.max(0, Math.min(1, localY / rect.height));
        const rest = getRestTipNorm(rect.width, rect.height);
        const nx = -1.04 + fracX * (rest.x + 1.04);
        const ny = -1.04 + fracY * (rest.y + 1.04);
        setTipSync({ x: nx, y: ny });
      }
    },
    [getRestTipNorm, setTipSync]
  );

  const handleDragStart = useCallback(
    (mode: 'open' | 'close') => (e: React.PointerEvent<HTMLDivElement>) => {
      cancelAnim();
      isDraggingRef.current = true;
      setIsDragging(true);
      dragMetaRef.current = {
        active: true,
        mode,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        maxDragDist: 0,
      };
      if (mode === 'close') {
        // Immediately engage the page back into view as the user touches the top-left return corner
        setRevealedSync(false);
        setTipSync({ x: -0.78, y: -0.78 });
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture rejection
      }
    },
    [cancelAnim, setRevealedSync, setTipSync]
  );

  const handleDragMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const dm = dragMetaRef.current;
      if (!dm.active || dm.pointerId !== e.pointerId) return;
      const dist = Math.hypot(e.clientX - dm.startClientX, e.clientY - dm.startClientY);
      if (dist > dm.maxDragDist) dm.maxDragDist = dist;
      if (dm.maxDragDist >= 5) {
        updateTipFromClient(e.clientX, e.clientY, dm.mode);
      }
    },
    [updateTipFromClient]
  );

  const handleDragEnd = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const dm = dragMetaRef.current;
      if (!dm.active || dm.pointerId !== e.pointerId) return;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      const mode = dm.mode;
      const wasQuickTap = dm.maxDragDist < 12;
      dm.active = false;
      dm.pointerId = null;
      isDraggingRef.current = false;
      setIsDragging(false);

      if (wasQuickTap) {
        if (mode === 'open') openToCliff('tap');
        else closeToConcrete();
        return;
      }

      // Compute how far along the diagonal the user dragged from bottom-right (1,1) toward top-left (0,0)
      const cur = tipNormRef.current;
      const diagTravel = ((1 - cur.x) + (1 - cur.y)) / 2;
      if (mode === 'open') {
        if (diagTravel > 0.38) {
          openToCliff('drag');
        } else {
          closeToConcrete();
        }
      } else {
        // Pulling back from top-left: if pulled past 32% toward bottom-right, return to Concrete, else re-open Cliff
        if (diagTravel < 1.38) {
          closeToConcrete();
        } else {
          openToCliff();
        }
      }
    },
    [closeToConcrete, openToCliff]
  );

  // Shared gentle parallax (<= 1.045x Desktop, <= 1.06x Mobile) on ONE wrapper -> 0.0px drift!
  const b2 = reducedMotion ? 0.5 : beatProgress;
  const sharedX = reducedMotion
    ? 0
    : (b2 - 0.5) * (isDesktop ? -8 : -12) + parallax.midX * (isDesktop ? 0.24 : 0.35);
  const sharedY = reducedMotion
    ? 0
    : (b2 - 0.5) * (isDesktop ? -14 : -22) + parallax.midY * (isDesktop ? 0.2 : 0.3);
  const sharedScale = isDesktop ? 1.04 : 1.055;

  // === REAL 2D PERPENDICULAR-BISECTOR FOLD GEOMETRY IN TRUE PIXEL SPACE ===
  const W = box.w;
  const H = box.h;
  const breathSine = Math.sin(breathPhase * Math.PI * 2);
  const atRestConcrete = !revealed && !isDragging && !animRafRef.current;
  const breathLiftPx = atRestConcrete && !reducedMotion ? breathSine * 4.0 : 0;

  const P: Pt = {
    x: tipNorm.x * W - breathLiftPx,
    y: tipNorm.y * H - breathLiftPx,
  };
  const C: Pt = { x: W, y: H };
  const vx = C.x - P.x;
  const vy = C.y - P.y;
  const vLen = Math.max(1, Math.hypot(vx, vy));
  const N: Pt = { x: vx / vLen, y: vy / vLen }; // Unit normal pointing toward bottom-right corner C
  const M: Pt = { x: (C.x + P.x) / 2, y: (C.y + P.y) / 2 };

  const rectPoly: Pt[] = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: H },
    { x: 0, y: H },
  ];

  const isFullyCliff = revealed && !isDragging;
  const concretePoly = isFullyCliff ? [] : clipPolygonHalfPlane(rectPoly, M, N, 'neg');
  const peeledCornerPoly = isFullyCliff ? [] : clipPolygonHalfPlane(rectPoly, M, N, 'pos');
  const foldedBackPoly = peeledCornerPoly.map((pt) => reflectAcrossLine(pt, M, N));
  const creaseSeg = isFullyCliff ? null : findCreaseSegment(concretePoly, M, N);

  const concreteClipCss =
    concretePoly.length >= 3
      ? `polygon(${concretePoly
          .map((pt) => `${((pt.x / W) * 100).toFixed(2)}% ${((pt.y / H) * 100).toFixed(2)}%`)
          .join(', ')})`
      : 'polygon(0% 0%, 0% 0%, 0% 0%)';

  // Cast shadow polygon falling onto the exposed Coastal Cliff rock right along +N from crease A-B
  let shadowPolyStr = '';
  let flapPolyStr = '';
  let gradStart: Pt = M;
  let gradEnd: Pt = P;
  if (creaseSeg && foldedBackPoly.length >= 3) {
    const [a, b] = creaseSeg;
    const shadowDepth = Math.min(26, Math.max(10, vLen * 0.085));
    shadowPolyStr = [
      a,
      b,
      { x: b.x + N.x * shadowDepth, y: b.y + N.y * shadowDepth },
      { x: a.x + N.x * shadowDepth, y: a.y + N.y * shadowDepth },
    ]
      .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(' ');
    flapPolyStr = foldedBackPoly.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
    gradStart = M;
    gradEnd = {
      x: M.x - N.x * Math.min(vLen * 0.65, 160),
      y: M.y - N.y * Math.min(vLen * 0.65, 160),
    };
  }

  // Shimmer stop sliding smoothly along the fluorescent-yellow fold edge
  const shimmerPos = `${(15 + (0.5 + 0.5 * breathSine) * 70).toFixed(1)}%`;

  // Delicate luminous return curl at top-left when 100% Cliff is revealed (ZERO pill buttons!)
  const returnCurlSize = (isDesktop ? 56 : 44) + (isFullyCliff && !reducedMotion ? breathSine * 3.5 : 0);

  const sharedImgTransform = reducedMotion
    ? `scale(${sharedScale.toFixed(3)})`
    : `translate3d(${sharedX.toFixed(1)}px, ${sharedY.toFixed(1)}px, 0) scale(${sharedScale.toFixed(3)})`;
  const sharedWillChange = beatVisible && !reducedMotion ? 'transform' : 'auto';

  return (
    <article
      id="scene-globe-lamps"
      ref={beatRef as React.RefObject<HTMLElement>}
      className={`doc-beat doc-beat--split doc-beat--lamps cliff-peel-beat ${isFullyCliff ? 'cliff-peel-beat--revealed' : ''} ${isDragging ? 'cliff-peel-beat--dragging' : ''}`}
      data-peel-state={isFullyCliff ? 'cliff' : isDragging ? 'dragging' : 'concrete'}
      data-tip-x={tipNorm.x.toFixed(3)}
      data-tip-y={tipNorm.y.toFixed(3)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={stageRef}
        className="split-stage split-stage--4d cliff-peel__viewport"
        style={{
          transform: reducedMotion
            ? 'none'
            : `perspective(1200px) rotateX(${(kineticPitch * 0.45).toFixed(2)}deg)`,
        }}
      >
        {/* LAYER 1 (z-10): Base Ancestral Coastal Cliff Plate — 100% natural brightness, ZERO dark scrim! */}
        <div className="cliff-peel__layer cliff-peel__layer--cliff">
          <picture
            className="cliff-peel__shared-stage"
            style={{ transform: sharedImgTransform, willChange: sharedWillChange }}
          >
            <source media="(max-width: 767px)" srcSet="/layers/act1-lamps-cliff-mobile.webp" />
            <img
              id="lamps-cliff-layer"
              src="/layers/act1-lamps-cliff-desktop.webp"
              alt="原鴿停歇於祖先天然海岸峭壁岩石平台的對照影像"
              className="cliff-peel__img"
              draggable={false}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
            />
          </picture>
        </div>

        {/* LAYER 2 (z-20): Top Peelable Concrete City Plate — clipped 1:1 in exact unscaled viewport space */}
        <div
          id="lamps-concrete-peel"
          className="cliff-peel__layer cliff-peel__layer--concrete"
          style={{
            clipPath: concreteClipCss,
            WebkitClipPath: concreteClipCss,
          }}
        >
          <picture
            className="cliff-peel__shared-stage"
            style={{ transform: sharedImgTransform, willChange: sharedWillChange }}
          >
            <source media="(max-width: 767px)" srcSet="/layers/act1-lamps-concrete-mobile.webp" />
            <img
              id="lamps-concrete-layer"
              src="/layers/act1-lamps-concrete-desktop.webp"
              alt={alt}
              className="cliff-peel__img"
              draggable={false}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
            />
          </picture>
        </div>

        {/* LAYER 2B (z-25): True Real-Time Folded Paper Back-Face + Cast Cliff Shadow + Luminous Fluorescent-Yellow Ridge */}
        {creaseSeg && flapPolyStr && (
          <svg
            id="cliff-peel-fold-svg"
            className="cliff-peel__curl-svg"
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              {/* Realistic curved paper back-face cylindrical shading perpendicular to live crease */}
              <linearGradient
                id="cliffPaperCylGrad"
                gradientUnits="userSpaceOnUse"
                x1={gradStart.x}
                y1={gradStart.y}
                x2={gradEnd.x}
                y2={gradEnd.y}
              >
                <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.96" />
                <stop offset="16%" stopColor="#f8fafc" stopOpacity="0.99" />
                <stop offset="44%" stopColor="#eef2f6" stopOpacity="0.97" />
                <stop offset="82%" stopColor="#cbd5e1" stopOpacity="0.94" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.92" />
              </linearGradient>

              {/* Elegant luminous fluorescent-yellow / electric-gold fold shimmer gradient */}
              <linearGradient
                id="cliffYellowGlowGrad"
                gradientUnits="userSpaceOnUse"
                x1={creaseSeg[0].x}
                y1={creaseSeg[0].y}
                x2={creaseSeg[1].x}
                y2={creaseSeg[1].y}
              >
                <stop offset="0%" stopColor="#FACC15" stopOpacity="0.72" />
                <stop offset={shimmerPos} stopColor="#FEF9C3" stopOpacity="1" />
                <stop offset="100%" stopColor="#FDE047" stopOpacity="0.78" />
              </linearGradient>

              <filter id="cliffCastShadowBlur" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="6.5" />
              </filter>

              <filter id="cliffYellowAuraBlur" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="5.5" />
              </filter>
            </defs>

            {/* Soft realistic cast shadow from curled paper flap onto the revealed Sea Cliff rock beneath */}
            <polygon
              points={shadowPolyStr}
              fill="rgba(10, 16, 26, 0.44)"
              filter="url(#cliffCastShadowBlur)"
            />

            {/* Mathematically reflected curled paper underside polygon (1:1 finger-tracked!) */}
            <polygon
              id="cliff-peel-back-flap"
              points={flapPolyStr}
              fill="url(#cliffPaperCylGrad)"
              stroke="rgba(254, 240, 138, 0.72)"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />

            {/* Outer soft fluorescent-yellow aura along the fold crease */}
            <line
              x1={creaseSeg[0].x}
              y1={creaseSeg[0].y}
              x2={creaseSeg[1].x}
              y2={creaseSeg[1].y}
              stroke="rgba(250, 204, 21, 0.56)"
              strokeWidth={atRestConcrete ? 9 : 7}
              strokeLinecap="round"
              filter="url(#cliffYellowAuraBlur)"
            />

            {/* Luminous #FDE047 rim along crease */}
            <line
              x1={creaseSeg[0].x}
              y1={creaseSeg[0].y}
              x2={creaseSeg[1].x}
              y2={creaseSeg[1].y}
              stroke="url(#cliffYellowGlowGrad)"
              strokeWidth={atRestConcrete ? 3.2 : 2.5}
              strokeLinecap="round"
            />

            {/* Bright razor-crisp #FEF9C3 core highlight along crease */}
            <line
              x1={creaseSeg[0].x}
              y1={creaseSeg[0].y}
              x2={creaseSeg[1].x}
              y2={creaseSeg[1].y}
              stroke="#FEF9C3"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Subtle luminous fluorescent-yellow return curl tucked at TOP-LEFT when 100% Cliff is revealed (ZERO buttons!) */}
        {isFullyCliff && (
          <svg
            id="cliff-peel-return-svg"
            className="cliff-peel__curl-svg"
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cliffReturnBackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.95" />
                <stop offset="65%" stopColor="#dbe4ee" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.88" />
              </linearGradient>
              <filter id="cliffReturnGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="5" />
              </filter>
            </defs>
            {/* Soft shadow cast onto cliff below top-left return curl */}
            <polygon
              points={`${returnCurlSize.toFixed(1)},0 0,${returnCurlSize.toFixed(1)} 0,${(returnCurlSize + 10).toFixed(1)} ${(returnCurlSize + 10).toFixed(1)},0`}
              fill="rgba(10, 16, 26, 0.36)"
              filter="url(#cliffReturnGlow)"
            />
            {/* Delicate curled concrete paper corner tucked at top-left */}
            <polygon
              points={`0,0 ${returnCurlSize.toFixed(1)},0 0,${returnCurlSize.toFixed(1)}`}
              fill="url(#cliffReturnBackGrad)"
              stroke="rgba(254, 240, 138, 0.78)"
              strokeWidth="1.2"
            />
            {/* Luminous fluorescent-yellow return fold glow */}
            <line
              x1={returnCurlSize}
              y1={0}
              x2={0}
              y2={returnCurlSize}
              stroke="rgba(250, 204, 21, 0.56)"
              strokeWidth="8.5"
              strokeLinecap="round"
              filter="url(#cliffReturnGlow)"
            />
            <line
              x1={returnCurlSize}
              y1={0}
              x2={0}
              y2={returnCurlSize}
              stroke="#FDE047"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <line
              x1={returnCurlSize}
              y1={0}
              x2={0}
              y2={returnCurlSize}
              stroke="#FEF9C3"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      {/* LAYER 3 (z-30): Immune Typography Overlay — ZERO dark scrim, crisp optical text-shadow, Mobile -20% & tucked lower-left! */}
      <div className="doc-beat__copy doc-beat__copy--overlay cliff-peel__copy">
        <p className="exif-caption cliff-peel__exif">{exif}</p>
        <p className="editorial-eyebrow cliff-peel__eyebrow">{eyebrow}</p>
        <h2 className="editorial-heading cliff-peel__heading">{title}</h2>
        <p className="editorial-body cliff-peel__body">{body}</p>
      </div>

      {/* LAYER 4 (z-40): Invisible Generous Grab Zones ONLY on the active glowing curled corner (ZERO pill buttons!) */}
      {!isFullyCliff ? (
        <div
          id="cliff-peel-drag-handle"
          className={`cliff-peel__grab-zone cliff-peel__grab-zone--br ${isDragging ? 'cliff-peel__grab-zone--dragging' : ''}`}
          role="button"
          tabIndex={0}
          aria-pressed={false}
          aria-label="拖拉或輕點右下角發光捲角，揭開祖先海岸峭壁"
          onPointerDown={handleDragStart('open')}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openToCliff('tap');
            }
          }}
        />
      ) : (
        <div
          id="cliff-peel-return-handle"
          className={`cliff-peel__grab-zone cliff-peel__grab-zone--tl ${isDragging ? 'cliff-peel__grab-zone--dragging' : ''}`}
          role="button"
          tabIndex={0}
          aria-pressed={true}
          aria-label="拖拉或輕點左上角發光捲角，返回香港石屎街燈畫面"
          onPointerDown={handleDragStart('close')}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              closeToConcrete();
            }
          }}
        />
      )}
    </article>
  );
};
