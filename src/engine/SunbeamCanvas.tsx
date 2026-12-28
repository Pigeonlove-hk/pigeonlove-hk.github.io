import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface SunbeamCanvasProps {
  variant: 'morning' | 'sunset';
  active: boolean;
  reducedMotion: boolean;
  scrollProgress?: number;
  scrollVelocity?: number;
  className?: string;
}

/**
 * UPGRADE 3: Scroll-Velocity Kinetic Atmosphere & Palette Morphing (Three.js WebGL2)
 * - Feeds `lenis.velocity` into golden dust-mote momentum & gentle volumetric sunbeam intensity.
 * - Settles calmly when the user pauses to read.
 * - Pure JS/GLSL (zero WASM, zero eval, DPR capped at 1.5, automatic CSS fallback).
 */
export const SunbeamCanvas: React.FC<SunbeamCanvasProps> = ({
  variant,
  active,
  reducedMotion,
  scrollProgress = 0,
  scrollVelocity = 0,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(scrollProgress);
  const velocityRef = useRef(scrollVelocity);
  const activeRef = useRef(active);
  const [webglFailed, setWebglFailed] = useState(false);

  progressRef.current = scrollProgress;
  velocityRef.current = scrollVelocity;
  activeRef.current = active;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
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

    const domElement = renderer.domElement;
    domElement.style.width = '100%';
    domElement.style.height = '100%';
    domElement.style.display = 'block';
    domElement.style.pointerEvents = 'none';
    container.appendChild(domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 2;

    const beamUniforms = {
      uTime: { value: 0 },
      uProgress: { value: progressRef.current },
      uVelocity: { value: 0 },
      uColorA: {
        value:
          variant === 'sunset'
            ? new THREE.Color('#F5B971')
            : new THREE.Color('#E2F1FA'),
      },
      uColorB: {
        value:
          variant === 'sunset'
            ? new THREE.Color('#F59E0B')
            : new THREE.Color('#2DD4BF'),
      },
      uIntensity: { value: variant === 'sunset' ? 0.34 : 0.2 },
    };

    const beamMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: beamUniforms,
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
        uniform float uTime;
        uniform float uProgress;
        uniform float uVelocity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uIntensity;

        void main() {
          vec2 origin = vec2(0.68 - uProgress * 0.14, 0.82);
          vec2 delta = vUv - origin;
          float angle = atan(delta.y, delta.x);
          float dist = length(delta);

          float kineticBoost = clamp(abs(uVelocity) * 0.015, 0.0, 0.18);
          float rays = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 0.32 + uProgress * 2.1);
          float fineRays = 0.5 + 0.5 * sin(angle * 15.0 - uTime * 0.2);
          float beam = pow(rays * 0.65 + fineRays * 0.35, 2.2);

          float falloff = smoothstep(1.35, 0.08, dist);
          float alpha = beam * falloff * (uIntensity + kineticBoost);

          float grain = fract(sin(dot(vUv * 240.0 + uTime * 0.5, vec2(12.9898, 78.233))) * 43758.5453);
          // Smooth ambient palette morph across scroll progress
          vec3 col = mix(uColorA, uColorB, clamp(dist * 0.72 + uProgress * 0.25, 0.0, 1.0));
          col += (grain - 0.5) * 0.028;

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const beamMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), beamMaterial);
    scene.add(beamMesh);

    const particleCount = variant === 'sunset' ? 48 : 56;
    const positions = new Float32Array(particleCount * 3);
    const seeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 2.1;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 2.1;
      positions[i * 3 + 2] = 0;
      seeds[i] = Math.random() * Math.PI * 2;
    }

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    const moteUniforms = {
      uTime: { value: 0 },
      uDrift: { value: 0 },
      uVelocity: { value: 0 },
      uColor: {
        value:
          variant === 'sunset'
            ? new THREE.Color('#FFD79A')
            : new THREE.Color('#FFF1D2'),
      },
      uPointScale: { value: dpr * (variant === 'sunset' ? 5.2 : 4.6) },
    };

    const moteMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: moteUniforms,
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform float uDrift;
        uniform float uVelocity;
        uniform float uPointScale;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.28 + aSeed) * 0.06;
          p.y = mod(p.y + uTime * 0.03 + uDrift + 1.05, 2.1) - 1.05;
          float speedGlow = clamp(abs(uVelocity) * 0.015, 0.0, 0.25);
          vAlpha = 0.26 + speedGlow + 0.40 * (0.5 + 0.5 * sin(uTime * 0.85 + aSeed * 2.1));
          gl_Position = vec4(p.xy, 0.0, 1.0);
          gl_PointSize = uPointScale * (0.65 + 0.52 * sin(aSeed + uTime * 0.5) + speedGlow);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          float soft = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(uColor, soft * vAlpha * 0.65);
        }
      `,
    });

    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    const handleResize = () => {
      if (!renderer || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h, false);
    };
    handleResize();

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    domElement.addEventListener('webglcontextlost', handleContextLost);

    const clock = new THREE.Clock();
    let smoothVel = 0;
    let driftAccum = 0;

    const renderLoop = () => {
      if (disposed) return;
      frameId = window.requestAnimationFrame(renderLoop);
      if (!activeRef.current || !renderer) return;

      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      smoothVel += (velocityRef.current - smoothVel) * 0.08;
      driftAccum += smoothVel * dt * 0.012;

      beamUniforms.uTime.value = t;
      beamUniforms.uProgress.value = progressRef.current;
      beamUniforms.uVelocity.value = smoothVel;
      moteUniforms.uTime.value = t;
      moteUniforms.uDrift.value = driftAccum;
      moteUniforms.uVelocity.value = smoothVel;
      renderer.render(scene, camera);
    };

    frameId = window.requestAnimationFrame(renderLoop);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      domElement.removeEventListener('webglcontextlost', handleContextLost);
      beamMesh.geometry.dispose();
      beamMaterial.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      if (renderer) {
        renderer.dispose();
        if (domElement.parentNode === container) {
          container.removeChild(domElement);
        }
      }
    };
  }, [variant, reducedMotion]);

  if (webglFailed || reducedMotion) {
    return (
      <div
        className={`sunbeam-css-fallback sunbeam-css-fallback--${variant} ${className}`}
        aria-hidden="true"
      />
    );
  }

  return <div ref={containerRef} className={`sunbeam-canvas-host ${className}`} aria-hidden="true" />;
};
