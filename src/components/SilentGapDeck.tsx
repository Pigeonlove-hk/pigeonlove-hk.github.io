import React, { useCallback, useRef, useState } from 'react';
import { scheduleScrollTriggerRefresh } from '../utils/scrollRefresh';

interface SilentGapDeckProps {
  reducedMotion: boolean;
}

interface GapCardSpec {
  id: string;
  num: string;
  kicker: string;
  title: string;
  contextDetail: string;
  sources: Array<{ label: string; url: string }>;
}

const GAP_CARDS: GapCardSpec[] = [
  {
    id: 'gap-law',
    num: '01',
    kicker: '法例保護傘之外',
    title: '同樣棲息在香港街頭，法律身份卻截然不同',
    contextDetail:
      '本港現行法例第 170 章《野生動物保護條例》主要保障本地原生野生雀鳥免受狩獵、蓄意干擾及破壞鳥巢。由於都市原鴿屬數千年前馴化家鴿的後代，在現行分類與實務上並不被納入受保護原生野鳥之列，令牠們與同在公園活動的本地雀鳥處於不同的保障境地。',
    sources: [
      {
        label: '香港法例第 170 章《野生動物保護條例》',
        url: 'https://www.elegislation.gov.hk/hk/cap170',
      },
      {
        label: '立法會法案委員會討論紀要（2024）',
        url: 'https://www.legco.gov.hk/yr2023/chinese/bc/bc07/minutes/bc0720240119.pdf',
      },
    ],
  },
  {
    id: 'gap-bias',
    num: '02',
    kicker: '誤解、厭棄與街頭暗傷',
    title: '標籤之外，每日都在發生卻少有人看見的傷口',
    contextDetail:
      '長年的「飛天老鼠」污名，讓許多路過的人下意識厭棄甚至驅趕鴿群。事實上，牠們在繁華街道面對的暗傷比想像更密集：幼細髮絲與尼龍線緊纏腳趾致壞死、高速撞向透明玻璃幕牆、車流擦撞，往往只在牆角默默承受。',
    sources: [
      {
        label: '公共衛生與都市人鳥共存文獻（PMC8997112）',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8997112/',
      },
    ],
  },
  {
    id: 'gap-outcome',
    num: '03',
    kicker: '受傷後，沒有歸途的終點',
    title: '當一隻折翼原鴿被帶走，等待牠的往往不是康復',
    contextDetail:
      '本地原生野生雀鳥受傷後尚有既定復康及野放流程；然而對不屬原生受保護物種的都市原鴿而言，本港並無專設的公營鴿類收容與長期治療設施。當受傷、虛弱或迷途的原鴿交由某些動物接收機構或相關部門處理時，人道毀滅往往是現實裡最常見的收尾，而非醫治後重返藍天。',
    sources: [
      {
        label: '特區政府新聞公報：本港都市雀鳥處理查詢（2025）',
        url: 'https://www.info.gov.hk/gia/general/202501/15/P2025011500213.htm',
      },
    ],
  },
  {
    id: 'gap-light',
    num: '04',
    kicker: '縫隙裡依然有人彎腰',
    title: '正因制度留白，才有一群普通市民選擇停步伸手',
    contextDetail:
      '也許只是一個透氣紙箱、五分鐘的暫避車流，又或是一份願意多看牠們一眼的溫柔。香港這群民間守護者並非擁有龐大資源，只是不忍見同一片天空下的細小生命在制度縫隙裡悄然消逝——每一次停下腳步，都是城市裡最安靜的善意。',
    sources: [
      {
        label: '香港法例第 170 章《野生動物保護條例》',
        url: 'https://www.elegislation.gov.hk/hk/cap170',
      },
      {
        label: '特區政府新聞公報：本港都市雀鳥處理查詢（2025）',
        url: 'https://www.info.gov.hk/gia/general/202501/15/P2025011500213.htm',
      },
    ],
  },
];

export const SilentGapDeck: React.FC<SilentGapDeckProps> = ({ reducedMotion }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [slideKey, setSlideKey] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  // Per-card subtle micro-interactions
  const [lawSide, setLawSide] = useState<'native' | 'pigeon'>('pigeon');
  const [lightLit, setLightLit] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const swipeRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    axis: 'x' | 'y' | null;
  }>({ active: false, pointerId: null, startX: 0, startY: 0, axis: null });

  const goTo = useCallback(
    (nextIdx: number, dir: 'next' | 'prev') => {
      const normalized = (nextIdx + GAP_CARDS.length) % GAP_CARDS.length;
      setSlideDir(dir);
      setActiveIndex(normalized);
      setSlideKey((k) => k + 1);
      if (drawerOpen) {
        setDrawerOpen(false);
        scheduleScrollTriggerRefresh(180);
      }
    },
    [drawerOpen]
  );

  const activeCard = GAP_CARDS[activeIndex];
  const counterText = `${String(activeIndex + 1).padStart(2, '0')} / ${String(GAP_CARDS.length).padStart(2, '0')}`;

  return (
    <section
      id="silent-gap-section"
      className={`silent-gap-deck ${lightLit && activeIndex === 3 ? 'silent-gap-deck--lit' : ''}`}
      aria-label="同城不同命：為什麼有一群香港人特別牽掛都市原鴿"
      data-card-index={activeIndex}
      data-drawer-open={drawerOpen ? 'true' : 'false'}
    >
      <div className="silent-gap__header">
        <div>
          <p className="exif-caption silent-gap__eyebrow">SILENT GAP · 同城不同命</p>
          <h3 className="silent-gap__title">為什麼有一群香港人，特別牽掛這些灰羽鄰居？</h3>
        </div>
        <span className="silent-gap__counter" aria-live="polite">
          {counterText}
        </span>
      </div>

      {/* Horizontal swipeable twilight frosted-glass card viewport */}
      <div
        id="silent-gap-viewport"
        className={`silent-gap__viewport ${dragging ? 'silent-gap__viewport--dragging' : ''}`}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="同城不同命四則觀察卡片"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            goTo(activeIndex + 1, 'next');
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            goTo(activeIndex - 1, 'prev');
          }
        }}
        onPointerDown={(e) => {
          const target = e.target as HTMLElement | null;
          if (target && target.closest('button, a')) return;
          swipeRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            axis: null,
          };
        }}
        onPointerMove={(e) => {
          const s = swipeRef.current;
          if (!s.active || s.pointerId !== e.pointerId) return;
          const dx = e.clientX - s.startX;
          const dy = e.clientY - s.startY;
          if (s.axis === null && Math.hypot(dx, dy) >= 8) {
            if (Math.abs(dx) > Math.abs(dy) * 1.2) {
              s.axis = 'x';
              setDragging(true);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore synthetic pointer capture rejection
              }
            } else {
              s.axis = 'y';
            }
          }
          if (s.axis === 'x') {
            setDragX(Math.max(-48, Math.min(48, dx * 0.42)));
          }
        }}
        onPointerUp={(e) => {
          const s = swipeRef.current;
          if (!s.active || s.pointerId !== e.pointerId) return;
          const dx = e.clientX - s.startX;
          const dy = e.clientY - s.startY;
          const isSwipe = Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy) * 1.2;
          if (s.axis === 'x') {
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
          }
          swipeRef.current = { active: false, pointerId: null, startX: 0, startY: 0, axis: null };
          setDragging(false);
          setDragX(0);
          if (isSwipe) {
            if (dx < 0) goTo(activeIndex + 1, 'next');
            else goTo(activeIndex - 1, 'prev');
          }
        }}
        onPointerCancel={() => {
          swipeRef.current = { active: false, pointerId: null, startX: 0, startY: 0, axis: null };
          setDragging(false);
          setDragX(0);
        }}
      >
        {/* Translucent frosted-glass left/right arrows in dedicated side rails (ZERO text overlap) */}
        <button
          id="silent-gap-prev"
          type="button"
          className="silent-gap__arrow silent-gap__arrow--prev"
          aria-label="上一張同城不同命卡片"
          onClick={() => goTo(activeIndex - 1, 'prev')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <button
          id="silent-gap-next"
          type="button"
          className="silent-gap__arrow silent-gap__arrow--next"
          aria-label="下一張同城不同命卡片"
          onClick={() => goTo(activeIndex + 1, 'next')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>

        <div
          key={slideKey}
          className={`silent-gap__slide ${slideKey > 0 && !reducedMotion ? (slideDir === 'next' ? 'silent-gap__slide--from-right' : 'silent-gap__slide--from-left') : ''}`}
          style={{
            transform: dragX !== 0 ? `translate3d(${dragX.toFixed(1)}px, 0, 0)` : undefined,
            transition: dragging ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="silent-gap__card-top">
            <span className="silent-gap__badge">
              {activeCard.num} · {activeCard.kicker}
            </span>
          </div>
          <h4 className="silent-gap__card-title">{activeCard.title}</h4>

          {/* Card 01: Interactive Segmented Prism Toggle (原生野鳥 ⇄ 都市原鴿) */}
          {activeCard.id === 'gap-law' && (
            <div className="silent-gap__interactive silent-gap__law-box">
              <div className="silent-gap__prism-toggle" role="tablist" aria-label="比較原生野鳥與都市原鴿保障差異">
                <button
                  id="gap-law-native"
                  type="button"
                  role="tab"
                  aria-selected={lawSide === 'native'}
                  className={`silent-gap__prism-btn ${lawSide === 'native' ? 'silent-gap__prism-btn--active' : ''}`}
                  onClick={() => setLawSide('native')}
                >
                  原生野鳥
                </button>
                <button
                  id="gap-law-pigeon"
                  type="button"
                  role="tab"
                  aria-selected={lawSide === 'pigeon'}
                  className={`silent-gap__prism-btn ${lawSide === 'pigeon' ? 'silent-gap__prism-btn--active silent-gap__prism-btn--amber' : ''}`}
                  onClick={() => setLawSide('pigeon')}
                >
                  都市原鴿
                </button>
              </div>
              <p className="silent-gap__card-body" data-law-side={lawSide}>
                {lawSide === 'native'
                  ? '珠頸斑鳩、紅耳鵯、喜鵲等本地原生雀鳥，均受香港法例第 170 章保護，受法律明確保障免被捕獵或蓄意滋擾，受傷亦有既定救傷野放途徑。'
                  : '都市原鴿屬數千年前馴化家鴿後代，在現行條例下並不被歸類為受保護原生野鳥——同樣生活在公園屋邨，卻落於保護傘之外。'}
              </p>
            </div>
          )}

          {/* Card 02: Clear direct text (no frosted haze overlay) */}
          {activeCard.id === 'gap-bias' && (
            <div className="silent-gap__interactive">
              <p className="silent-gap__card-body">
                當「髒亂」成為既定印象，纏線勒斷腳趾、撞玻璃倒地或遭受惡意驅趕的原鴿，往往只能獨自瑟縮牆角——許多善意並非冷漠，只是從未被看見。
              </p>
            </div>
          )}

          {/* Card 03: Calm Factual Contrast (Zero Org Names!) */}
          {activeCard.id === 'gap-outcome' && (
            <div className="silent-gap__interactive silent-gap__outcome-box">
              <p className="silent-gap__card-body">
                因本港缺乏公營鴿類長期復康及收容渠道，流落街頭的受傷或虛弱原鴿，一旦交予某些動物接收機構或相關部門，往往難以獲得康復野放機會，常面對人道毀滅的命運。
              </p>
              <p className="silent-gap__whisper-note">
                並非無人關心，而是制度裡沒有為牠們預留一間候診室。
              </p>
            </div>
          )}

          {/* Card 04: Interactive "點亮一縷微光 ✨" Sunset-Gold Glow Bloom */}
          {activeCard.id === 'gap-light' && (
            <div className="silent-gap__interactive silent-gap__light-box">
              <p className="silent-gap__card-body">
                在法例與現有收容渠道之間的空白裡，全靠一群素不相識的香港市民默默彎腰——停步五分鐘、遞上透氣紙箱，接住每一雙還想飛的灰羽。
              </p>
              <div className="silent-gap__light-row">
                <button
                  id="gap-light-btn"
                  type="button"
                  className={`silent-gap__light-btn ${lightLit ? 'silent-gap__light-btn--lit' : ''}`}
                  aria-pressed={lightLit}
                  onClick={() => setLightLit(true)}
                >
                  {lightLit ? '微光已點亮 ✨' : '點亮一縷微光 ✨'}
                </button>
                {lightLit && (
                  <span id="gap-light-whisper" className="silent-gap__light-whisper">
                    「謝謝你看見牠們」
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Compact Controls: 4 Progress Pills + Optional Collapsible Context & Sources Drawer */}
      <div className="silent-gap__footer">
        <div className="silent-gap__dots" role="tablist" aria-label="切換同城不同命卡片">
          {GAP_CARDS.map((card, idx) => (
            <button
              key={card.id}
              id={`silent-gap-dot-${idx}`}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={`第 ${idx + 1} 張：${card.kicker}`}
              className={`silent-gap__dot ${idx === activeIndex ? 'silent-gap__dot--active' : ''}`}
              onClick={() => {
                if (idx === activeIndex) return;
                goTo(idx, idx > activeIndex ? 'next' : 'prev');
              }}
            />
          ))}
        </div>

        <button
          id="silent-gap-drawer-toggle"
          type="button"
          className="silent-gap__drawer-btn"
          aria-expanded={drawerOpen}
          onClick={() => {
            setDrawerOpen((v) => !v);
            scheduleScrollTriggerRefresh(180);
          }}
        >
          <span>{drawerOpen ? '收起脈絡與參考出處' : '展開脈絡與參考出處'}</span>
          <span aria-hidden="true">{drawerOpen ? '▴' : '▾'}</span>
        </button>
      </div>

      <div className={`glass-accordion-body ${drawerOpen ? 'glass-accordion-body--open' : ''}`}>
        <div className="glass-accordion-inner">
          {drawerOpen && (
            <div className="silent-gap__drawer-content">
              <p>{activeCard.contextDetail}</p>
              <div className="silent-gap__sources">
                {activeCard.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="silent-gap__source-link"
                  >
                    {src.label} ↗
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
