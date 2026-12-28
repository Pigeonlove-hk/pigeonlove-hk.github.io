import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import anatomyAnchorsRaw from './anatomyAnchors.json';
import { buildPigeonVoxelRig } from './pigeonVoxelRig';
import { pigeonAudio } from '../../audio/pigeonAudio';

interface AnatomyAnchor {
  id: string;
  label: string;
  color: string;
  localPos: [number, number, number];
  normalDir: [number, number, number];
  focusYawDeg: number;
  preferZone: string;
}

const ANCHORS: AnatomyAnchor[] = anatomyAnchorsRaw as AnatomyAnchor[];

interface PigeonAnatomy3DProps {
  reducedMotion: boolean;
}

declare global {
  interface Window {
    __PIGEON_360_SET_ANGLE__?: (deg: number, pitchDeg?: number) => void;
    __PIGEON_360_TAP_COO__?: () => void;
    __PIGEON_360_TRIGGER_FLAP__?: (holdPeak?: boolean) => void;
  }
}

function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  step = 2
) {
  ctx.fillStyle = color;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const steps = Math.max(1, Math.ceil(Math.max(dx, dy) / step));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = Math.round((x0 + (x1 - x0) * t) / step) * step;
    const py = Math.round((y0 + (y1 - y0) * t) / step) * step;
    ctx.fillRect(px, py, step, step);
  }
}

/**
 * FIX 6: Polished 4:3 Cantonese 360° Hi-Bit 3D Pixel Pigeon Interactive Viewer
 * - 0.70x centered scale with generous dark midnight blueprint grid breathing room
 * - Periodic autonomous COO! ♥ (5.5–7.5s while visible + tap) with thin amber top rule & pink pixel heart
 * - Articulated 3D shoulder-pivoted 2-beat wing-flap ("拍拍翼") every 8.5–11s + double-tap + pill button
 *   with joyful 2-voxel mini-hop, 2 golden pixel sparkles, and gentle wing-flutter SFX
 * - 14 draw calls (<= 15), 240x180 NearestFilter RenderTarget, ZERO WASM, ZERO backdrop-filter over WebGL
 */
export const PigeonAnatomy3D: React.FC<PigeonAnatomy3DProps> = ({ reducedMotion }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [activeAnchorId, setActiveAnchorId] = useState<string | null>(null);
  const [cooPopKey, setCooPopKey] = useState(0);
  const [showCooPop, setShowCooPop] = useState(false);
  const [isFlapping, setIsFlapping] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [drawCallsCount, setDrawCallsCount] = useState(0);
  const [displayYawDeg, setDisplayYawDeg] = useState(32);

  // Interactive orbital & animation physics refs
  const yawRef = useRef((32 * Math.PI) / 180);
  const targetYawRef = useRef((32 * Math.PI) / 180);
  const pitchRef = useRef((4 * Math.PI) / 180);
  const targetPitchRef = useRef((4 * Math.PI) / 180);
  const yawVelRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastInteractAtRef = useRef(0);
  const activeAnchorIdRef = useRef<string | null>(null);

  // COO! micro head-bob + 1-voxel chest puff
  const headBobRef = useRef(0);
  const chestPuffRef = useRef(0);

  // Articulated 2-beat wing-flap state (duration 0.75s)
  const flapElapsedRef = useRef<number>(-1);
  const flapHoldPeakRef = useRef<boolean>(false);

  const cooTimerRef = useRef<number | null>(null);
  const flapBadgeTimerRef = useRef<number | null>(null);
  const inViewRef = useRef(true);
  const dragStartRef = useRef<{ x: number; y: number; moved: number }>({ x: 0, y: 0, moved: 0 });
  const lastTapTsRef = useRef(0);

  useEffect(() => {
    activeAnchorIdRef.current = activeAnchorId;
  }, [activeAnchorId]);

  const triggerCooReaction = useCallback((isAuto = false) => {
    headBobRef.current = 1.0;
    chestPuffRef.current = 1.0;
    setCooPopKey((k) => k + 1);
    setShowCooPop(true);
    pigeonAudio.playRockPigeonCoo(0, isAuto ? 0.55 : 0.74);
    if (cooTimerRef.current) window.clearTimeout(cooTimerRef.current);
    cooTimerRef.current = window.setTimeout(() => {
      setShowCooPop(false);
    }, 1620);
  }, []);

  const triggerWingFlap = useCallback((holdPeak = false, playSfx = true) => {
    flapHoldPeakRef.current = holdPeak;
    flapElapsedRef.current = holdPeak ? 0.19 : 0.0;
    setIsFlapping(true);
    if (playSfx) {
      pigeonAudio.playSoftWingFlutter();
    }
    if (flapBadgeTimerRef.current) window.clearTimeout(flapBadgeTimerRef.current);
    if (!holdPeak) {
      flapBadgeTimerRef.current = window.setTimeout(() => {
        setIsFlapping(false);
      }, 820);
    }
  }, []);

  const focusFeature = useCallback(
    (anchor: AnatomyAnchor) => {
      const targetRad = (anchor.focusYawDeg * Math.PI) / 180;
      const cur = yawRef.current;
      let delta = ((targetRad - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (delta < -Math.PI) delta += Math.PI * 2;
      targetYawRef.current = cur + delta;
      targetPitchRef.current = anchor.id === 'feet' ? (10 * Math.PI) / 180 : (4 * Math.PI) / 180;
      yawVelRef.current = 0;
      lastInteractAtRef.current = performance.now();
      setActiveAnchorId(anchor.id);
      triggerCooReaction(false);
    },
    [triggerCooReaction]
  );

  // Offscreen IntersectionObserver RAF pause + autonomous COO! / wing-flap timers
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inViewRef.current = entry.isIntersecting;
        }
      },
      { rootMargin: '120px 0px 120px 0px', threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Periodic autonomous COO! ♥ (every 5.5–7.5s) & staggered 2-beat wing-flap (every 8.5–11s) while visible
  useEffect(() => {
    if (reducedMotion) return;
    let alive = true;
    let cooTimeout: number | null = null;
    let flapTimeout: number | null = null;

    const scheduleCoo = () => {
      const delay = 5500 + Math.random() * 2000;
      cooTimeout = window.setTimeout(() => {
        if (!alive) return;
        if (inViewRef.current && !isDraggingRef.current && flapElapsedRef.current < 0) {
          triggerCooReaction(true);
        }
        scheduleCoo();
      }, delay);
    };

    const scheduleFlap = () => {
      const delay = 8500 + Math.random() * 2500;
      flapTimeout = window.setTimeout(() => {
        if (!alive) return;
        if (inViewRef.current && !isDraggingRef.current) {
          triggerWingFlap(false, true);
        }
        scheduleFlap();
      }, delay);
    };

    scheduleCoo();
    scheduleFlap();

    return () => {
      alive = false;
      if (cooTimeout) window.clearTimeout(cooTimeout);
      if (flapTimeout) window.clearTimeout(flapTimeout);
    };
  }, [reducedMotion, triggerCooReaction, triggerWingFlap]);

  // Main Three.js 4:3 Hi-Bit Pixelated RenderTarget + 2D Blueprint HUD Loop
  useEffect(() => {
    const host = webglHostRef.current;
    const hudCanvas = hudCanvasRef.current;
    if (!host || !hudCanvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const dom = renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    dom.style.imageRendering = 'pixelated';
    host.appendChild(dom);

    // 1. Dedicated 4:3 Low-Res Pixelated WebGLRenderTarget (240 x 180 logical Hi-Bit pixels)
    const rt = new THREE.WebGLRenderTarget(240, 180, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      type: THREE.UnsignedByteType,
    });

    const blitScene = new THREE.Scene();
    const blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const blitMat = new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true });
    const blitQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMat);
    blitScene.add(blitQuad);

    // 2. 3D Pigeon Scene & Centered Camera (0.70x pigeon sits cleanly centered with generous grid margin!)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.1, 30);
    camera.position.set(0, 0.72, 3.85);
    camera.lookAt(0, 0.54, 0);

    // Non-decaying 3-point viewer lighting
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(3.2, 4.6, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x5ce1ff, 1.15);
    rimLight.position.set(-3.4, 2.2, -3.2);
    scene.add(rimLight);

    // 3. Sculpted 0.70x Articulated Pigeon Voxel Rig (14 draw calls <= 15!)
    const rig = buildPigeonVoxelRig(scene);

    // Deterministic QA hooks for 0°, 90°, 180°, 270°, COO! ♥, and mid-flap verification
    window.__PIGEON_360_SET_ANGLE__ = (deg: number, pitchDeg = 4) => {
      const rad = (deg * Math.PI) / 180;
      const prad = (pitchDeg * Math.PI) / 180;
      yawRef.current = rad;
      targetYawRef.current = rad;
      pitchRef.current = prad;
      targetPitchRef.current = prad;
      yawVelRef.current = 0;
      lastInteractAtRef.current = performance.now() + 10000;
      setDisplayYawDeg(((Math.round(deg) % 360) + 360) % 360);
    };
    window.__PIGEON_360_TAP_COO__ = () => triggerCooReaction(false);
    window.__PIGEON_360_TRIGGER_FLAP__ = (holdPeak = false) => triggerWingFlap(holdPeak, false);

    const hudCtx = hudCanvas.getContext('2d');
    const resize = () => {
      if (!renderer || !stageRef.current) return;
      const w = Math.max(1, stageRef.current.clientWidth);
      const h = Math.max(1, stageRef.current.clientHeight);
      renderer.setSize(w, h, false);
      hudCanvas.width = Math.round(w * dpr);
      hudCanvas.height = Math.round(h * dpr);
      if (hudCtx) hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(stageRef.current!);

    const worldVec = new THREE.Vector3();
    const normalVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();

    let rafId = 0;
    let disposed = false;
    let lastTs = performance.now();
    let reportedDrawCalls = false;
    let lastYawReportTs = 0;

    const renderHud = (w: number, h: number) => {
      if (!hudCtx) return;
      hudCtx.clearRect(0, 0, w, h);

      camera.getWorldDirection(camDir);
      const toCam = camDir.clone().negate();

      const candidates = ANCHORS.map((anchor) => {
        worldVec.set(anchor.localPos[0], anchor.localPos[1], anchor.localPos[2]);
        rig.bodyGroup.localToWorld(worldVec);

        normalVec
          .set(anchor.normalDir[0], anchor.normalDir[1], anchor.normalDir[2])
          .applyQuaternion(rig.root.quaternion)
          .normalize();
        const facingScore = normalVec.dot(toCam);

        const proj = worldVec.clone().project(camera);
        const sx = (proj.x * 0.5 + 0.5) * w;
        const sy = (-proj.y * 0.5 + 0.5) * h;

        return {
          anchor,
          sx,
          sy,
          facingScore,
          isSelected: activeAnchorIdRef.current === anchor.id,
        };
      });

      const sorted = [...candidates].sort((a, b) => {
        if (a.isSelected && !b.isSelected) return -1;
        if (!a.isSelected && b.isSelected) return 1;
        return b.facingScore - a.facingScore;
      });
      const visibleCount = w < 420 ? 3 : 4;
      const chosen = sorted
        .filter((c, i) => c.isSelected || (i < visibleCount && c.facingScore > -0.22))
        .slice(0, visibleCount);

      const leftItems = chosen.filter((c) => c.sx < w * 0.5).sort((a, b) => a.sy - b.sy);
      const rightItems = chosen.filter((c) => c.sx >= w * 0.5).sort((a, b) => a.sy - b.sy);

      const fontSize = w < 420 ? 10 : 11;
      hudCtx.font = `600 ${fontSize}px "JetBrains Mono", "Noto Sans HK", sans-serif`;
      hudCtx.textBaseline = 'bottom';

      const minGapY = fontSize + 22;
      const topSafe = 44;
      const bottomSafe = h - 18;

      const layoutSide = (items: typeof chosen, side: 'left' | 'right') => {
        let prevY = topSafe - minGapY;
        for (const item of items) {
          const textW = hudCtx.measureText(item.anchor.label).width;
          const padX = 12;
          const lineSpan = Math.max(44, textW + 10);

          let ly = item.sy < h * 0.45 ? item.sy - 26 : item.sy > h * 0.72 ? item.sy + 24 : item.sy - 14;
          ly = Math.max(topSafe, Math.min(bottomSafe, ly));
          if (ly - prevY < minGapY) {
            ly = Math.min(bottomSafe, prevY + minGapY);
          }
          prevY = ly;

          const lxStart = side === 'left' ? padX : w - padX - lineSpan;
          const lxEnd = side === 'left' ? padX + lineSpan : w - padX;
          const kneeX = side === 'left' ? lxEnd + 4 : lxStart - 4;
          const underlineY = ly + 3;

          const alpha = item.isSelected ? 1.0 : Math.max(0.45, Math.min(0.95, 0.74 + item.facingScore * 0.35));
          hudCtx.globalAlpha = alpha;

          drawPixelLine(hudCtx, lxStart, underlineY, lxEnd, underlineY, item.anchor.color, 2);
          drawPixelLine(hudCtx, kneeX, underlineY, item.sx, item.sy, item.anchor.color, 2);

          hudCtx.fillStyle = '#FFFFFF';
          hudCtx.fillRect(Math.round(item.sx) - 2, Math.round(item.sy) - 2, 4, 4);

          hudCtx.fillStyle = item.anchor.color;
          hudCtx.textAlign = side === 'left' ? 'left' : 'right';
          hudCtx.fillText(item.anchor.label, side === 'left' ? lxStart + 1 : lxEnd - 1, ly);
        }
      };

      layoutSide(leftItems, 'left');
      layoutSide(rightItems, 'right');
      hudCtx.globalAlpha = 1;
    };

    const tick = (ts: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(tick);
      if (!inViewRef.current || !renderer) return;

      const dt = Math.min(0.05, Math.max(0.008, (ts - lastTs) / 1000));
      lastTs = ts;

      // Auto-spin (~12 deg/sec) when idle > 3.5s
      if (!reducedMotion && !isDraggingRef.current && ts - lastInteractAtRef.current > 3500) {
        targetYawRef.current += ((12 * Math.PI) / 180) * dt;
      }

      if (!isDraggingRef.current) {
        targetYawRef.current += yawVelRef.current * dt;
        yawVelRef.current *= Math.pow(0.88, dt * 60);
      }

      yawRef.current += (targetYawRef.current - yawRef.current) * Math.min(1, dt * 9.5);
      pitchRef.current += (targetPitchRef.current - pitchRef.current) * Math.min(1, dt * 9.5);

      rig.root.rotation.y = yawRef.current;
      rig.root.rotation.x = pitchRef.current;

      // Breathing + cute 1-voxel chest puff during COO!
      const breathe = reducedMotion ? 0 : Math.sin(ts * 0.0028) * 0.014;
      let puff = 0;
      if (chestPuffRef.current > 0.005) {
        chestPuffRef.current *= Math.pow(0.9, dt * 60);
        puff = Math.sin(chestPuffRef.current * Math.PI) * 0.055;
      }
      rig.torsoMesh.scale.set(
        1 + breathe * 0.4 + puff * 0.7,
        1 + breathe + puff * 0.45,
        1 + breathe * 0.4 + puff
      );

      // Cute micro head-bob during COO!
      if (headBobRef.current > 0.005) {
        headBobRef.current *= Math.pow(0.88, dt * 60);
        const bobWave = Math.sin(headBobRef.current * Math.PI * 3.0) * headBobRef.current;
        rig.headGroup.rotation.x = bobWave * 0.28;
        rig.headGroup.position.z = 0.27 + Math.abs(bobWave) * 0.055;
      } else {
        rig.headGroup.rotation.x = 0;
        rig.headGroup.position.z = 0.27;
      }

      // Articulated 2-beat wing-flap ("拍一拍翼") over 0.75s + 2-voxel mini-hop + 2 golden sparkles!
      if (flapElapsedRef.current >= 0) {
        if (!flapHoldPeakRef.current) {
          flapElapsedRef.current += dt;
        }
        const dur = 0.75;
        const u = Math.min(1, flapElapsedRef.current / dur);
        // Snappy 2-beat lift wave peaking at ~74° (1.28 rad) outward & upward with wide wing fan!
        const beatWave = Math.pow(Math.abs(Math.sin(u * Math.PI * 2.0)), 0.72);
        const liftRad = beatWave * 1.28;
        const fanOutY = beatWave * 0.42;
        const spanStretch = 1 + beatWave * 0.34;
        const hopY = Math.sin(u * Math.PI) * 0.16; // joyful 2-voxel mini-hop off cyan scanline!

        rig.wingLeftPivot.rotation.set(0.18 * beatWave, -fanOutY, -liftRad);
        rig.wingRightPivot.rotation.set(0.18 * beatWave, fanOutY, liftRad);
        rig.wingLeftPivot.scale.set(spanStretch, 1 + beatWave * 0.14, 1);
        rig.wingRightPivot.scale.set(spanStretch, 1 + beatWave * 0.14, 1);
        rig.bodyGroup.position.y = hopY;

        // Show 2 tiny golden pixel sparkles above raised wingtips during flap!
        rig.flapSparkleMat.opacity = beatWave * 0.98;
        const spAttr = rig.flapSparklePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const spSpread = 0.72 + beatWave * 0.44;
        const spY = 1.04 + beatWave * 0.42;
        spAttr.setXYZ(0, -spSpread, spY, 0.1);
        spAttr.setXYZ(1, spSpread, spY, 0.1);
        spAttr.needsUpdate = true;

        if (!flapHoldPeakRef.current && flapElapsedRef.current >= dur) {
          flapElapsedRef.current = -1;
          rig.wingLeftPivot.rotation.set(0, 0, 0);
          rig.wingRightPivot.rotation.set(0, 0, 0);
          rig.wingLeftPivot.scale.set(1, 1, 1);
          rig.wingRightPivot.scale.set(1, 1, 1);
          rig.bodyGroup.position.y = 0;
          rig.flapSparkleMat.opacity = 0;
        }
      } else {
        rig.wingLeftPivot.rotation.set(0, 0, 0);
        rig.wingRightPivot.rotation.set(0, 0, 0);
        rig.wingLeftPivot.scale.set(1, 1, 1);
        rig.wingRightPivot.scale.set(1, 1, 1);
        rig.bodyGroup.position.y = 0;
        rig.flapSparkleMat.opacity = 0;
      }

      rig.neckUniforms.uTime.value = ts * 0.001;
      rig.scanRingMat.opacity = 0.78 + Math.sin(ts * 0.004) * 0.18;

      if (!reducedMotion) {
        const posAttr = rig.moteGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rig.moteSeeds.length; i++) {
          const m = rig.moteSeeds[i];
          const a = m.angle + ts * 0.00022 * m.speed;
          posAttr.setXYZ(
            i,
            Math.cos(a) * m.radius,
            m.baseY + Math.sin(ts * 0.0014 * m.speed + i) * 0.07,
            Math.sin(a) * m.radius
          );
        }
        posAttr.needsUpdate = true;
      }

      // Pass 1: Render 3D scene to crisp 240x180 pixelated RenderTarget
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, camera);

      if (!reportedDrawCalls) {
        reportedDrawCalls = true;
        setDrawCallsCount(renderer.info.render.calls);
      }

      // Pass 2: Blit pixelated RenderTarget to display canvas
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(blitScene, blitCam);

      // Pass 3: Project 3D anchors & draw delicate small Cantonese leader labels
      if (stageRef.current) {
        renderHud(stageRef.current.clientWidth, stageRef.current.clientHeight);
      }

      if (ts - lastYawReportTs > 220) {
        lastYawReportTs = ts;
        const deg = ((Math.round((yawRef.current * 180) / Math.PI) % 360) + 360) % 360;
        setDisplayYawDeg(deg);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      delete window.__PIGEON_360_SET_ANGLE__;
      delete window.__PIGEON_360_TAP_COO__;
      delete window.__PIGEON_360_TRIGGER_FLAP__;
      if (cooTimerRef.current) window.clearTimeout(cooTimerRef.current);
      if (flapBadgeTimerRef.current) window.clearTimeout(flapBadgeTimerRef.current);

      rt.dispose();
      blitQuad.geometry.dispose();
      blitMat.dispose();
      rig.dispose();
      if (renderer) {
        renderer.dispose();
        if (dom.parentNode === host) host.removeChild(dom);
      }
    };
  }, [reducedMotion, triggerCooReaction, triggerWingFlap]);

  // Smooth 360° horizontal drag + single-tap COO! + double-tap wing-flap!
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    lastInteractAtRef.current = performance.now();
    dragStartRef.current = { x: e.clientX, y: e.clientY, moved: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    dragStartRef.current.x = e.clientX;
    dragStartRef.current.y = e.clientY;
    dragStartRef.current.moved += Math.hypot(dx, dy);

    targetYawRef.current += dx * 0.0115;
    yawVelRef.current = dx * 0.095;
    const nextPitch = targetPitchRef.current + dy * 0.0045;
    const minP = (-14 * Math.PI) / 180;
    const maxP = (16 * Math.PI) / 180;
    targetPitchRef.current = Math.max(minP, Math.min(maxP, nextPitch));
    lastInteractAtRef.current = performance.now();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    lastInteractAtRef.current = performance.now();
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (dragStartRef.current.moved < 7) {
      const now = performance.now();
      if (now - lastTapTsRef.current < 340) {
        // Double-tap -> playful 2-beat wing-flap!
        lastTapTsRef.current = 0;
        triggerWingFlap(false, true);
      } else {
        lastTapTsRef.current = now;
        triggerCooReaction(false);
      }
    }
  };

  return (
    <section
      id="pigeon-anatomy-360"
      ref={sectionRef}
      className="pigeon-360-section"
      aria-label="360 度 3D 像素香港原鴿外觀互動掃描"
    >
      <div className="container">
        <div className="pigeon-360-shell">
          <header className="pigeon-360-intro">
            <p className="exif-caption">360° HI-BIT 3D SPECIMEN · 互動外觀掃描</p>
            <h3 className="section-subtitle">轉一轉 360°，細看原鴿全身嘅可愛細節</h3>
          </header>

          {/* Strict 4:3 Hi-Bit Blueprint Stage (ZERO backdrop-filter over WebGL!) */}
          <div
            ref={stageRef}
            id="pigeon-360-stage"
            className="pigeon-360-stage"
            data-yaw-deg={displayYawDeg}
            data-draw-calls={drawCallsCount}
            data-coo-count={cooPopKey}
            data-flapping={isFlapping ? 'true' : 'false'}
            role="application"
            aria-label="360 度可拖拉旋轉的 3D 像素原鴿模型，輕點聽咕咕聲、雙擊拍拍翼"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => {
              isDraggingRef.current = false;
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="pigeon-360-top-label" aria-hidden="true">
              360° 原鴿外觀掃描 · 拖拉轉動
            </div>

            {!webglFailed ? (
              <div ref={webglHostRef} className="pigeon-360-webgl" />
            ) : (
              <div className="pigeon-360-fallback">
                <img src="/layers/pet-pigeon-idle.webp" alt="香港原鴿外觀" draggable={false} />
              </div>
            )}

            <canvas ref={hudCanvasRef} className="pigeon-360-hud" aria-hidden="true" />

            {/* FIX 6: Authentic Hi-Bit Amber "COO!" (with thin amber top rule) + Coral-Pink Pixel "♥" */}
            {showCooPop && (
              <div key={cooPopKey} id="pigeon-360-coo-pop" className="pigeon-360-coo-pop" aria-live="polite">
                <span className="pigeon-360-coo-badge">
                  <span className="pigeon-360-coo-rule" aria-hidden="true" />
                  <span className="pigeon-360-coo-text">COO!</span>
                </span>
                <span className="pigeon-360-coo-heart" aria-hidden="true">♥</span>
              </div>
            )}
          </div>

          {/* Compact Cantonese Feature Pills + discreet "拍拍翼" action pill neatly tucked below 4:3 frame */}
          <div className="pigeon-360-pills" role="group" aria-label="快速檢視原鴿外觀特徵與互動">
            {ANCHORS.map((anchor) => (
              <button
                key={anchor.id}
                id={`pigeon-360-pill-${anchor.id}`}
                type="button"
                className={`pigeon-360-pill ${activeAnchorId === anchor.id ? 'pigeon-360-pill--active' : ''}`}
                style={{ '--dot-color': anchor.color } as React.CSSProperties}
                onClick={() => focusFeature(anchor)}
              >
                <span className="pigeon-360-pill__dot" aria-hidden="true" />
                <span>{anchor.label}</span>
              </button>
            ))}
            <button
              id="pigeon-360-btn-flap"
              type="button"
              className={`pigeon-360-pill pigeon-360-pill--flap ${isFlapping ? 'pigeon-360-pill--active' : ''}`}
              style={{ '--dot-color': '#FACC15' } as React.CSSProperties}
              onClick={() => triggerWingFlap(false, true)}
            >
              <span className="pigeon-360-pill__dot" aria-hidden="true" />
              <span>拍拍翼</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
