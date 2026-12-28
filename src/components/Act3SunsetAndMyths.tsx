import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { COEXISTENCE_PILLARS, MYTH_CARDS } from '../data/editorialData';
import { SunbeamCanvas } from '../engine/SunbeamCanvas';
import { Tilt4DVector } from '../hooks/useMobileTilt4D';
import { useSceneVisibility } from '../hooks/useSceneVisibility';
import { pigeonAudio } from '../audio/pigeonAudio';
import { scheduleScrollTriggerRefresh } from '../utils/scrollRefresh';

gsap.registerPlugin(ScrollTrigger);

interface Act3SunsetAndMythsProps {
  parallax: Tilt4DVector;
  scrollVelocity: number;
  reducedMotion: boolean;
  screenshotMode: boolean;
}

export const Act3SunsetAndMyths: React.FC<Act3SunsetAndMythsProps> = ({
  parallax,
  scrollVelocity,
  reducedMotion,
  screenshotMode,
}) => {
  const sunsetTrackRef = useRef<HTMLDivElement | null>(null);
  const parkStageRef = useRef<HTMLDivElement | null>(null);
  const { ref: sunsetVisRef, visible: sunsetVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '35% 0px 35% 0px',
    true
  );
  const { ref: mythsVisRef, visible: mythsVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '45% 0px 45% 0px',
    true
  );
  const { ref: parkVisRef, visible: parkVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '45% 0px 45% 0px',
    true
  );

  const [sunsetProgress, setSunsetProgress] = useState(0.32);
  const [parkProgress, setParkProgress] = useState(0.35);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [expandedPillars, setExpandedPillars] = useState<Record<string, boolean>>({});
  const flutterTriggeredRef = useRef(false);

  // Early Launch ScrollTrigger (start: 'top 95%', end: 'bottom 20%')
  useEffect(() => {
    if (reducedMotion || !sunsetTrackRef.current) return;

    const trigger = ScrollTrigger.create({
      trigger: sunsetTrackRef.current,
      start: 'top 95%',
      end: 'bottom 20%',
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        setSunsetProgress(p);
        if (p > 0.22 && p < 0.72 && !flutterTriggeredRef.current) {
          flutterTriggeredRef.current = true;
          pigeonAudio.playWingFlight(-0.78, 0.78);
        } else if (p < 0.05 || p > 0.94) {
          flutterTriggeredRef.current = false;
        }
      },
    });

    return () => trigger.kill();
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion || !parkStageRef.current) return;
    const trigger = ScrollTrigger.create({
      trigger: parkStageRef.current,
      start: 'top 95%',
      end: 'bottom 5%',
      scrub: true,
      onUpdate: (self) => setParkProgress(self.progress),
    });
    return () => trigger.kill();
  }, [reducedMotion]);

  const toggleCard = (id: string) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    scheduleScrollTriggerRefresh(180);
  };

  const togglePillar = (id: string) => {
    setExpandedPillars((prev) => ({ ...prev, [id]: !prev[id] }));
    scheduleScrollTriggerRefresh(180);
  };

  const t = reducedMotion ? 0.42 : sunsetProgress;
  const fgX = reducedMotion ? 0 : parallax.fgX;
  const fgY = reducedMotion ? 0 : parallax.fgY;
  const bgX = reducedMotion ? 0 : parallax.bgX;
  const bgY = reducedMotion ? 0 : parallax.bgY;
  const kineticPitch = reducedMotion ? 0 : Math.max(-2.0, Math.min(2.0, scrollVelocity * 0.08));

  // Part B #3: Subtle GPU-only warm sunlight breathing intensity responding to velocity & tilt
  const sunBreathOpacity = reducedMotion
    ? 0.22
    : Math.min(0.46, 0.22 + Math.min(0.16, Math.abs(scrollVelocity) * 0.006) + Math.abs(parallax.x) * 0.08);

  const farY = (t - 0.5) * -32;
  const nearY = (t - 0.5) * 90;
  const nearScale = 1.08 + t * 0.09;

  // Front-loaded smooth launch curve so by progress = 0.25-0.45 the bird soars boldly across open sunset sky
  const launchT = Math.pow(Math.max(0, Math.min(1, t)), 0.72);
  const omt = 1 - launchT;
  const flyX = omt * omt * 4 + 2 * omt * launchT * 46 + launchT * launchT * 96;
  const flyY = omt * omt * 64 + 2 * omt * launchT * 30 + launchT * launchT * 6;
  const flyScale = 0.78 + Math.sin(launchT * Math.PI) * 0.44 + launchT * 0.1;
  const flyBank = -12 + launchT * 20 + parallax.x * 6;

  // FIX 2: Kowloon Park Longer, Livelier Walk from Center (~44%) to Far Right (~88%) with ~2.5x Faster Stride!
  const pk = reducedMotion ? 0.35 : parkProgress;
  const parkBgX = reducedMotion ? 0 : bgX * 0.25;
  const parkBgY = reducedMotion ? 0 : bgY * 0.2;

  // Left strolling residents: locked strictly to plaza floor perspective (translateX = 0px!)
  const walkerScale = reducedMotion ? 1.0 : 1.0 + pk * 0.035;
  const walkerYpx = reducedMotion ? 0 : -pk * 6.0;

  // Background smaller pigeons: peacefully perched/pecking in place with gentle head-nods
  const midPigeonNodY = reducedMotion ? 0 : Math.sin(pk * Math.PI * 6) * -1.4;
  const midPigeonNodDeg = reducedMotion ? 0 : Math.sin(pk * Math.PI * 6) * 1.1;

  // Foreground right-facing pigeon: walks smoothly from center (left: 44%) -> far right (left: 88%), ~24 lively steps!
  const frontPigeonLeftPct = reducedMotion ? 60 : 44 + pk * 44;
  const strideStepIdx = reducedMotion ? 0 : Math.floor(pk * 24) % 2;
  const frontPigeonBobY = reducedMotion ? 0 : Math.abs(Math.sin(pk * Math.PI * 24)) * -3.4;
  const frontPigeonNodDeg = reducedMotion ? 0 : Math.sin(pk * Math.PI * 24) * 2.3;

  return (
    <section id="act-3" className="act-section act-3" aria-label="維港日落 4D 飛越、破除迷思與香港人道共存">
      {/* Sticky Multi-Layer 4D Victoria Harbour Sunset — ITEM 6 Strict Z-Index: Skyline(1) < FlyBird(5) < Scrim(8) < Copy(10) < Railing(12) */}
      <div
        ref={(node) => {
          sunsetTrackRef.current = node;
          sunsetVisRef.current = node;
        }}
        className={`sunset-scroll-track ${reducedMotion ? 'sunset-scroll-track--static' : ''}`}
      >
        <div
          className="sunset-stage"
          style={{ visibility: sunsetVisible ? 'visible' : 'hidden' }}
        >
          {/* z=1: Clean Golden Victoria Harbour & IFC Skyline */}
          <div
            className="sunset-layer sunset-layer--far"
            style={{
              transform: `translate3d(${bgX.toFixed(1)}px, ${(farY + bgY).toFixed(1)}px, 0) scale(1.16)`,
              willChange: sunsetVisible && !reducedMotion ? 'transform' : 'auto',
            }}
          >
            <img
              src="/layers/act3-sunset-skyline-far.webp"
              alt="金黃日落餘暉下的香港維多利亞港與中環天際線"
              className="cover-media cover-media--sunset"
              decoding="async"
            />
          </div>

          {/* z=2: Three.js Volumetric Warm Sunbeam + Kinetic Dust Motes */}
          <SunbeamCanvas
            variant="sunset"
            active={sunsetVisible}
            reducedMotion={reducedMotion}
            scrollProgress={t}
            scrollVelocity={scrollVelocity}
            className="sunset-sunbeams"
          />

          {/* Part B #3: GPU-only Atmospheric Warm Sunbeam Breathing */}
          <div
            className="sunbeam-breathe-overlay sunbeam-breathe-overlay--sunset"
            aria-hidden="true"
            style={{
              opacity: sunBreathOpacity,
              transform: `translate3d(${(parallax.x * 16).toFixed(1)}px, ${(parallax.y * 10).toFixed(1)}px, 0)`,
            }}
          />

          {/* z=5: Backlit Diagonal Flying Pigeon — glides strictly BEHIND headline & body text (z=10)! */}
          <div
            id="sunset-flyby-bird"
            className="sunset-flyby-bird"
            data-sunset-progress={t.toFixed(3)}
            data-fly-x={flyX.toFixed(1)}
            data-fly-y={flyY.toFixed(1)}
            style={{
              transform: `translate3d(calc(${flyX.toFixed(2)}vw - 50% + ${(fgX * 0.7).toFixed(1)}px), calc(${flyY.toFixed(2)}vh - 50% + ${(fgY * 0.6).toFixed(1)}px), 0) scale(${flyScale.toFixed(3)}) rotate(${flyBank.toFixed(1)}deg)`,
              willChange: sunsetVisible && !reducedMotion ? 'transform' : 'auto',
            }}
          >
            <img
              src="/layers/pigeon-diagonal-fly.webp"
              alt="逆光透翅斜飛掠過維港夕陽長空的原鴿"
              className="flyby-bird-img"
              decoding="async"
            />
          </div>

          {/* z=8: Soft Feathered Readability Scrim sitting cleanly behind copy */}
          <div className="sunset-radial-scrim" aria-hidden="true" />

          {/* z=10: Unobstructed Sunset Typography (ALWAYS strictly in front of flying bird z=5!) */}
          <div className="sunset-editorial-copy">
            <p className="exif-caption exif-caption--sunset">22.2932° N · 114.1722° E · GOLDEN HOUR</p>
            <h2 className="sunset-title">當偏見遇上科學，恐慌便會退潮</h2>
            <p className="sunset-lead">
              半世紀前的一句「會飛的老鼠」，令原本與人類同行五千年的鴿子背上污名。翻開香港衞生防護中心、漁護署監測與 2025 年最新病毒學研究，讓我們用事實還牠們公道。
            </p>
          </div>

          {/* z=12: Sunlit Waterfront Stainless-Steel Railing & Perched Pigeons (lower frame only) */}
          <div
            className="sunset-layer sunset-layer--near"
            style={{
              transform: `translate3d(${fgX.toFixed(1)}px, ${(nearY + fgY).toFixed(1)}px, 0) scale(${nearScale.toFixed(3)})`,
              willChange: sunsetVisible && !reducedMotion ? 'transform' : 'auto',
            }}
          >
            <img
              src="/layers/act3-sunset-railing-near.webp"
              alt="維港海濱長廊夕陽欄杆上靜靜棲息的兩隻原鴿"
              className="cover-media cover-media--sunset"
              decoding="async"
            />
          </div>

          <div className="sunset-sky-dissolve" aria-hidden="true" />
        </div>
      </div>

      {/* ITEM 8: Default-Collapsed 3D Glass Unfold Myth-Buster Cards (ALL 5 start strictly collapsed) */}
      <div
        ref={mythsVisRef}
        className={`container myths-block rack-focus-reveal ${mythsVisible ? 'rack-focus-reveal--sharp' : 'rack-focus-reveal--pending'}`}
      >
        <div className="myths-header">
          <p className="exif-caption">MYTH-BUSTING · 輕點卡片展開香港及國際實證數據</p>
          <h3 className="section-subtitle">五個最常見的誤解，五份溫柔而嚴謹的答案</h3>
        </div>

        <div className="myth-cards-grid">
          {MYTH_CARDS.map((card) => {
            const flipped = Boolean(flippedIds[card.id]);
            return (
              <div
                key={card.id}
                className={`myth-card feather-glass prism-card ${flipped ? 'myth-card--flipped' : ''}`}
              >
                <button
                  id={`myth-btn-${card.id}`}
                  type="button"
                  className="myth-card__trigger"
                  onClick={() => toggleCard(card.id)}
                  aria-expanded={flipped}
                >
                  <div className="myth-card__top">
                    <span className="exif-caption">MYTH {card.number}</span>
                    <span className="accordion-pill">
                      {flipped ? '收起實證 ▴' : '展開實證 ▾'}
                    </span>
                  </div>
                  <h4 className="myth-card__question">{card.myth}</h4>
                </button>

                <div className={`glass-accordion-body ${flipped ? 'glass-accordion-body--open' : ''}`}>
                  <div className="glass-accordion-inner">
                    {flipped && (
                      <div className="myth-card__detail">
                        <p className="myth-card__verdict">{card.verdict}</p>
                        <p className="myth-card__takeaway">{card.takeaway}</p>
                        <p className="myth-card__explanation">{card.explanation}</p>
                        <a
                          href={card.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="citation-link"
                        >
                          核實出處：{card.sourceLabel} ↗
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ITEM 7: Kowloon Park Rightward-Walking Pigeons + Strolling Residents + 5x Mobile Tilt */}
      <div
        ref={parkVisRef}
        className={`container coexistence-block rack-focus-reveal ${parkVisible ? 'rack-focus-reveal--sharp' : 'rack-focus-reveal--pending'}`}
      >
        <div className="coexistence-feature">
          <figure className="coexistence-photo-wrap">
            <div
              ref={parkStageRef}
              id="kowloon-park-stage"
              className="park-stroll-stage"
              data-park-progress={pk.toFixed(3)}
              data-stride-frame={strideStepIdx === 0 ? 'walk-a' : 'walk-b'}
              onContextMenu={(e) => e.preventDefault()}
              style={{
                transform: reducedMotion ? 'none' : `perspective(1200px) rotateX(${(kineticPitch * 0.5).toFixed(2)}deg)`,
              }}
            >
              <img
                id="park-bg-layer"
                src="/layers/act2-park-clean-bg.webp"
                alt="香港九龍公園花圃、橙色垃圾桶與磚地廣場"
                draggable={false}
                className="park-stroll__layer park-stroll__bg"
                loading="lazy"
                decoding="async"
                style={{
                  transform: reducedMotion
                    ? 'scale(1.02)'
                    : `translate3d(${parkBgX.toFixed(1)}px, ${parkBgY.toFixed(1)}px, 0) scale(1.04)`,
                }}
              />

              {/* Grounded walkers: 0px sideways sliding, subtle floor-anchored breathing push */}
              <img
                id="park-walkers-layer"
                src="/layers/act2-park-walkers-left.webp"
                alt="九龍公園廣場左側悠閒漫步的香港街坊"
                draggable={false}
                className="park-stroll__layer park-stroll__walkers"
                loading="lazy"
                decoding="async"
                style={{
                  transformOrigin: '18% 88%',
                  transform: `translate3d(0px, ${walkerYpx.toFixed(1)}px, 0) scale(${walkerScale.toFixed(4)})`,
                }}
              />

              {/* Background smaller pigeons: peacefully perched/pecking in place with gentle head-nods */}
              <img
                id="park-pigeons-mid-layer"
                src="/layers/act2-park-pigeons-mid.webp"
                alt="九龍公園中景磚地上悠然棲息點頭的原鴿群"
                draggable={false}
                className="park-stroll__layer park-stroll__pigeons-mid"
                loading="lazy"
                decoding="async"
                style={{
                  transformOrigin: '68% 72%',
                  transform: `translate3d(0px, ${midPigeonNodY.toFixed(1)}px, 0) rotate(${midPigeonNodDeg.toFixed(2)}deg)`,
                }}
              />

              {/* Foreground strolling right-facing pigeon: walks smoothly from center (~44%) to far right (~88%) with lively alternating 2-frame stride */}
              <div
                id="park-pigeon-front-layer"
                className="park-stroll__pigeon-rig"
                data-stride-frame={strideStepIdx === 0 ? 'walk-a' : 'walk-b'}
                data-walk-left-pct={frontPigeonLeftPct.toFixed(1)}
                style={{
                  left: `${frontPigeonLeftPct.toFixed(2)}%`,
                  transform: 'translate3d(-50%, 0px, 0)',
                }}
              >
                <span className="park-stroll__pigeon-shadow" aria-hidden="true" />
                <img
                  src="/layers/act2-park-pigeon-walk-a.webp"
                  alt="九龍公園前景磚地上邁步向右漫步的原鴿"
                  draggable={false}
                  className={`park-stroll__stride-img ${strideStepIdx === 0 ? 'park-stroll__stride-img--active' : ''}`}
                  loading="eager"
                  decoding="sync"
                  style={{
                    transform: `translate3d(0, ${frontPigeonBobY.toFixed(1)}px, 0) rotate(${frontPigeonNodDeg.toFixed(2)}deg)`,
                  }}
                />
                <img
                  src="/layers/act2-park-pigeon-walk-b.webp"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className={`park-stroll__stride-img ${strideStepIdx === 1 ? 'park-stroll__stride-img--active' : ''}`}
                  loading="eager"
                  decoding="sync"
                  style={{
                    transform: `translate3d(0, ${frontPigeonBobY.toFixed(1)}px, 0) rotate(${frontPigeonNodDeg.toFixed(2)}deg)`,
                  }}
                />
              </div>
            </div>
            <figcaption className="exif-caption">
              香港九龍公園動態日常 · 街坊與羽毛鄰居各自步履從容的真實共存
            </figcaption>
          </figure>

          <div className="coexistence-intro">
            <p className="exif-caption">HUMANE COEXISTENCE · 超越撲殺與對立</p>
            <h3 className="editorial-heading">慈悲與市容整潔，從來不是魚與熊掌</h3>
            <p className="editorial-body">
              巴塞爾與巴塞隆拿數十年實測早已證實，撲殺只會觸發「真空效應」，令 500 米內的周邊鴿群迅速補位。真正長遠有效的答案，是用科學理解鴿子習性，從源頭溫和調節繁殖並做好社區衞生。
            </p>
          </div>
        </div>

        {/* ITEM 8: Default-Collapsed 3D Glass Unfold Humane Coexistence Cards */}
        <div className="pillars-grid">
          {COEXISTENCE_PILLARS.map((pillar) => {
            const isOpen = Boolean(expandedPillars[pillar.id]);
            return (
              <article
                key={pillar.id}
                className={`pillar-card feather-glass prism-card ${isOpen ? 'pillar-card--open' : ''}`}
              >
                <button
                  id={`pillar-btn-${pillar.id}`}
                  type="button"
                  className="pillar-card__trigger"
                  onClick={() => togglePillar(pillar.id)}
                  aria-expanded={isOpen}
                >
                  <div className="pillar-card__top">
                    <span className="exif-caption">{pillar.eyebrow}</span>
                    <span className="accordion-pill">
                      {isOpen ? '收起 ▴' : '展開詳情 ▾'}
                    </span>
                  </div>
                  <h4 className="pillar-card__title">{pillar.title}</h4>
                  <p className="pillar-card__stat">{pillar.stat}</p>
                </button>
                <div className={`glass-accordion-body ${isOpen ? 'glass-accordion-body--open' : ''}`}>
                  <div className="glass-accordion-inner">
                    {isOpen && (
                      <div className="pillar-card__detail">
                        <p className="pillar-card__summary">{pillar.summary}</p>
                        <a
                          href={pillar.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="citation-link"
                        >
                          查閱參考實證 ↗
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
