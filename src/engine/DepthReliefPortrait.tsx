import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { LoupePointerState, OpticalFisheyeLoupe } from '../components/OpticalFisheyeLoupe';
import { Tilt4DVector } from '../hooks/useMobileTilt4D';

interface DepthReliefPortraitProps {
  imageSrc: string;
  depthSrc: string;
  alt: string;
  parallax: Tilt4DVector;
  reducedMotion: boolean;
  active: boolean;
  aspectRatio?: string;
  loupeEnabled?: boolean;
  loupeExif?: string;
  loupeBiologyNote?: string;
  onLoupeActiveChange?: (active: boolean) => void;
  className?: string;
}

/**
 * AI Depth-Map 3D Volumetric Relief Shader (Three.js WebGL2 GLSL)
 * + FIX 6: Zero-Lag 60 FPS OpticalFisheyeLoupe mounted as an overflow:visible sibling
 *          overlay so touch magnifier floats 115px ABOVE finger even near the top edge!
 */
export const DepthReliefPortrait: React.FC<DepthReliefPortraitProps> = ({
  imageSrc,
  depthSrc,
  alt,
  parallax,
  reducedMotion,
  active,
  aspectRatio = '4 / 5',
  loupeEnabled = false,
  loupeExif = '85MM F/1.8 · MACRO FEATHER',
  loupeBiologyNote = '原生羽粉與虹彩微結構',
  onLoupeActiveChange,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const targetOffsetRef = useRef({ x: 0, y: 0 });
  const activeRef = useRef(active);
  const cachedRectRef = useRef<DOMRect | null>(null);

  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [loupeActive, setLoupeActive] = useState(false);
  const loupeActiveRef = useRef(false);

  // Mutable ref shared with OpticalFisheyeLoupe — ZERO React setState on pointermove/touchmove!
  const loupePointerRef = useRef<LoupePointerState>({
    hostW: 348,
    hostH: 435,
    targetX: 174,
    targetY: 210,
    isTouch: false,
    active: false,
  });

  activeRef.current = active;
  loupeActiveRef.current = loupeActive;
  loupePointerRef.current.active = loupeActive;

  useEffect(() => {
    onLoupeActiveChange?.(loupeActive);
  }, [loupeActive, onLoupeActiveChange]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const syncRect = () => {
      const r = el.getBoundingClientRect();
      cachedRectRef.current = r;
      loupePointerRef.current.hostW = Math.max(1, r.width);
      loupePointerRef.current.hostH = Math.max(1, r.height);
    };
    syncRect();
    const ro = new ResizeObserver(syncRect);
    ro.observe(el);
    window.addEventListener('resize', syncRect, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncRect);
    };
  }, []);

  useEffect(() => {
    if (!loupeActive) {
      targetOffsetRef.current = { x: parallax.x, y: parallax.y };
    }
  }, [parallax.x, parallax.y, loupeActive]);

  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap || reducedMotion) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
        depth: false,
        stencil: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const dom = renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    wrap.appendChild(dom);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 2;

    const loader = new THREE.TextureLoader();
    let imgTex: THREE.Texture | null = null;
    let depTex: THREE.Texture | null = null;

    // Silky, distortion-free volumetric relief (0.013 mobile / 0.011 desktop) with 22px Gaussian-smoothed depth maps
    const getDepthStrength = () => (window.innerWidth <= 768 ? 0.013 : 0.011);

    const uniforms = {
      uTexture: { value: null as THREE.Texture | null },
      uDepthMap: { value: null as THREE.Texture | null },
      uOffset: { value: new THREE.Vector2(0, 0) },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uImgAspect: { value: 1.0 },
      uStrength: { value: getDepthStrength() },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D uTexture;
        uniform sampler2D uDepthMap;
        uniform vec2 uOffset;
        uniform vec2 uResolution;
        uniform float uImgAspect;
        uniform float uStrength;

        vec2 coverUv(vec2 uv, float boxAspect, float imgAspect) {
          vec2 outUv = uv;
          if (boxAspect > imgAspect) {
            float scale = imgAspect / boxAspect;
            outUv.y = (uv.y - 0.5) * scale + 0.5;
          } else {
            float scale = boxAspect / imgAspect;
            outUv.x = (uv.x - 0.5) * scale + 0.5;
          }
          return outUv;
        }

        void main() {
          float boxAspect = uResolution.x / max(1.0, uResolution.y);
          vec2 baseUv = (coverUv(vUv, boxAspect, uImgAspect) - 0.5) / 1.04 + 0.5;

          float depth = texture2D(uDepthMap, clamp(baseUv, 0.002, 0.998)).r;
          vec2 clampedOffset = clamp(uOffset, -1.0, 1.0);
          vec2 finalUv = clamp(baseUv - clampedOffset * (depth - 0.48) * uStrength, 0.002, 0.998);

          vec4 color = texture2D(uTexture, finalUv);
          float reliefSpec = smoothstep(0.58, 0.98, depth) * length(clampedOffset) * 0.032;
          color.rgb += vec3(0.88, 0.96, 1.0) * reliefSpec;

          gl_FragColor = color;
        }
      `,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(mesh);

    let loadedCount = 0;
    const onLoaded = () => {
      loadedCount++;
      if (loadedCount === 2 && !disposed) {
        setWebglReady(true);
      }
    };

    imgTex = loader.load(
      imageSrc,
      (tex) => {
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.colorSpace = THREE.SRGBColorSpace;
        const img = tex.image as HTMLImageElement;
        if (img && img.naturalWidth && img.naturalHeight) {
          uniforms.uImgAspect.value = img.naturalWidth / img.naturalHeight;
        }
        uniforms.uTexture.value = tex;
        onLoaded();
      },
      undefined,
      () => setWebglFailed(true)
    );

    depTex = loader.load(
      depthSrc,
      (tex) => {
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        uniforms.uDepthMap.value = tex;
        onLoaded();
      },
      undefined,
      () => setWebglFailed(true)
    );

    const handleResize = () => {
      if (!renderer || !wrap) return;
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setSize(w, h, false);
      uniforms.uResolution.value.set(w, h);
      uniforms.uStrength.value = getDepthStrength();
    };
    handleResize();

    const ro = new ResizeObserver(handleResize);
    ro.observe(wrap);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    dom.addEventListener('webglcontextlost', onContextLost);

    const cur = { x: 0, y: 0 };
    const loop = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(loop);
      if (!activeRef.current || !renderer || !uniforms.uTexture.value || !uniforms.uDepthMap.value) {
        return;
      }
      cur.x += (targetOffsetRef.current.x - cur.x) * 0.16;
      cur.y += (targetOffsetRef.current.y - cur.y) * 0.16;
      uniforms.uOffset.value.set(cur.x, cur.y);
      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('webglcontextlost', onContextLost);
      imgTex?.dispose();
      depTex?.dispose();
      mesh.geometry.dispose();
      material.dispose();
      if (renderer) {
        renderer.dispose();
        if (dom.parentNode === wrap) wrap.removeChild(dom);
      }
    };
  }, [imageSrc, depthSrc, reducedMotion]);

  // Cache rect ONLY on pointerenter / pointerdown (NEVER inside pointermove!)
  const refreshCachedRect = useCallback(() => {
    const el = hostRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    cachedRectRef.current = r;
    loupePointerRef.current.hostW = Math.max(1, r.width);
    loupePointerRef.current.hostH = Math.max(1, r.height);
    return r;
  }, []);

  const updatePointerRefOnly = useCallback((clientX: number, clientY: number, isTouch: boolean) => {
    const rect = cachedRectRef.current || refreshCachedRect();
    if (!rect) return;
    const px = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const py = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const rx = px / Math.max(1, rect.width);
    const ry = py / Math.max(1, rect.height);

    targetOffsetRef.current = { x: (rx - 0.5) * 2.0, y: (ry - 0.5) * -2.0 };
    loupePointerRef.current.hostW = Math.max(1, rect.width);
    loupePointerRef.current.hostH = Math.max(1, rect.height);
    loupePointerRef.current.targetX = px;
    loupePointerRef.current.targetY = py;
    loupePointerRef.current.isTouch = isTouch;
  }, [refreshCachedRect]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    refreshCachedRect();
    const isTouch = e.pointerType !== 'mouse';
    updatePointerRefOnly(e.clientX, e.clientY, isTouch);
    if (loupeEnabled && !isTouch) {
      setLoupeActive(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType !== 'mouse';
    updatePointerRefOnly(e.clientX, e.clientY, isTouch);
    if (loupeEnabled && !isTouch && !loupeActiveRef.current) {
      setLoupeActive(true);
    }
  };

  const handlePointerLeave = () => {
    if (loupeActiveRef.current) setLoupeActive(false);
    targetOffsetRef.current = { x: parallax.x, y: parallax.y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!loupeEnabled) return;
    refreshCachedRect();
    const isTouch = e.pointerType !== 'mouse';
    updatePointerRefOnly(e.clientX, e.clientY, isTouch);
    if (isTouch) {
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Synthetic or transient pointer IDs do not support capture
      }
      setLoupeActive(true);
    } else {
      setLoupeActive((v) => !v);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') {
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore if pointer was not captured
      }
      setLoupeActive(false);
    }
  };

  const sheenX = 50 + parallax.x * 42;
  const sheenY = 42 + parallax.y * 38;
  const apply3dCardTilt = !reducedMotion && !loupeActive;
  const cardTransform = apply3dCardTilt
    ? `perspective(1000px) rotateY(${parallax.rotY.toFixed(2)}deg) rotateX(${parallax.rotX.toFixed(2)}deg)`
    : 'none';

  return (
    <div className={`tilt3d-shell ${loupeEnabled ? 'tilt3d-shell--loupe-host' : ''}`}>
      <div
        ref={hostRef}
        className={`depth-relief-stage ${loupeEnabled ? 'depth-relief-stage--loupe' : ''} ${loupeActive ? 'depth-relief-stage--loupe-open' : ''} ${className}`}
        data-tilt-x={parallax.x.toFixed(3)}
        data-tilt-y={parallax.y.toFixed(3)}
        data-rot-y={apply3dCardTilt ? parallax.rotY.toFixed(2) : '0'}
        data-rot-x={apply3dCardTilt ? parallax.rotX.toFixed(2) : '0'}
        style={{
          aspectRatio,
          transform: cardTransform,
        }}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
      >
        <img
          src={imageSrc}
          alt={alt}
          draggable={false}
          className={`depth-relief-fallback ${webglReady && !webglFailed && !reducedMotion ? 'depth-relief-fallback--hidden' : ''}`}
          loading="lazy"
          decoding="async"
          style={{
            transform: reducedMotion
              ? 'none'
              : `translate3d(${(parallax.fgX * 0.45).toFixed(1)}px, ${(parallax.fgY * 0.45).toFixed(1)}px, 0) scale(1.12)`,
          }}
        />

        {!reducedMotion && !webglFailed && (
          <div ref={canvasWrapRef} className="depth-relief-canvas" aria-hidden="true" />
        )}

        {!reducedMotion && (
          <div
            className="tilt3d-sheen"
            aria-hidden="true"
            style={
              {
                '--sheen-x': `${sheenX.toFixed(1)}%`,
                '--sheen-y': `${sheenY.toFixed(1)}%`,
              } as React.CSSProperties
            }
          />
        )}

        {loupeEnabled && (
          <span className="loupe-idle-pill" aria-hidden="true">
            {loupeActive ? '2.0× 魚眼微距鏡' : '懸停／長按・2.0× 魚眼微距鏡'}
          </span>
        )}
      </div>

      {/* FIX 6: Sibling overflow:visible loupe layer so touch lens floats cleanly 115px ABOVE finger even past top border! */}
      {loupeEnabled && (
        <OpticalFisheyeLoupe
          active={loupeActive}
          imageSrc={imageSrc}
          pointerRef={loupePointerRef}
          loupeExif={loupeExif}
          loupeBiologyNote={loupeBiologyNote}
          zoom={2.0}
        />
      )}
    </div>
  );
};
