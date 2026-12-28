import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HKPDR_LINKS, RESCUE_TRIAGE_SCENARIOS } from '../data/editorialData';
import { Tilt4DVector } from '../hooks/useMobileTilt4D';
import { useSceneVisibility } from '../hooks/useSceneVisibility';
import { pigeonAudio } from '../audio/pigeonAudio';
import { scheduleScrollTriggerRefresh } from '../utils/scrollRefresh';

gsap.registerPlugin(ScrollTrigger);

interface Act4RescueCompassProps {
  parallax: Tilt4DVector;
  reducedMotion: boolean;
  screenshotMode: boolean;
}

export const Act4RescueCompass: React.FC<Act4RescueCompassProps> = ({
  parallax,
  reducedMotion,
  screenshotMode,
}) => {
  const { ref: sectionRef, visible } = useSceneVisibility<HTMLElement>(screenshotMode, '45% 0px 45% 0px', true);
  const swoopRef = useRef<HTMLDivElement | null>(null);
  const [swoopProgress, setSwoopProgress] = useState(0.5);
  const [activeId, setActiveId] = useState<'grounded' | 'racing' | 'injured_white'>('grounded');
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({ '01': true });

  useEffect(() => {
    if (reducedMotion || !swoopRef.current) return;
    const trigger = ScrollTrigger.create({
      trigger: swoopRef.current,
      start: 'top bottom',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => setSwoopProgress(self.progress),
    });
    return () => trigger.kill();
  }, [reducedMotion]);

  const scenario =
    RESCUE_TRIAGE_SCENARIOS.find((s) => s.id === activeId) || RESCUE_TRIAGE_SCENARIOS[0];

  const toggleStep = (num: string) => {
    setExpandedSteps((prev) => ({ ...prev, [num]: !prev[num] }));
    scheduleScrollTriggerRefresh(180);
  };

  const px = reducedMotion ? 0 : parallax.x;
  const py = reducedMotion ? 0 : parallax.y;
  const swoopX = reducedMotion ? 0 : (swoopProgress - 0.5) * -90;
  const swoopY = reducedMotion ? 0 : (swoopProgress - 0.5) * -45;

  return (
    <section
      id="act-4"
      ref={sectionRef}
      className="act-section act-4"
      aria-label="黃金五分鐘互動救援羅盤"
    >
      {/* Calm misty daytime Victoria Harbour & perched pigeon backdrop */}
      <div
        className="harbour-backdrop"
        ref={swoopRef}
        style={{ visibility: visible ? 'visible' : 'hidden' }}
      >
        <img
          src="/layers/act4-harbour-calm.webp"
          alt="晨霧中平靜的香港維多利亞港與靜靜停在海濱欄杆上的原鴿"
          className="cover-media cover-media--harbour"
          loading="lazy"
          decoding="async"
          style={{
            transform: reducedMotion
              ? 'none'
              : `translate3d(${(px * 6).toFixed(1)}px, ${(py * 5).toFixed(1)}px, 0) scale(1.04)`,
          }}
        />
        {/* Smooth spread-wing transition sprite */}
        <img
          src="/layers/pigeon-wing-swoop.webp"
          alt=""
          aria-hidden="true"
          className="harbour-swoop-sprite"
          loading="lazy"
          decoding="async"
          style={{
            transform: `translate3d(${(swoopX + px * 16).toFixed(1)}px, ${(swoopY + py * 12).toFixed(1)}px, 0)`,
            willChange: visible && !reducedMotion ? 'transform' : 'auto',
          }}
        />
        <div className="harbour-scrim" aria-hidden="true" />
      </div>

      <div className="container compass-content">
        <header className="compass-header">
          <p className="exif-caption exif-caption--luminous-teal">黃金五分鐘互動羅盤 · GOLDEN 5 MINUTES</p>
          <h2 className="section-title section-title--light">人人都是義工，自己見到自己救</h2>
          <p className="compass-lead">
            香港並無任何官方專屬鳩鴿收容中心；在街頭遇見飛不起的小鳥，停下五分鐘把牠溫柔放進紙箱帶離危機，已經把牠的生命由零拉回到有希望。選擇你眼前見到的情況，即時查看單手跟做的冷靜步驟：
          </p>
        </header>

        {/* One-handed triage selector */}
        <div className="triage-pills" role="tablist" aria-label="選擇現場遇見的雀鳥狀況">
          {RESCUE_TRIAGE_SCENARIOS.map((item) => (
            <button
              key={item.id}
              id={`triage-btn-${item.id}`}
              type="button"
              role="tab"
              aria-selected={item.id === activeId}
              className={`triage-pill ${item.id === activeId ? 'triage-pill--active' : ''}`}
              onClick={() => {
                setActiveId(item.id);
                setExpandedSteps({ '01': true });
                pigeonAudio.playRockPigeonCoo(0);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Active scenario guidance (ITEM 8: Step 01 open, Steps 02-04 default-collapsed 3D accordions) */}
        <div className="compass-panel" role="tabpanel">
          <div className="compass-reassurance">
            <span className="amber-tag">{scenario.badge}</span>
            <p>{scenario.reassurance}</p>
          </div>

          <ol className="compass-steps">
            {scenario.steps.map((step) => {
              const isOpen = Boolean(expandedSteps[step.num]);
              return (
                <li
                  key={step.num}
                  className={`compass-step compass-step--accordion ${isOpen ? 'compass-step--open' : ''}`}
                >
                  <button
                    id={`rescue-step-btn-${step.num}`}
                    type="button"
                    className="compass-step__trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleStep(step.num)}
                  >
                    <span className="compass-step__num">{step.num}</span>
                    <span className="compass-step__title-wrap">
                      <span className="compass-step__title">{step.title}</span>
                    </span>
                    <span className="accordion-pill accordion-pill--dark">
                      {isOpen ? '收起 ▴' : '展開 ▾'}
                    </span>
                  </button>
                  <div className={`glass-accordion-body ${isOpen ? 'glass-accordion-body--open' : ''}`}>
                    <div className="glass-accordion-inner">
                      {isOpen && <p className="compass-step__detail">{step.detail}</p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="compass-footer">
            <div className="compass-cta-row compass-cta-row--single">
              <a
                id="act4-cta-hkpdr-guide"
                href={HKPDR_LINKS.rescueGuide.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost-light"
              >
                查看 HKPDR 完整急救圖文指南 ↗
              </a>
            </div>
            <p id="hkpdr-supporter-disclaimer" className="compass-supporter-note">
              （本人只係香港救援鳩鴿及雀鳥義工們既一個小小支持者，本網頁內容並不能代表 HKPDR 立場）
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
