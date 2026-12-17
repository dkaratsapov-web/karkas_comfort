#!/usr/bin/env node
/**
 * Универсальный быстрый генератор Сторис (Историй) для Яндекс Карт / Яндекс Бизнеса
 * в дизайн-системе «Чертёж» («Каркас Комфорт»).
 *
 * Формат: 1080×1920 (9:16), baseline JPEG, строгие безопасные зоны Яндекс Карт:
 *   - top safe:  260 px (прогресс-бар, аватар, название компании, крестик)
 *   - bottom safe: 360 px (подпись истории, градиент, кнопка CTA «Подробнее»)
 *   - side safe: 56 px
 * Правила модерации Яндекс Бизнеса:
 *   - без телефонов, URL, ссылок, QR-кодов
 *   - без ALL CAPS (обычный регистр)
 *   - без эмодзи и лишних восклицательных знаков
 *
 * Запуск:
 *   docs/yandex-maps/stories/gen-story.sh --config <story.json>
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");

const W = 1080;
const H = 1920;

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--config") out.config = argv[++i];
    else if (a === "--out") out.outDir = argv[++i];
    else if (a === "--preview") out.previewPath = argv[++i];
  }
  return out;
}

function toDataUri(filePath, mime) {
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(ROOT, filePath);
  const buf = fs.readFileSync(abs);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

function loadBrandLogoSvg(onDark = false) {
  const rel = onDark ? "assets/img/logo-h-on-dark.svg" : "assets/img/logo-h.svg";
  let svg = fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  if (!onDark) {
    // Повышаем контраст бронзы на светлой бумаге
    svg = svg.replace(/#F9B233/gi, "#9E6914").replace(/#f9b233/gi, "#9E6914");
  }
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function baseCss(fontUri) {
  return `
    @font-face {
      font-family: 'Onest';
      src: url('${fontUri}') format('woff2');
      font-weight: 100 900;
      font-style: normal;
      font-display: block;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${W}px;
      height: ${H}px;
      overflow: hidden;
      font-family: 'Onest', -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      position: relative;
      width: ${W}px;
      height: ${H}px;
      background-color: #EFECE6;
      background-image:
        linear-gradient(to right, rgba(26, 29, 33, 0.04) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(26, 29, 33, 0.04) 1px, transparent 1px);
      background-size: 54px 54px;
      color: #1A1D21;
      overflow: hidden;
    }
    .canvas.dark {
      background-color: #171A1E;
      background-image:
        linear-gradient(to right, rgba(255, 255, 255, 0.04) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
      color: #F4F2ED;
    }
    /* Рабочая безопасная зона Яндекс Карт: top 260px, bottom 360px, left/right 56px */
    .safe {
      position: absolute;
      top: 260px;
      left: 56px;
      right: 56px;
      bottom: 360px;
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .dim-row {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 18px;
      flex-shrink: 0;
    }
    .dim-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #9E6914;
      flex-shrink: 0;
    }
    .canvas.dark .dim-dot { background: #E3A73B; }
    .dim-line {
      height: 1.5px;
      flex: 1;
      background: rgba(26, 29, 33, 0.22);
    }
    .canvas.dark .dim-line { background: rgba(244, 242, 237, 0.2); }
    .dim-label {
      font-size: 24px;
      font-weight: 600;
      letter-spacing: 0.01em;
      color: #7D520D;
      white-space: nowrap;
    }
    .canvas.dark .dim-label { color: #E3A73B; }
    .dim-step {
      font-size: 22px;
      font-weight: 600;
      color: #5C646E;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .canvas.dark .dim-step { color: #A6AEB8; }

    .frame {
      position: relative;
      background: #FFFFFF;
      padding: 14px;
      border: 1px solid rgba(26, 29, 33, 0.13);
      box-shadow: 0 18px 40px rgba(26, 29, 33, 0.08);
      min-width: 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }
    .canvas.dark .frame {
      background: #22262C;
      border: 1px solid rgba(227, 167, 59, 0.35);
      box-shadow: 0 22px 48px rgba(0, 0, 0, 0.45);
    }
    .pic-inner {
      position: relative;
      width: 100%;
      height: 100%;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      background: #DDD8CE;
    }
    .pic-inner img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .pic-tag {
      position: absolute;
      left: 16px;
      bottom: 16px;
      background: rgba(23, 26, 30, 0.82);
      color: #F4F2ED;
      font-size: 21px;
      font-weight: 500;
      padding: 8px 16px;
      border-left: 3px solid #E3A73B;
      backdrop-filter: blur(4px);
    }

    /* Текстовые стили */
    .h1-cover {
      font-size: 70px;
      font-weight: 700;
      line-height: 1.06;
      letter-spacing: -0.02em;
      color: #1A1D21;
    }
    .h1-accent {
      color: #8F5D0F;
    }
    .h2-slide {
      font-size: 50px;
      font-weight: 700;
      line-height: 1.1;
      letter-spacing: -0.015em;
      color: #1A1D21;
      margin-bottom: 12px;
    }
    .canvas.dark .h2-slide {
      color: #FFFFFF;
    }
    .lead-text {
      font-size: 27px;
      font-weight: 400;
      line-height: 1.38;
      color: #444C56;
    }
    .canvas.dark .lead-text {
      color: #C7CDD6;
    }

    /* Табы на обложке */
    .specs-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0;
      border: 1px solid rgba(26, 29, 33, 0.16);
      background: #FFFFFF;
      margin-top: 26px;
      flex-shrink: 0;
    }
    .spec-cell {
      padding: 20px 22px;
      border-right: 1px solid rgba(26, 29, 33, 0.14);
    }
    .spec-cell:last-child { border-right: none; }
    .spec-k {
      font-size: 20px;
      font-weight: 500;
      color: #67707B;
      margin-bottom: 6px;
    }
    .spec-v {
      font-size: 32px;
      font-weight: 700;
      color: #1A1D21;
      line-height: 1.15;
    }

    /* Сетка 2 фото на слайдах 2-5 */
    .two-photos {
      display: flex;
      flex-direction: column;
      gap: 20px;
      flex: 1;
      min-height: 0;
      margin-top: 24px;
    }
    .two-photos .p-top {
      flex: 1.32;
      min-height: 0;
    }
    .two-photos .p-bot {
      flex: 1;
      min-height: 0;
    }

    /* Буллиты на финале */
    .checks {
      display: flex;
      flex-direction: column;
      gap: 18px;
      margin-top: 28px;
    }
    .check-item {
      display: flex;
      align-items: flex-start;
      gap: 18px;
      font-size: 27px;
      line-height: 1.32;
      color: #E5E7EB;
    }
    .check-mark {
      width: 28px;
      height: 28px;
      margin-top: 4px;
      border: 2px solid #E3A73B;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: #E3A73B;
      font-size: 18px;
      font-weight: 700;
    }
    .cta-hint {
      margin-top: auto;
      padding-top: 26px;
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .cta-hint-text {
      font-size: 26px;
      font-weight: 600;
      color: #F4F2ED;
      line-height: 1.3;
    }
    .cta-hint-sub {
      font-size: 22px;
      font-weight: 400;
      color: #A6AEB8;
      margin-top: 4px;
    }
    .cta-arrow {
      width: 66px;
      height: 66px;
      border: 2px solid #E3A73B;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .corner-tl, .corner-br {
      position: absolute;
      width: 22px;
      height: 22px;
      pointer-events: none;
    }
    .corner-tl {
      top: 236px; left: 36px;
      border-top: 2px solid rgba(158, 105, 20, 0.55);
      border-left: 2px solid rgba(158, 105, 20, 0.55);
    }
    .corner-br {
      bottom: 336px; right: 36px;
      border-bottom: 2px solid rgba(158, 105, 20, 0.55);
      border-right: 2px solid rgba(158, 105, 20, 0.55);
    }
    .canvas.dark .corner-tl, .canvas.dark .corner-br {
      border-color: rgba(227, 167, 59, 0.55);
    }
  `;
}

function renderSlideHtml(slide, idx, total, fontUri, logoLight, logoDark) {
  const stepStr = `${String(idx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

  if (slide.type === "cover") {
    const imgUri = toDataUri(slide.photo, "image/jpeg");
    const pos = slide.photoPos || "50% 45%";
    const specsHtml = (slide.specs || [])
      .map(
        (s) => `
      <div class="cover-spec">
        <div class="cover-spec-k">${esc(s.label)}</div>
        <div class="cover-spec-v">${esc(s.value)}</div>
      </div>`
      )
      .join("");
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${baseCss(fontUri)}
      .cover-bg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: ${esc(pos)};
        display: block;
      }
      .cover-scrim-top {
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 320px;
        background: linear-gradient(to bottom, rgba(16, 19, 23, 0.52) 0%, rgba(16, 19, 23, 0) 100%);
      }
      .cover-scrim-bot {
        position: absolute;
        left: 0; right: 0; bottom: 0;
        height: 1040px;
        background: linear-gradient(to top, rgba(14, 17, 21, 0.94) 0%, rgba(14, 17, 21, 0.82) 48%, rgba(14, 17, 21, 0.35) 76%, rgba(14, 17, 21, 0) 100%);
      }
      .cover-frame {
        position: absolute;
        inset: 34px;
        border: 1px solid rgba(255, 255, 255, 0.22);
        pointer-events: none;
      }
      .cover-safe {
        position: absolute;
        top: 260px;
        left: 56px;
        right: 56px;
        bottom: 360px;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
      }
      .cover-pill {
        align-self: flex-start;
        background: rgba(23, 26, 30, 0.72);
        border: 1px solid rgba(227, 167, 59, 0.65);
        color: #F4F2ED;
        font-size: 22px;
        font-weight: 500;
        padding: 10px 20px;
        margin-bottom: auto;
        backdrop-filter: blur(6px);
      }
      .cover-dim {
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 16px;
      }
      .cover-dim-dot { width: 9px; height: 9px; border-radius: 50%; background: #E3A73B; flex-shrink: 0; }
      .cover-dim-label { font-size: 25px; font-weight: 600; color: #F1BE59; white-space: nowrap; }
      .cover-dim-line { height: 1.5px; flex: 1; background: rgba(255, 255, 255, 0.32); }
      .cover-h1 {
        font-size: 82px;
        font-weight: 700;
        line-height: 1.04;
        letter-spacing: -0.02em;
        color: #FFFFFF;
        text-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
      }
      .cover-h1-sub {
        font-size: 42px;
        font-weight: 500;
        color: #E5E7EB;
        margin-top: 10px;
      }
      .cover-specs {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        border: 1px solid rgba(255, 255, 255, 0.24);
        background: rgba(20, 24, 29, 0.68);
        backdrop-filter: blur(8px);
        margin-top: 30px;
      }
      .cover-spec {
        padding: 20px 22px;
        border-right: 1px solid rgba(255, 255, 255, 0.18);
      }
      .cover-spec:last-child { border-right: none; }
      .cover-spec-k { font-size: 20px; color: #B8C0CC; margin-bottom: 6px; }
      .cover-spec-v { font-size: 32px; font-weight: 700; color: #FFFFFF; line-height: 1.15; }
    </style></head><body>
      <div class="canvas dark">
        <img class="cover-bg" src="${imgUri}" alt="">
        <div class="cover-scrim-top"></div>
        <div class="cover-scrim-bot"></div>
        <div class="cover-frame"></div>
        <div class="safe cover-safe">
          ${slide.badge ? `<div class="cover-pill">${esc(slide.badge)}</div>` : ""}
          <div class="cover-dim">
            <div class="cover-dim-dot"></div>
            <div class="cover-dim-label">${esc(slide.eyebrow || "Реализованный объект")}</div>
            <div class="cover-dim-line"></div>
          </div>
          <div class="cover-h1">${esc(slide.titleLine1)}</div>
          <div class="cover-h1-sub">${esc(slide.titleLine2)}</div>
          <div class="cover-specs">${specsHtml}</div>
        </div>
      </div>
    </body></html>`;
  }

  if (slide.type === "two-photo") {
    const img1 = toDataUri(slide.photos[0].src, "image/jpeg");
    const img2 = toDataUri(slide.photos[1].src, "image/jpeg");
    const p1 = slide.photos[0].pos || "50% 50%";
    const p2 = slide.photos[1].pos || "50% 50%";
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${baseCss(fontUri)}</style></head><body>
      <div class="canvas">
        <div class="corner-tl"></div>
        <div class="corner-br"></div>
        <div class="safe">
          <div class="dim-row">
            <div class="dim-dot"></div>
            <div class="dim-label">${esc(slide.eyebrow)}</div>
            <div class="dim-line"></div>
            <div class="dim-step">${esc(stepStr)}</div>
          </div>
          <div class="h2-slide">${esc(slide.title)}</div>
          <div class="lead-text">${esc(slide.lead)}</div>
          <div class="two-photos">
            <div class="frame p-top">
              <div class="pic-inner">
                <img src="${img1}" style="object-position:${esc(p1)};" alt="">
                ${slide.photos[0].tag ? `<div class="pic-tag">${esc(slide.photos[0].tag)}</div>` : ""}
              </div>
            </div>
            <div class="frame p-bot">
              <div class="pic-inner">
                <img src="${img2}" style="object-position:${esc(p2)};" alt="">
                ${slide.photos[1].tag ? `<div class="pic-tag">${esc(slide.photos[1].tag)}</div>` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>
    </body></html>`;
  }

  if (slide.type === "cta") {
    const imgUri = toDataUri(slide.photo, "image/jpeg");
    const pos = slide.photoPos || "50% 50%";
    const checksHtml = (slide.bullets || [])
      .map(
        (b) => `
      <div class="check-item">
        <div class="check-mark">&#10003;</div>
        <div>${esc(b)}</div>
      </div>`
      )
      .join("");
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${baseCss(fontUri)}</style></head><body>
      <div class="canvas dark">
        <div class="corner-tl"></div>
        <div class="corner-br"></div>
        <div class="safe">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:22px;flex-shrink:0;">
            <img src="${logoDark}" style="height:54px;width:auto;display:block;" alt="">
            <div class="dim-step">${esc(stepStr)}</div>
          </div>
          <div class="frame" style="height:460px;flex-shrink:0;margin-bottom:30px;">
            <div class="pic-inner">
              <img src="${imgUri}" style="object-position:${esc(pos)};" alt="">
              ${slide.badge ? `<div class="pic-tag">${esc(slide.badge)}</div>` : ""}
            </div>
          </div>
          <div class="dim-row" style="margin-bottom:16px;">
            <div class="dim-dot"></div>
            <div class="dim-label">${esc(slide.eyebrow)}</div>
            <div class="dim-line"></div>
          </div>
          <div class="h2-slide" style="font-size:54px;">${esc(slide.title)}</div>
          <div class="checks" style="gap:22px;margin-top:30px;">${checksHtml}</div>
          <div class="cta-hint">
            <div>
              <div class="cta-hint-text">${esc(slide.ctaTitle || "Нажмите «Подробнее» ниже")}</div>
              <div class="cta-hint-sub">${esc(slide.ctaSub || "Откроется страница объекта с фото и расчётом")}</div>
            </div>
            <div class="cta-arrow">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#E3A73B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <polyline points="19 12 12 19 5 12"></polyline>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </body></html>`;
  }

  throw new Error(`Unknown slide type: ${slide.type}`);
}

async function auditSlide(page) {
  return await page.evaluate(() => {
    const safe = document.querySelector(".safe");
    const sr = safe.getBoundingClientRect();
    let clipped = 0;
    let outOfSafe = 0;
    const els = safe.querySelectorAll("div, img, span");
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.top < 258 || r.bottom > 1564 || r.left < 50 || r.right > 1030) {
        outOfSafe++;
      }
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflow !== "visible") {
        // ignore pic-inner image crop
        if (!el.classList.contains("pic-inner")) clipped++;
      }
    }
    return { safeRect: { top: Math.round(sr.top), bottom: Math.round(sr.bottom), height: Math.round(sr.height) }, clipped, outOfSafe };
  });
}

function buildPreviewSheetHtml(cfg, slidePaths, fontUri) {
  const slideUris = slidePaths.map((p) => toDataUri(p, "image/jpeg"));
  const thumbs = cfg.carouselMock || [];
  const thumbHtml = thumbs
    .map((t, i) => {
      const uri = i === 0 ? slideUris[0] : toDataUri(t.photo, "image/jpeg");
      return `
      <div class="ym-story ${i === 0 ? "active" : ""}">
        <img src="${uri}" alt="">
        <div class="ym-story-grad"></div>
        <div class="ym-story-title">${esc(t.name)}</div>
      </div>`;
    })
    .join("");

  const cardsHtml = slideUris
    .map(
      (uri, i) => `
    <div class="slide-wrap">
      <div class="slide-cap">Слайд ${i + 1}${i === 0 ? " · Обложка ветки" : i === slideUris.length - 1 ? " · Финал + CTA" : ""}</div>
      <div class="slide-box">
        <img src="${uri}" alt="">
        ${
          i === 0
            ? `<div class="ym-ui-top">
                 <div class="bars"><span></span><span></span><span></span><span></span><span></span><span></span></div>
                 <div class="ym-head"><div class="av">КК</div><span>Каркас Комфорт</span><span class="x">×</span></div>
               </div>
               <div class="ym-ui-bot">
                 <div class="ym-btn">Подробнее</div>
               </div>`
            : i === slideUris.length - 1
            ? `<div class="ym-ui-top">
                 <div class="bars"><span class="done"></span><span class="done"></span><span class="done"></span><span class="done"></span><span class="done"></span><span></span></div>
                 <div class="ym-head"><div class="av">КК</div><span>Каркас Комфорт</span><span class="x">×</span></div>
               </div>
               <div class="ym-ui-bot">
                 <div class="ym-btn">Подробнее</div>
               </div>`
            : `<div class="safe-zone-top"></div><div class="safe-zone-bot"></div>`
        }
      </div>
    </div>`
    )
    .join("");

  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
    @font-face { font-family: 'Onest'; src: url('${fontUri}') format('woff2'); font-weight: 100 900; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1920px;
      background: #121519;
      color: #F4F2ED;
      font-family: 'Onest', sans-serif;
      padding: 36px 40px 44px;
    }
    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 28px;
      border-bottom: 1px solid rgba(255,255,255,0.12);
      padding-bottom: 20px;
    }
    .top-bar h1 { font-size: 32px; font-weight: 700; }
    .top-bar p { font-size: 17px; color: #9DA5B0; margin-top: 6px; }
    .pill { font-size: 15px; background: rgba(227,167,59,0.16); color: #F1BE59; padding: 8px 16px; border: 1px solid rgba(227,167,59,0.35); border-radius: 6px; }

    .mock-card {
      background: #FFFFFF;
      color: #1A1D21;
      border-radius: 18px;
      padding: 22px 26px 26px;
      margin-bottom: 34px;
    }
    .mock-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }
    .mock-head strong { font-size: 20px; }
    .mock-head span { font-size: 14px; color: #6B7280; }
    .ym-row {
      display: flex;
      gap: 16px;
      align-items: stretch;
    }
    .ym-story {
      position: relative;
      width: 158px;
      height: 212px;
      border-radius: 16px;
      overflow: hidden;
      border: 2px solid #E5E7EB;
      flex-shrink: 0;
      background: #EFECE6;
    }
    .ym-story.active {
      border: 3px solid #FC3F1D;
      box-shadow: 0 8px 20px rgba(252,63,29,0.22);
    }
    .ym-story img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: 50% 35%;
    }
    .ym-story-grad {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.18) 38%, transparent 62%);
    }
    .ym-story-title {
      position: absolute;
      left: 10px;
      right: 10px;
      bottom: 10px;
      color: #FFFFFF;
      font-size: 14px;
      font-weight: 600;
      line-height: 1.2;
    }
    .mock-note {
      flex: 1;
      background: #F6F4EF;
      border-radius: 12px;
      padding: 18px 22px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 8px;
      font-size: 15px;
      color: #374151;
      line-height: 1.45;
    }
    .mock-note b { color: #111827; }

    .slides-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 20px;
    }
    .slide-cap {
      font-size: 14px;
      font-weight: 600;
      color: #D1D5DB;
      margin-bottom: 10px;
    }
    .slide-box {
      position: relative;
      width: 100%;
      aspect-ratio: 9 / 16;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,0.15);
      background: #000;
    }
    .slide-box img {
      width: 100%;
      height: 100%;
      display: block;
    }
    /* Симуляция UI Яндекс Карт на 1 и 6 слайде */
    .ym-ui-top {
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 13.5%;
      background: linear-gradient(to bottom, rgba(0,0,0,0.55), transparent);
      padding: 10px 10px 0;
    }
    .bars { display: flex; gap: 3px; margin-bottom: 8px; }
    .bars span { flex: 1; height: 2.5px; background: rgba(255,255,255,0.4); border-radius: 2px; }
    .bars span:first-child, .bars span.done { background: #FFFFFF; }
    .ym-head { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #FFF; font-weight: 600; }
    .ym-head .av { width: 22px; height: 22px; border-radius: 50%; background: #E3A73B; color: #111; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 800; }
    .ym-head .x { margin-left: auto; font-size: 16px; opacity: 0.85; }
    .ym-ui-bot {
      position: absolute;
      bottom: 0; left: 0; right: 0;
      height: 18.75%;
      background: linear-gradient(to top, rgba(0,0,0,0.62), transparent);
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding: 0 14px 16px;
    }
    .ym-btn {
      width: 100%;
      background: #1A73E8;
      background: #3B82F6;
      color: #FFFFFF;
      text-align: center;
      padding: 9px 0;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
    }
    /* Пунктир безопасных зон на слайдах 2-5 */
    .safe-zone-top {
      position: absolute; top: 0; left: 0; right: 0; height: 13.54%;
      border-bottom: 1.5px dashed rgba(252, 63, 29, 0.75);
      background: rgba(252, 63, 29, 0.08);
    }
    .safe-zone-bot {
      position: absolute; bottom: 0; left: 0; right: 0; height: 18.75%;
      border-top: 1.5px dashed rgba(252, 63, 29, 0.75);
      background: rgba(252, 63, 29, 0.08);
    }
  </style></head><body>
    <div class="top-bar">
      <div>
        <h1>Сторис Яндекс Карт — эталон ветки «${esc(cfg.storyName)}»</h1>
        <p>Формат 1080×1920 (9:16) · Безопасные зоны: верх 260 px / низ 360 px · Кнопка «Подробнее» → ${esc(cfg.ctaUrl)}</p>
      </div>
      <div class="pill">Дизайн-система «Чертёж» · Модерация Яндекс Бизнеса OK</div>
    </div>
    <div class="mock-card">
      <div class="mock-head">
        <strong>Так блок «Истории» будет выглядеть в карточке «Каркас Комфорт» на Яндекс Картах</strong>
        <span>В карусели видно до 10 веток · 1 ветка = 1 реальный построенный объект</span>
      </div>
      <div class="ym-row">
        ${thumbHtml}
        <div class="mock-note">
          <div><b>Красная рамка</b> — текущая ветка «${esc(cfg.storyName)}» (1-й слайд автоматически становится обложкой в карусели).</div>
          <div><b>Рядом</b> — как выстроится вся линейка из ваших реальных объектов (Олбово, Гришкино, Неготино, Заволжский, Удомля, Поддубье и др.) в едином стиле.</div>
          <div><b>Ниже</b> — все 6 слайдов ветки: на 1-м и 6-м наложен интерфейс Яндекс Карт (шапка + кнопка «Подробнее»), на 2–5 — пунктир безопасных зон.</div>
        </div>
      </div>
    </div>
    <div class="slides-grid">${cardsHtml}</div>
  </body></html>`;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.config) {
    console.error("Usage: gen-story.sh --config <story.json>");
    process.exit(1);
  }
  const cfg = JSON.parse(fs.readFileSync(args.config, "utf8"));
  const outDir = path.resolve(ROOT, args.outDir || cfg.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const fontUri = toDataUri("assets/fonts/onest-wght.woff2", "font/woff2");
  const logoLight = loadBrandLogoSvg(false);
  const logoDark = loadBrandLogoSvg(true);

  const t0 = Date.now();
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const slidePaths = [];

    const results = await Promise.all(
      cfg.slides.map(async (slide, idx) => {
        const page = await context.newPage();
        const html = renderSlideHtml(slide, idx, cfg.slides.length, fontUri, logoLight, logoDark);
        await page.setContent(html, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        const audit = await auditSlide(page);
        const outPath = path.join(outDir, slide.file);
        await page.screenshot({ path: outPath, type: "jpeg", quality: 92 });
        await page.close();
        const kb = Math.round(fs.statSync(outPath).size / 1024);
        return { idx, file: slide.file, outPath, kb, audit };
      })
    );

    results.sort((a, b) => a.idx - b.idx);
    for (const r of results) {
      slidePaths.push(r.outPath);
      console.log(`${r.file} (${r.kb} KB) | clipped=${r.audit.clipped} outOfSafe=${r.audit.outOfSafe}`);
    }

    const previewPath = path.resolve(ROOT, args.previewPath || cfg.previewPath || path.join(outDir, "preview-sheet.jpg"));
    const pPage = await browser.newPage({ viewport: { width: 1920, height: 1020 }, deviceScaleFactor: 1 });
    await pPage.setContent(buildPreviewSheetHtml(cfg, slidePaths, fontUri), { waitUntil: "networkidle" });
    await pPage.evaluate(() => document.fonts.ready);
    await pPage.screenshot({ path: previewPath, type: "jpeg", quality: 90, fullPage: true });
    await pPage.close();
    console.log(`Preview saved: ${previewPath} (${Math.round(fs.statSync(previewPath).size / 1024)} KB) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
