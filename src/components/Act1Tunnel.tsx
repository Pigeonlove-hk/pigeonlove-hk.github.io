import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ACT1_BEATS } from '../data/editorialData';
import { SunbeamCanvas } from '../engine/SunbeamCanvas';
import { Tilt4DVector } from '../hooks/useMobileTilt4D';
import { useSceneVisibility } from '../hooks/useSceneVisibility';
import { pigeonAudio } from '../audio/pigeonAudio';
import { CliffPagePeel } from './CliffPagePeel';

gsap.registerPlugin(ScrollTrigger);

interface Act1TunnelProps {
  parallax: Tilt4DVector;
  scrollVelocity: number;
  reducedMotion: boolean;
  screenshotMode: boolean;
  curtainLocked?: boolean;
  onBeat0Ready: () => void;
}

export const Act1Tunnel: React.FC<Act1TunnelProps> = ({
  parallax,
  scrollVelocity,
  reducedMotion,
  screenshotMode,
  curtainLocked = false,
  onBeat0Ready,
}) => {
  const tunnelWrapRef = useRef<HTMLDivElement | null>(null);
  const [tunnelProgress, setTunnelProgress] = useState(0);
  const wingPlayedRef = useRef(false);
  const crosswalkCooPlayedRef = useRef(false);

  const { ref: tunnelVisRef, visible: tunnelVisible } = useSceneVisibility<HTMLElement>(
    screenshotMode,
    '35% 0px 35% 0px',
    true
  );
  const { ref: beat1Ref, visible: beat1Visible } = useSceneVisibility<HTMLElement>(
    screenshotMode,
    '35% 0px 35% 0px',
    true
  );
  const { ref: beat2Ref, visible: beat2Visible } = useSceneVisibility<HTMLElement>(
    screenshotMode,
    '80% 0px 80% 0px',
    true
  );
  const { ref: beat3Ref, visible: beat3Visible } = useSceneVisibility<HTMLElement>(
    screenshotMode,
    '50% 0px 50% 0px',
    true
  );

  const [crosswalkProgress, setCrosswalkProgress] = useState(0.32);
  const [beat2Progress, setBeat2Progress] = useState(0.5);
  const [beat3Progress, setBeat3Progress] = useState(0.5);

  useEffect(() => {
    if (reducedMotion || !tunnelWrapRef.current) return;

    const trigger = ScrollTrigger.create({
      trigger: tunnelWrapRef.current,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        setTunnelProgress(p);
        if (p > 0.18 && p < 0.72 && !wingPlayedRef.current) {
          wingPlayedRef.current = true;
          pigeonAudio.playWingFlight(-0.35, 0.35);
        } else if (p < 0.05 || p > 0.92) {
          wingPlayedRef.current = false;
        }
      },
    });

    return () => trigger.kill();
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;
    const triggers: ScrollTrigger[] = [];

    if (beat1Ref.current) {
      triggers.push(
        ScrollTrigger.create({
          trigger: beat1Ref.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            const prog = self.progress;
            setCrosswalkProgress(prog);
            if (prog > 0.24 && prog < 0.68 && !crosswalkCooPlayedRef.current) {
              crosswalkCooPlayedRef.current = true;
              pigeonAudio.playRockPigeonCoo((prog - 0.5) * 0.9);
            } else if (prog < 0.05 || prog > 0.95) {
              crosswalkCooPlayedRef.current = false;
            }
          },
        })
      );
    }
    if (beat2Ref.current) {
      triggers.push(
        ScrollTrigger.create({
          trigger: beat2Ref.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => setBeat2Progress(self.progress),
        })
      );
    }
    if (beat3Ref.current) {
      triggers.push(
        ScrollTrigger.create({
          trigger: beat3Ref.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => setBeat3Progress(self.progress),
        })
      );
    }

    return () => triggers.forEach((t) => t.kill());
  }, [reducedMotion, beat1Ref, beat2Ref, beat3Ref]);

  // Dramatic 4D spatial depth + damped-spring mobile horizontal tilt
  const p = reducedMotion ? 0.16 : tunnelProgress;
  const fgX = reducedMotion ? 0 : parallax.fgX;
  const fgY = reducedMotion ? 0 : parallax.fgY;
  const midX = reducedMotion ? 0 : parallax.midX;
  const midY = reducedMotion ? 0 : parallax.midY;
  const bgX = reducedMotion ? 0 : parallax.bgX;
  const bgY = reducedMotion ? 0 : parallax.bgY;

  // Pure 2D GPU-accelerated parallax (Z strictly 0 on every Hero layer -> ZERO mobile tile culling / white flicker!)
  const farScale = 1.04 + p * 0.14;
  const farY = p * -18;
  const sideScale = 1.02 + p * 0.24;
  const sidePush = p * 22;

  const birdScale = 0.88 + Math.sin(p * Math.PI) * 0.3;
  const birdY = 36 - p * 185;
  const birdBank = Math.sin(p * Math.PI * 2) * 5 + parallax.x * 6;
  const headlineOpacity = reducedMotion ? 1 : Math.max(0.22, Math.min(1, 1 - (p - 0.68) / 0.34));
  const headlineScale = reducedMotion ? 1 : 1 + p * 0.06;

  // Second same-size dark silhouette flying pigeon sweeping bottom-left -> top-right (flat 2D GPU)
  const silT = reducedMotion ? 0.42 : p;
  const silXvw = -15 + silT * 125;
  const silYvh = 95 - silT * 110;
  const silScale = 0.84 + Math.sin(silT * Math.PI) * 0.28;
  const silBank = -12 + silT * 20 + parallax.x * 5;

  // Two-legged Crosswalk Pigeon walking LEFT -> RIGHT (exact approved travel path & speed UNCHANGED!)
  const cwP = reducedMotion ? 0.42 : crosswalkProgress;
  const walkLeftPct = 10 + cwP * 60;
  const crosswalkStageWidth =
    beat1Ref.current?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1024);
  const crosswalkTravelPx = ((walkLeftPct - 10) / 100) * crosswalkStageWidth;
  const crosswalkWalkFrame = reducedMotion ? 0 : Math.floor(Math.abs(crosswalkTravelPx) / 26) % 4;
  const gaitPhase = cwP * Math.PI * 12;
  const headBobY = reducedMotion ? 0 : Math.abs(Math.sin(gaitPhase)) * -5.2;
  const gaitTilt = reducedMotion ? 0 : Math.sin(gaitPhase) * 2.1;
  const gaitBobX = reducedMotion ? 0 : Math.sin(gaitPhase) * 2.6;
  const commuterShiftX = reducedMotion ? 0 : (cwP - 0.5) * -32;

  // Scene B: Overhead Wire Silhouette Pigeons (beat3)
  const b3 = reducedMotion ? 0.5 : beat3Progress;
  const wiresBgY = (b3 - 0.5) * -120;
  const wiresBgX = (b3 - 0.5) * -24 + bgX;
  const wiresMidY = (b3 - 0.5) * 175;
  const wiresMidX = Math.sin(b3 * Math.PI * 3) * 16 + fgX;
  const wiresMidScale = 1.18 + b3 * 0.14;
  // Bold near-plane soaring silhouette bird sweeping across the overhead sky!
  const wireBirdX = -10 + b3 * 116;
  const wireBirdY = 52 - b3 * 44;
  const wireBirdScale = 0.72 + Math.sin(b3 * Math.PI) * 0.42;

  const crosswalkBeat = ACT1_BEATS[0];
  const lampsBeat = ACT1_BEATS[1];
  const wiresBeat = ACT1_BEATS[2];

  // Scroll-velocity elastic 3D pitch (applied ONLY below Crosswalk; never in Hero!)
  const kineticPitch = reducedMotion ? 0 : Math.max(-2.0, Math.min(2.0, scrollVelocity * 0.085));

  return (
    <section id="act-1" className="act-section act-1" aria-label="香港石屎海崖與街頭飛行隧道">
      {/* Opening Hero: Pure Flat 2D GPU Parallax (Z=0 everywhere, full-bleed 124% base plate, ZERO flicker!) */}
      <div
        ref={(node) => {
          tunnelWrapRef.current = node;
          tunnelVisRef.current = node;
        }}
        className={`tunnel-scroll-track ${reducedMotion ? 'tunnel-scroll-track--static' : ''}`}
      >
        <div className={`tunnel-stage tunnel-stage--flat2d ${curtainLocked && !reducedMotion ? 'tunnel-stage--curtain-held' : ''}`}>
          {/* z=1 Full-bleed continuous Hero base background (inset: -12%, 124% x 124%, opacity: 1, Z=0) */}
          <div
            className="tunnel-layer tunnel-layer--far"
            style={{
              transform: `translate3d(${bgX.toFixed(1)}px, ${(farY + bgY).toFixed(1)}px, 0) scale(${farScale.toFixed(3)})`,
            }}
          >
            <img
              src="/layers/act1-hk-canyon-clean.webp"
              alt="清涼香港晨霧街峽與停在街燈上眺望維港的三隻原鴿"
              className="cover-media cover-media--canyon"
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              onLoad={onBeat0Ready}
              onError={onBeat0Ready}
            />
          </div>

          {/* z=2 Corridor flanking street/banyan layers (flat 2D translate3d Z=0) */}
          <div
            className="tunnel-layer tunnel-layer--side tunnel-layer--left"
            style={{
              transform: `translate3d(calc(${(-sidePush).toFixed(2)}% + ${midX.toFixed(1)}px), ${midY.toFixed(1)}px, 0) scale(${sideScale.toFixed(3)})`,
            }}
          >
            <img
              src="/layers/tunnel-hk-street-trees-left.webp"
              alt=""
              aria-hidden="true"
              className="corridor-side-img"
              loading="eager"
              decoding="sync"
            />
          </div>

          <div
            className="tunnel-layer tunnel-layer--side tunnel-layer--right"
            style={{
              transform: `translate3d(calc(${sidePush.toFixed(2)}% + ${midX.toFixed(1)}px), ${midY.toFixed(1)}px, 0) scale(${sideScale.toFixed(3)})`,
            }}
          >
            <img
              src="/layers/tunnel-hk-street-trees-right.webp"
              alt=""
              aria-hidden="true"
              className="corridor-side-img"
              loading="eager"
              decoding="sync"
            />
          </div>

          {/* z=2 Three.js cool sky-light volumetric rays */}
          <SunbeamCanvas
            variant="morning"
            active={tunnelVisible}
            reducedMotion={reducedMotion}
            scrollProgress={p}
            scrollVelocity={scrollVelocity}
            className="tunnel-sunbeams"
          />

          {/* z=3 Soft feathered overcast sky scrim */}
          <div className="hero-radial-scrim" aria-hidden="true" />

          {/* z=4 Sandwiched Cinema Typography (flat 2D translate3d Z=0) */}
          <div
            className="hero-editorial-copy hero-editorial-copy--sandwich"
            style={{
              opacity: headlineOpacity,
              transform: `translate3d(calc(-50% + ${(midX * 0.45).toFixed(1)}px), 0, 0) scale(${headlineScale.toFixed(3)})`,
            }}
          >
            <p className="exif-caption">22.2855° N · 114.1577° E · HONG KONG DOCUMENTARY</p>
            <h1 className="hero-title">生活在同一天空下</h1>
            <p className="hero-subtitle">
              從五千年前的海岸懸崖，到今天維港兩岸的石屎森林——
              <br className="desktop-br" />
              停下五分鐘，重新看見每天與香港人擦肩而過的羽毛鄰居。
            </p>
            <div className="scroll-cue" aria-hidden="true">
              <span className="scroll-cue__line" />
              <span className="scroll-cue__text">向下捲動・隨翼穿越香港街頭</span>
            </div>
          </div>

          {/* z=5 Diagonal dark silhouette pigeon (flat 2D translate3d Z=0) */}
          <div
            id="hero-silhouette-pigeon"
            className="hero-silhouette-rig"
            data-sil-x={silXvw.toFixed(1)}
            data-sil-y={silYvh.toFixed(1)}
            style={{
              transform: `translate3d(calc(${silXvw.toFixed(2)}vw - 50% + ${(fgX * 0.85).toFixed(1)}px), calc(${silYvh.toFixed(2)}vh - 50% + ${(fgY * 0.85).toFixed(1)}px), 0) scale(${silScale.toFixed(3)}) rotate(${silBank.toFixed(1)}deg)`,
            }}
          >
            <img
              src="/layers/hero-silhouette-pigeon.webp"
              alt="由左下向右上斜飛掠過香港晨空的原鴿深色剪影"
              className="hero-silhouette-img"
              loading="eager"
              decoding="sync"
            />
          </div>

          {/* z=6 Cool-overcast relit foreground Rock Pigeon (flat 2D translate3d Z=0) */}
          <div
            className="tunnel-layer tunnel-layer--bird"
            style={{
              transform: `translate3d(${(fgX * 1.15).toFixed(1)}px, ${(birdY + fgY).toFixed(1)}px, 0) scale(${birdScale.toFixed(3)}) rotate(${birdBank.toFixed(2)}deg)`,
            }}
          >
            <img
              src="/layers/pigeon-flight-rear.webp"
              alt="配合香港陰涼晨光色溫、展翅向前引領視線穿越街峽的原鴿"
              className={`lead-bird-img ${reducedMotion ? '' : 'lead-bird-img--breathe'}`}
              loading="eager"
              decoding="sync"
            />
          </div>

          <div className="hero-bottom-vignette" aria-hidden="true" />
        </div>
      </div>

      {/* Crosswalk Beat (Two-Legged Pigeon + Coo Audio) — Flat 2D boundary, zero rotateX flicker */}
      <article
        ref={beat1Ref}
        className="doc-beat doc-beat--crosswalk"
        data-walk-progress={cwP.toFixed(3)}
        onClick={() => pigeonAudio.playRockPigeonCoo(0)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="doc-beat__media">
          <img
            src={crosswalkBeat.image}
            alt="香港黃白相間斑馬線與繁忙途人"
            draggable={false}
            className="cover-media cover-media--crosswalk"
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            style={{
              transform: reducedMotion
                ? 'none'
                : `translate3d(${(commuterShiftX + bgX).toFixed(1)}px, ${(bgY * 0.6).toFixed(1)}px, 0) scale(1.14)`,
            }}
          />

          <div className="soft-top-scrim" aria-hidden="true" />

          <div
            id="crosswalk-walking-pigeon"
            className="crosswalk-pigeon-rig"
            data-walk-frame={crosswalkWalkFrame}
            style={{
              left: `${walkLeftPct.toFixed(2)}%`,
              transform: `translate3d(${(gaitBobX + fgX * 0.45).toFixed(1)}px, ${headBobY.toFixed(1)}px, 0) rotate(${gaitTilt.toFixed(2)}deg)`,
              willChange: beat1Visible && !reducedMotion ? 'transform, left' : 'auto',
            }}
          >
            {[
              crosswalkBeat.pigeonCutout || '/layers/act1-crosswalk-pigeon-rgba.webp',
              '/layers/act1-crosswalk-pigeon-walk-2.webp',
              '/layers/act1-crosswalk-pigeon-walk-3.webp',
              '/layers/act1-crosswalk-pigeon-walk-4.webp',
            ].map((src, idx) => (
              <img
                key={src}
                src={src}
                alt={idx === 0 ? '雙腳邁步向右橫過香港斑馬線的原鴿' : ''}
                aria-hidden={idx !== 0}
                draggable={false}
                className={`crosswalk-pigeon-img ${idx === 0 ? 'crosswalk-pigeon-img--base' : 'crosswalk-pigeon-img--overlay'}`}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                style={{
                  opacity: crosswalkWalkFrame === idx ? 1 : 0,
                }}
              />
            ))}
          </div>
        </div>

        <div className="doc-beat__copy doc-beat__copy--top-safe">
          <p className="exif-caption">{crosswalkBeat.exif}</p>
          <p className="editorial-eyebrow">{crosswalkBeat.eyebrow}</p>
          <h2 className="editorial-heading">{crosswalkBeat.title}</h2>
          <p className="editorial-body">{crosswalkBeat.body}</p>
        </div>
      </article>

      {/* Unified Dual-Viewport "石屎城 ⇄ 祖先海崖" Glowing Paper Page-Peel (0.0px drift, Desktop 3:2 lock preserved) */}
      <CliffPagePeel
        beatRef={beat2Ref}
        beatVisible={beat2Visible}
        beatProgress={beat2Progress}
        parallax={parallax}
        kineticPitch={kineticPitch}
        reducedMotion={reducedMotion}
        exif={lampsBeat.exif}
        eyebrow={lampsBeat.eyebrow}
        title={lampsBeat.title}
        body={lampsBeat.body}
        alt={lampsBeat.alt}
      />

      {/* FIX 2 Scene #1: Overhead Wire Silhouette Pigeons (5x Opposing Z-Depth + Wind Sway + Bold Soaring Bird + Mobile Tilt) */}
      <article id="scene-overhead-wires" ref={beat3Ref} className="doc-beat doc-beat--split doc-beat--wires">
        <div
          className="split-stage split-stage--4d"
          style={{ visibility: beat3Visible ? 'visible' : 'hidden' }}
        >
          <img
            id="wires-bg-layer"
            src={wiresBeat.bgImage}
            alt=""
            aria-hidden="true"
            className="split-stage__bg"
            loading="lazy"
            decoding="async"
            style={{
              transform: reducedMotion
                ? 'scale(1.06)'
                : `translate3d(${wiresBgX.toFixed(1)}px, ${(wiresBgY + bgY).toFixed(1)}px, 0) scale(1.28)`,
              willChange: beat3Visible && !reducedMotion ? 'transform' : 'auto',
            }}
          />
          <img
            id="wires-mid-layer"
            src={wiresBeat.midImage}
            alt={wiresBeat.alt}
            className="split-stage__mid"
            loading="lazy"
            decoding="async"
            style={{
              transform: reducedMotion
                ? 'scale(1.03)'
                : `translate3d(${wiresMidX.toFixed(1)}px, ${(wiresMidY + fgY).toFixed(1)}px, 0) scale(${wiresMidScale.toFixed(3)})`,
              willChange: beat3Visible && !reducedMotion ? 'transform' : 'auto',
            }}
          />
          {/* Bold near-plane soaring silhouette bird sweeping across the skyscraper sky */}
          <div
            id="wires-soar-bird"
            className="wires-soar-rig"
            style={{
              transform: reducedMotion
                ? 'translate3d(42vw, 24vh, 0) scale(0.85)'
                : `translate3d(calc(${wireBirdX.toFixed(2)}vw - 50% + ${(fgX * 1.3).toFixed(1)}px), calc(${wireBirdY.toFixed(2)}vh - 50% + ${(fgY * 1.1).toFixed(1)}px), 0) scale(${wireBirdScale.toFixed(3)}) rotate(${(-10 + b3 * 18).toFixed(1)}deg)`,
              willChange: beat3Visible && !reducedMotion ? 'transform' : 'auto',
            }}
          >
            <img
              src="/layers/hero-silhouette-pigeon.webp"
              alt=""
              aria-hidden="true"
              className="wires-soar-img"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="soft-bottom-scrim" aria-hidden="true" />
        </div>
        <div className="doc-beat__copy doc-beat__copy--overlay">
          <p className="exif-caption">{wiresBeat.exif}</p>
          <p className="editorial-eyebrow">{wiresBeat.eyebrow}</p>
          <h2 className="editorial-heading">{wiresBeat.title}</h2>
          <p className="editorial-body">{wiresBeat.body}</p>
        </div>
      </article>

      <div className="sky-glass-bridge" aria-hidden="true" />
    </section>
  );
};
