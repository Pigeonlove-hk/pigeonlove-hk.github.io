import { useCallback, useEffect, useState } from 'react';

export interface ParallaxVector {
  x: number; // -1..1
  y: number; // -1..1
}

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
  const pParsed = pRaw !== null ? Number(pRaw) : NaN;
  const p = Number.isFinite(pParsed) ? Math.max(0, Math.min(1, pParsed)) : null;
  const mediaReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reducedMotion = params.get('reducedMotion') === '1' || mediaReduced;
  const screenshotMode = params.get('screenshot') === '1';
  return { p, reducedMotion, screenshotMode };
}

/**
 * Provides subtle inverse mouse parallax on desktop + opt-in "4D 體感景深" mobile gyroscope tilt.
 * Strictly disabled when `reducedMotion` is true.
 */
export function useViewportParallax(reducedMotion: boolean) {
  const [vector, setVector] = useState<ParallaxVector>({ x: 0, y: 0 });
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const [gyroSupported, setGyroSupported] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const hasOrientation = 'DeviceOrientationEvent' in window;
    setGyroSupported(isTouch && hasOrientation);
  }, []);

  // Desktop subtle inverse mouse parallax
  useEffect(() => {
    if (reducedMotion || gyroEnabled || typeof window === 'undefined') {
      if (reducedMotion) setVector({ x: 0, y: 0 });
      return;
    }

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let raf = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      targetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -2;
      targetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -2;
    };

    const tick = () => {
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;
      if (Math.abs(curX - targetX) > 0.002 || Math.abs(curY - targetY) > 0.002) {
        setVector({ x: curX, y: curY });
      }
      raf = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.cancelAnimationFrame(raf);
    };
  }, [reducedMotion, gyroEnabled]);

  // Mobile gyroscope listener
  useEffect(() => {
    if (!gyroEnabled || reducedMotion || typeof window === 'undefined') return;

    const onOrientation = (e: DeviceOrientationEvent) => {
      const gamma = typeof e.gamma === 'number' ? e.gamma : 0; // left-right tilt (-90..90)
      const beta = typeof e.beta === 'number' ? e.beta - 45 : 0; // forward-back around natural holding angle
      const nx = Math.max(-1, Math.min(1, gamma / 28));
      const ny = Math.max(-1, Math.min(1, beta / 28));
      setVector({ x: -nx, y: -ny });
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [gyroEnabled, reducedMotion]);

  const toggleGyro = useCallback(async () => {
    if (reducedMotion) return;
    if (gyroEnabled) {
      setGyroEnabled(false);
      setVector({ x: 0, y: 0 });
      return;
    }

    try {
      const DevOrient = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DevOrient?.requestPermission === 'function') {
        const res = await DevOrient.requestPermission();
        if (res === 'granted') setGyroEnabled(true);
      } else {
        setGyroEnabled(true);
      }
    } catch {
      setGyroEnabled(false);
    }
  }, [gyroEnabled, reducedMotion]);

  return { vector, gyroEnabled, gyroSupported, toggleGyro };
}
