import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GUARDIAN_BACKDROPS,
  GUARDIAN_PLEDGES,
  HKPDR_MOTTOES,
  VERIFIED_SOURCE_SUMMARY,
} from '../data/editorialData';
import { Tilt4DVector } from '../hooks/useMobileTilt4D';
import { useSceneVisibility } from '../hooks/useSceneVisibility';
import { scheduleScrollTriggerRefresh } from '../utils/scrollRefresh';
import { pigeonAudio } from '../audio/pigeonAudio';
import { trackMilestone } from '../utils/analytics';

interface Act5GuardianHubProps {
  parallax: Tilt4DVector;
  reducedMotion: boolean;
  screenshotMode: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCjkText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split(/\r?\n/);
  for (const para of paragraphs) {
    if (!para) {
      continue;
    }
    let line = '';
    for (const ch of Array.from(para)) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export const Act5GuardianHub: React.FC<Act5GuardianHubProps> = ({
  parallax,
  reducedMotion,
  screenshotMode,
}) => {
  const { ref: sectionRef } = useSceneVisibility<HTMLElement>(screenshotMode);
  const { ref: studioRef, visible: studioVisible } = useSceneVisibility<HTMLDivElement>(
    screenshotMode,
    '10% 0px 10% 0px'
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardTiltRef = useRef<HTMLDivElement | null>(null);

  const [backdropId, setBackdropId] = useState(GUARDIAN_BACKDROPS[0].id);
  const [pledgeId, setPledgeId] = useState<string>(GUARDIAN_PLEDGES[0].id);
  // FIX 4: 4th Custom Blank Pledge live state
  const [customTitle, setCustomTitle] = useState('');
  const [customSubtitle, setCustomSubtitle] = useState('');
  const [district, setDistrict] = useState('香港市民');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const [foilTilt, setFoilTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 25, active: false });

  const activeBackdrop =
    GUARDIAN_BACKDROPS.find((b) => b.id === backdropId) || GUARDIAN_BACKDROPS[0];

  const isCustomPledge = pledgeId === 'custom';
  const presetPledge =
    GUARDIAN_PLEDGES.find((p) => p.id === pledgeId) || GUARDIAN_PLEDGES[0];

  const resolvedTitle = isCustomPledge
    ? customTitle.trim() || '願每雙羽翼都能安心起降'
    : presetPledge.title;
  const resolvedSubtitle = isCustomPledge
    ? customSubtitle.trim()
    : presetPledge.subtitle;

  useEffect(() => {
    if (reducedMotion || foilTilt.active) return;
    setFoilTilt((prev) => ({
      ...prev,
      rx: -parallax.y * 6.5,
      ry: parallax.x * 8.5,
      sx: 50 + parallax.x * 34,
      sy: 24 + parallax.y * 22,
    }));
  }, [parallax.x, parallax.y, reducedMotion, foilTilt.active]);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardTiltRef.current) return;
    const rect = cardTiltRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    setFoilTilt({
      rx: (0.5 - ny) * 14,
      ry: (nx - 0.5) * 16,
      sx: nx * 100,
      sy: ny * 100,
      active: true,
    });
  };

  const handleCardPointerLeave = () => {
    setFoilTilt({ rx: 0, ry: 0, sx: 50, sy: 25, active: false });
  };

  const renderPoster = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = '#12161C';
    ctx.fillRect(0, 0, W, H);

    const img = await loadImage(activeBackdrop.src);
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(W / iw, H / ih) * activeBackdrop.zoom;
      const dw = iw * scale;
      const dh = ih * scale;

      const rawDx = W * 0.5 - activeBackdrop.focalX * dw;
      const rawDy = H * 0.42 - activeBackdrop.focalY * dh;
      const dx = Math.min(0, Math.max(W - dw, rawDx));
      const dy = Math.min(0, Math.max(H - dh, rawDy));
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    if (activeBackdrop.overlaySprite) {
      const sp = activeBackdrop.overlaySprite;
      const spriteImg = await loadImage(sp.src);
      if (spriteImg && spriteImg.naturalWidth > 0) {
        const sw = W * (sp.widthPct / 100);
        const sh = sw * (spriteImg.naturalHeight / spriteImg.naturalWidth);
        const cx = W * (sp.xPct / 100);
        const cy = H * (sp.yPct / 100);
        ctx.save();
        ctx.translate(cx, cy);
        if (sp.rotateDeg) ctx.rotate((sp.rotateDeg * Math.PI) / 180);
        ctx.shadowColor = 'rgba(18, 22, 28, 0.42)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 12;
        ctx.drawImage(spriteImg, -sw / 2, -sh / 2, sw, sh);
        ctx.restore();
      }
    }

    // Top documentary gradient for EXIF header
    const topGrad = ctx.createLinearGradient(0, 0, 0, 440);
    topGrad.addColorStop(0, 'rgba(18, 22, 28, 0.72)');
    topGrad.addColorStop(0.62, 'rgba(18, 22, 28, 0.24)');
    topGrad.addColorStop(1, 'rgba(18, 22, 28, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, 440);

    // Bottom deep slate scrim for editorial pledge typography
    const botGrad = ctx.createLinearGradient(0, 1020, 0, H);
    botGrad.addColorStop(0, 'rgba(18, 22, 28, 0)');
    botGrad.addColorStop(0.38, 'rgba(18, 22, 28, 0.68)');
    botGrad.addColorStop(0.76, 'rgba(18, 22, 28, 0.91)');
    botGrad.addColorStop(1, 'rgba(18, 22, 28, 0.96)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, 1020, W, H - 1020);

    // 35mm inner hairline frame
    ctx.strokeStyle = 'rgba(245, 242, 235, 0.24)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 28);
    ctx.stroke();

    // Top EXIF header
    ctx.fillStyle = '#F5B971';
    ctx.font = '500 28px "JetBrains Mono", monospace';
    ctx.fillText('HK FEATHER NEIGHBOURS · 9:16 GUARDIAN CARD', 92, 126);

    ctx.fillStyle = 'rgba(245, 242, 235, 0.88)';
    ctx.font = '400 24px "JetBrains Mono", monospace';
    ctx.fillText(activeBackdrop.exif, 92, 168);

    // Iridescent teal accent bar
    ctx.fillStyle = '#2DD4BF';
    ctx.fillRect(92, 1266, 96, 5);

    // District badge
    const cleanDistrict = district.trim().slice(0, 14) || '香港市民';
    ctx.fillStyle = '#F5B971';
    ctx.font = '500 34px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText(`# ${cleanDistrict} · 羽鄰守護宣言`, 92, 1336);

    // Main pledge headline (supports both preset '・' splits AND custom manual newlines!)
    ctx.fillStyle = '#F5F2EB';
    ctx.font = '700 66px "Noto Serif TC", "Songti TC", serif';
    const rawParts = isCustomPledge ? [resolvedTitle] : resolvedTitle.split('・');
    const titleLines = rawParts.flatMap((part) => wrapCjkText(ctx, part, W - 184)).slice(0, 3);
    let y = 1432;
    for (const line of titleLines) {
      ctx.fillText(line, 92, y);
      y += 88;
    }

    // Optional subtitle
    if (resolvedSubtitle) {
      ctx.fillStyle = 'rgba(245, 242, 235, 0.88)';
      ctx.font = '400 34px "Noto Sans HK", "PingFang HK", sans-serif';
      const subLines = wrapCjkText(ctx, resolvedSubtitle, W - 184).slice(0, 3);
      y += 14;
      for (const line of subLines) {
        ctx.fillText(line, 92, y);
        y += 50;
      }
    }

    // FIX 5: Purely poetic, minimal card footer — ZERO organization names, ZERO URLs, ZERO HKPDR referencing!
    ctx.strokeStyle = 'rgba(245, 242, 235, 0.22)';
    ctx.beginPath();
    ctx.moveTo(92, 1772);
    ctx.lineTo(W - 92, 1772);
    ctx.stroke();

    ctx.fillStyle = 'rgba(245, 242, 235, 0.92)';
    ctx.font = '500 28px "JetBrains Mono", "Noto Sans HK", monospace';
    ctx.fillText('#生活在同一天空下 · HONG KONG', 92, 1828);
  }, [activeBackdrop, isCustomPledge, resolvedTitle, resolvedSubtitle, district]);

  useEffect(() => {
    void renderPoster();
  }, [renderPoster]);

  const handleDownload = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    trackMilestone('guardian_card_created');
    pigeonAudio.playRockPigeonCoo(0);
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `hk-pigeon-guardian-${backdropId}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMsg('已下載 1080×1920 高清守護卡 PNG，隨時可發佈到 IG Story／WhatsApp！');
  }, [backdropId]);

  const handleShare = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    pigeonAudio.playSpottedDoveCall(0);

    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], `hk-pigeon-guardian-${backdropId}.png`, {
          type: 'image/png',
        });
        const shareData: ShareData = {
          title: '生活在同一天空下｜香港羽鄰守護卡',
          text: `${resolvedTitle} — #生活在同一天空下 · HONG KONG`,
          files: [file],
        };
        if (typeof navigator.canShare !== 'function' || navigator.canShare(shareData)) {
          await navigator.share(shareData);
          trackMilestone('guardian_card_created');
          setStatusMsg('感謝你把這份溫柔分享給更多香港人！');
          return;
        }
      }
      handleDownload();
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        handleDownload();
      }
    }
  }, [resolvedTitle, backdropId, handleDownload]);

  const [expandedMottos, setExpandedMottos] = useState<Record<string, boolean>>({});
  const toggleMotto = (key: string) => {
    setExpandedMottos((prev) => ({ ...prev, [key]: !prev[key] }));
    scheduleScrollTriggerRefresh(180);
  };

  return (
    <section
      id="act-5"
      ref={sectionRef}
      className="act-section act-5"
      aria-label="同一天空下、HKPDR 民間救援理念與 9:16 守護卡工作室"
    >
      <div className="container">
        {/* EDIT 5: Keep HKPDR Philosophy Section cleanly, remove '只撐' & all red-crossed channel cards */}
        <div className="hkpdr-hub hkpdr-hub--philosophy-only">
          <header className="hkpdr-hub__header">
            <p className="exif-caption">民間救援理念 · 成立於 2016 年</p>
            <h2 className="section-title">同一天空下：香港救援鳩鴿及雀鳥（HKPDR）</h2>
            <p className="section-lead">
              自 2016 年成立以來，這個全民間自發互助網絡平均每月協助逾 40 隻傷病或迷途小鳥，以四大民間信念守護香港街頭的每一雙小翅膀。
            </p>
          </header>

          {/* ITEM 8: Default-Collapsed Expandable HKPDR Motto Chips */}
          <div className="motto-strip">
            {HKPDR_MOTTOES.map((m, idx) => {
              const isOpen = Boolean(expandedMottos[m.motto_zh]);
              return (
                <div
                  key={m.motto_zh}
                  className={`motto-chip feather-glass prism-card ${isOpen ? 'motto-chip--open' : ''}`}
                >
                  <button
                    id={`motto-btn-${idx}`}
                    type="button"
                    className="motto-chip__trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleMotto(m.motto_zh)}
                  >
                    <strong>「{m.motto_zh}」</strong>
                    <span className="accordion-pill">
                      {isOpen ? '收起 ▴' : '展開理念 ▾'}
                    </span>
                  </button>
                  <div className={`glass-accordion-body ${isOpen ? 'glass-accordion-body--open' : ''}`}>
                    <div className="glass-accordion-inner">
                      {isOpen && (
                        <p className="motto-chip__body">{m.original_editorial_interpretation_zh}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* One-Tap 9:16 Hong Kong Guardian Card Studio (Custom Pledge + Zero HKPDR on Card + Synced Thumbnail #3) */}
        <div ref={studioRef} className="guardian-studio feather-glass prism-card" id="guardian-card-studio">
          <div className="guardian-studio__controls">
            <p className="exif-caption">9:16 GUARDIAN POSTER STUDIO · 1080 × 1920 PNG</p>
            <h3 className="section-subtitle">製作你的「香港羽鄰守護卡」</h3>
            <p className="editorial-body">
              揀選一張你最喜歡的香港鳩鴿實拍相片與守護宣言（或自由寫下你的心聲），一鍵生成高清 9:16 紀實海報，分享到 WhatsApp、IG Story 或 Threads。
            </p>

            <div className="studio-group">
              <span className="studio-label">1. 選擇香港羽鄰實拍底圖</span>
              <div
                className="backdrop-picker"
                style={{ visibility: studioVisible ? 'visible' : 'hidden' }}
              >
                {GUARDIAN_BACKDROPS.map((b) => (
                  <button
                    key={b.id}
                    id={`backdrop-${b.id}`}
                    type="button"
                    className={`backdrop-thumb ${b.id === backdropId ? 'backdrop-thumb--active' : ''}`}
                    onClick={() => setBackdropId(b.id)}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <span className="backdrop-thumb__media">
                      <img
                        src={b.src}
                        alt={b.label}
                        draggable={false}
                        className="backdrop-thumb__base"
                        loading="lazy"
                        decoding="async"
                        style={{
                          objectPosition: `${(b.focalX * 100).toFixed(0)}% ${(b.focalY * 100).toFixed(0)}%`,
                        }}
                      />
                      {b.overlaySprite && (
                        <img
                          src={b.overlaySprite.src}
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="backdrop-thumb__overlay"
                          loading="lazy"
                          decoding="async"
                          style={{
                            left: `${b.overlaySprite.xPct}%`,
                            top: `${b.overlaySprite.yPct}%`,
                            width: `${b.overlaySprite.widthPct}%`,
                            transform: `translate(-50%, -50%) rotate(${b.overlaySprite.rotateDeg}deg)`,
                          }}
                        />
                      )}
                    </span>
                    <span className="backdrop-thumb__label">{b.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="studio-group">
              <span className="studio-label">2. 選擇守護宣言</span>
              <div className="pledge-picker">
                {GUARDIAN_PLEDGES.map((p) => (
                  <button
                    key={p.id}
                    id={`pledge-${p.id}`}
                    type="button"
                    className={`pledge-option ${p.id === pledgeId ? 'pledge-option--active' : ''}`}
                    onClick={() => setPledgeId(p.id)}
                  >
                    <strong>{p.title}</strong>
                    <span>{p.subtitle}</span>
                  </button>
                ))}

                {/* FIX 4: 4th Selectable Custom Blank Pledge Option */}
                <button
                  id="pledge-custom"
                  type="button"
                  className={`pledge-option ${isCustomPledge ? 'pledge-option--active' : ''}`}
                  onClick={() => setPledgeId('custom')}
                >
                  <strong>自訂我的守護語句（自由輸入）</strong>
                  <span>寫下屬於你對香港原鴿與雀鳥的一句話</span>
                </button>
              </div>

              {isCustomPledge && (
                <div className="custom-pledge-fields" id="custom-pledge-fields">
                  <div className="custom-field-row">
                    <label htmlFor="custom-pledge-title" className="custom-field-label">
                      自訂主句（上限 20 字，可按 Enter 手動換行）
                    </label>
                    <textarea
                      id="custom-pledge-title"
                      rows={2}
                      maxLength={20}
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="例如：願每雙羽翼都能安心起降"
                      className="district-input custom-pledge-textarea"
                    />
                  </div>
                  <div className="custom-field-row">
                    <label htmlFor="custom-pledge-subtitle" className="custom-field-label">
                      補充小字（選填，上限 40 字）
                    </label>
                    <input
                      id="custom-pledge-subtitle"
                      type="text"
                      maxLength={40}
                      value={customSubtitle}
                      onChange={(e) => setCustomSubtitle(e.target.value)}
                      placeholder="例如：慢下腳步，欣賞城市裡的溫柔鄰居"
                      className="district-input custom-pledge-input"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="studio-group">
              <label htmlFor="guardian-district-input" className="studio-label">
                3. 你的社區／署名（選填）
              </label>
              <input
                id="guardian-district-input"
                type="text"
                maxLength={14}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="例如：尖沙咀街坊、旺角愛鳥人"
                className="district-input"
              />
            </div>

            <div className="studio-actions">
              <button
                id="btn-download-guardian"
                type="button"
                className="btn-amber"
                onClick={handleDownload}
              >
                一鍵下載 9:16 高清守護卡（PNG）
              </button>
              <button
                id="btn-share-guardian"
                type="button"
                className="btn-teal-outline"
                onClick={handleShare}
              >
                分享到 WhatsApp / IG Story / Threads
              </button>
            </div>
            {statusMsg && (
              <p className="studio-status" role="status">
                {statusMsg}
              </p>
            )}
          </div>

          <div className="guardian-studio__preview">
            <div
              ref={cardTiltRef}
              id="guardian-foil-card"
              data-card-title={resolvedTitle}
              data-card-footer="#生活在同一天空下 · HONG KONG"
              className={`guardian-foil-card ${foilTilt.active ? 'guardian-foil-card--active' : ''}`}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              onContextMenu={(e) => e.preventDefault()}
              style={
                {
                  transform: reducedMotion
                    ? 'none'
                    : `perspective(1100px) rotateX(${foilTilt.rx.toFixed(2)}deg) rotateY(${foilTilt.ry.toFixed(2)}deg)`,
                  '--sheen-x': `${foilTilt.sx.toFixed(1)}%`,
                  '--sheen-y': `${foilTilt.sy.toFixed(1)}%`,
                } as React.CSSProperties
              }
            >
              <canvas
                ref={canvasRef}
                className="guardian-canvas-preview"
                aria-label="9:16 香港羽鄰守護卡即時預覽"
                onContextMenu={(e) => e.preventDefault()}
              />
              {!reducedMotion && <div className="guardian-foil-sheen" aria-hidden="true" />}
              <div className="guardian-foil-rim" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Footer & Verified Research / HKPDR Sources (ITEMS 4 & 5: Clean label, ZERO audio listings) */}
        <footer className="site-footer" role="contentinfo">
          <div className="footer-top">
            <div>
              <p className="footer-brand">生活在同一天空下｜香港鳩鴿與雀鳥紀實互動特輯</p>
              <p className="footer-note">
                鳥類科學研究、香港公共衞生監測數據及 HKPDR 官方資料均取自經核實之公開文獻與紀錄。
              </p>
            </div>
            <button
              id="btn-toggle-sources"
              type="button"
              className="btn-ghost-dark"
              onClick={() => setSourcesOpen((v) => !v)}
              aria-expanded={sourcesOpen}
            >
              {sourcesOpen ? '參考文獻／來源 −' : '參考文獻／來源 +'}
            </button>
          </div>

          {sourcesOpen && (
            <div className="sources-drawer">
              <p className="exif-caption sources-subhead">VERIFIED RESEARCH & HKPDR SOURCES · 核實研究與官方渠道</p>
              <ul className="sources-list">
                {VERIFIED_SOURCE_SUMMARY.sources.map((src) => (
                  <li key={src.url}>
                    <a href={src.url} target="_blank" rel="noopener noreferrer">
                      {src.title || src.url}
                    </a>
                    <span className="exif-caption">
                      {' '}
                      · {src.publisher} · {src.retrieved_at}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </footer>
      </div>
    </section>
  );
};
