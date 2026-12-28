import { useEffect, useRef, useState } from 'react';

export interface QaConfig {
  p: number | null;
  reducedMotion: boolean;
  screenshotMode: boolean;
}

export function readQaConfig(): QaConfig {
  if (typeof window === 'undefined') {
    return { p: null, reducedMotion: false, screenshotMode: false };
  }
  const params = new URLSearchParams(window.location.search);
  const pRaw = params.get('p');
  const parsed = pRaw !== null ? Number(pRaw) : NaN;
  const p = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : null;

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reducedMotion = params.get('reducedMotion') === '1' || prefersReduced;
  const screenshotMode = params.get('screenshot') === '1';

  return { p, reducedMotion, screenshotMode };
}

export interface Tilt4DVector {
  /** Normalized horizontal tilt in [-1, 1] */
  x: number;
  /** Normalized vertical tilt in [-1, 1] */
  y: number;
  /** Physical 3D card perspective rotateY in degrees (±9deg) */
  rotY: number;
  /** Physical 3D card perspective rotateX in degrees (∓7deg) */
  rotX: number;
  /** Foreground horizontal pixel shift (±26px) */
  fgX: number;
  /** Foreground vertical pixel shift (±18px) */
  fgY: number;
  /** Midground horizontal pixel shift (±12px) */
  midX: number;
  /** Midground vertical pixel shift (±9px) */
  midY: number;
  /** Background opposing horizontal pixel shift (∓14px) */
  bgX: number;
  /** Background opposing vertical pixel shift (∓10px) */
  bgY: number;
}

const ZERO_TILT: Tilt4DVector = {
  x: 0,
  y: 0,
  rotY: 0,
  rotX: 0,
  fgX: 0,
  fgY: 0,
  midX: 0,
  midY: 0,
  bgX: 0,
  bgY: 0,
};

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

/**
 * DIRECTIVES 2 & 3 — Always-On Physical Phone Rotation / Tilt 3D Depth Engine
 * - ZERO toggle buttons required: automatically active on mount!
 * - Multi-sensor fusion: DeviceOrientationEvent (gamma ±20°, beta ±15°) + DeviceMotionEvent
 *   (accelerationIncludingGravity Android WebView fallback + lateral inertia boost).
 * - Smooth 0.5s exponential moving average posture calibration when held neutrally.
 * - Silent, invisible one-time global touchstart/pointerdown permission hook for iOS Safari.
 * - Graceful touch-drag & scroll-inertia micro-tilt fallback when hardware gyro is absent,
 *   plus desktop inverse mouse parallax.
 * - Crisp spring solver (stiffness: 140, damping: 16) outputting 3-layer 3D parallax + card tilt.
 */
export function useMobileTilt4D(reducedMotion: boolean) {
  const [vector, setVector] = useState<Tilt4DVector>(ZERO_TILT);

  const targetRef = useRef({ x: 0, y: 0 });
  const posRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ x: 0, y: 0 });

  const baselineRef = useRef({ gamma: 0, beta: 45 });
  const calibStartTsRef = useRef<number | null>(null);
  const hasHardwareOriRef = useRef(false);
  const hasHardwareMotionRef = useRef(false);
  const lastTouchRef = useRef<{ x: number; y: number } | null>(null);

  // 1. Desktop mouse parallax (yields automatically if hardware orientation data arrives)
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;

    const handleMouse = (e: MouseEvent) => {
      if (hasHardwareOriRef.current) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -2;
      targetRef.current = {
        x: clamp(nx, -1, 1),
        y: clamp(ny, -1, 1),
      };
    };

    const handleLeave = () => {
      if (hasHardwareOriRef.current) return;
      targetRef.current = { x: 0, y: 0 };
    };

    window.addEventListener('mousemove', handleMouse, { passive: true });
    window.addEventListener('mouseleave', handleLeave, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouse);
      window.removeEventListener('mouseleave', handleLeave);
    };
  }, [reducedMotion]);

  // 2. Always-on Mobile Hardware Gyro + Accelerometer + Silent iOS Permission + Touch-Drag Fallback
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null && e.beta === null) return;
      const g = e.gamma ?? 0;
      const b = e.beta ?? 45;
      hasHardwareOriRef.current = true;

      const now = performance.now();
      if (calibStartTsRef.current === null) {
        calibStartTsRef.current = now;
        // Auto-calibrate initial neutral holding posture only if reasonably near neutral
        // (preserves immediate full deflection for strong tilts or synthetic tests!)
        if (Math.abs(g) <= 12 && b >= 20 && b <= 75) {
          baselineRef.current = { gamma: g, beta: b };
        } else {
          baselineRef.current = { gamma: 0, beta: 45 };
        }
      } else if (now - calibStartTsRef.current < 500 && Math.abs(g - baselineRef.current.gamma) < 10) {
        // Exponential moving average over first 0.5s for natural resting hand angle
        baselineRef.current.gamma += (g - baselineRef.current.gamma) * 0.18;
        baselineRef.current.beta += (b - baselineRef.current.beta) * 0.18;
      }

      const relGamma = clamp(g - baselineRef.current.gamma, -24, 24);
      const relBeta = clamp(b - baselineRef.current.beta, -18, 18);

      targetRef.current = {
        x: clamp(relGamma / 20, -1, 1),
        y: clamp(relBeta / 15, -1, 1),
      };
    };

    const handleMotion = (e: DeviceMotionEvent) => {
      const ag = e.accelerationIncludingGravity;
      const lin = e.acceleration;
      if (!ag && !lin) return;
      hasHardwareMotionRef.current = true;

      const lateralBoost =
        lin && typeof lin.x === 'number' ? clamp(lin.x * 0.14, -0.35, 0.35) : 0;

      if (!hasHardwareOriRef.current && ag && typeof ag.x === 'number') {
        // Android WebView fallback when orientation events lag or throttle
        const nx = clamp(-ag.x / 4.4, -1, 1);
        const ny = typeof ag.y === 'number' ? clamp((ag.y - 5.2) / 4.4, -1, 1) : 0;
        targetRef.current = {
          x: clamp(nx + lateralBoost, -1, 1),
          y: ny,
        };
      } else if (Math.abs(lateralBoost) > 0.05) {
        targetRef.current = {
          x: clamp(targetRef.current.x + lateralBoost, -1, 1),
          y: targetRef.current.y,
        };
      }
    };

    // Touch-drag micro-tilt fallback when device/WebView lacks hardware gyro permission
    let decayTimer: number | null = null;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        lastTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (hasHardwareOriRef.current || hasHardwareMotionRef.current || e.touches.length === 0) return;
      const t = e.touches[0];
      if (lastTouchRef.current) {
        const dx = t.clientX - lastTouchRef.current.x;
        const dy = t.clientY - lastTouchRef.current.y;
        targetRef.current = {
          x: clamp(targetRef.current.x + dx * 0.012, -0.75, 0.75),
          y: clamp(targetRef.current.y + dy * 0.008, -0.6, 0.6),
        };
      }
      lastTouchRef.current = { x: t.clientX, y: t.clientY };
      if (decayTimer) window.clearTimeout(decayTimer);
      decayTimer = window.setTimeout(() => {
        if (!hasHardwareOriRef.current && !hasHardwareMotionRef.current) {
          targetRef.current = { x: 0, y: 0 };
        }
      }, 650);
    };
    const handleTouchEnd = () => {
      lastTouchRef.current = null;
      if (!hasHardwareOriRef.current && !hasHardwareMotionRef.current) {
        if (decayTimer) window.clearTimeout(decayTimer);
        decayTimer = window.setTimeout(() => {
          targetRef.current = { x: 0, y: 0 };
        }, 550);
      }
    };

    // Attach immediately on mount (works instantaneously on Android Chrome/WebView)
    window.addEventListener('deviceorientation', handleOrientation, true);
    window.addEventListener('devicemotion', handleMotion, true);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    // Invisible silent one-time global gesture unlocker for iOS Safari hardware gyro permission
    const unlockIosSensors = () => {
      const DevOri = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      const DevMot = window.DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DevOri?.requestPermission === 'function') {
        DevOri.requestPermission().catch(() => {});
      }
      if (typeof DevMot?.requestPermission === 'function') {
        DevMot.requestPermission().catch(() => {});
      }
    };

    window.addEventListener('touchstart', unlockIosSensors, { once: true, passive: true });
    window.addEventListener('pointerdown', unlockIosSensors, { once: true, passive: true });

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      window.removeEventListener('devicemotion', handleMotion, true);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchstart', unlockIosSensors);
      window.removeEventListener('pointerdown', unlockIosSensors);
      if (decayTimer) window.clearTimeout(decayTimer);
    };
  }, [reducedMotion]);

  // 3. Crisp damped spring solver (stiffness = 140, damping = 16)
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') {
      setVector(ZERO_TILT);
      return;
    }

    const STIFFNESS = 140;
    const DAMPING = 16;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (ts: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.04, Math.max(0.008, (ts - lastTs) / 1000));
      lastTs = ts;

      const t = targetRef.current;
      const p = posRef.current;
      const v = velRef.current;

      const ax = (t.x - p.x) * STIFFNESS - v.x * DAMPING;
      const ay = (t.y - p.y) * STIFFNESS - v.y * DAMPING;
      v.x += ax * dt;
      v.y += ay * dt;
      p.x += v.x * dt;
      p.y += v.y * dt;

      const moving =
        Math.abs(t.x - p.x) > 0.001 ||
        Math.abs(t.y - p.y) > 0.001 ||
        Math.abs(v.x) > 0.002 ||
        Math.abs(v.y) > 0.002;

      if (moving) {
        const cx = clamp(p.x, -1.1, 1.1);
        const cy = clamp(p.y, -1.1, 1.1);
        setVector({
          x: cx,
          y: cy,
          rotY: cx * 9.0,
          rotX: -cy * 7.0,
          fgX: cx * 26,
          fgY: cy * 18,
          midX: cx * 12,
          midY: cy * 9,
          bgX: -cx * 14,
          bgY: -cy * 10,
        });
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  return { vector };
}
