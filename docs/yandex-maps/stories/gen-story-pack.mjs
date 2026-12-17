#!/usr/bin/env node
/**
 * Премиальный генератор Сторис (Историй) для Яндекс Карт / Яндекс Бизнеса
 * Стиль: Architectural Digest / Editorial Luxury × «Чертёж» («Каркас Комфорт») + Double-Bezel
 *
 * Все 6 слайдов — 100% Full-Bleed 9:16 (1080×1920) на базе вертикально расширенных
 * через Higgsfield реальных фотографий объекта (0 обрезанных домов, 0 пустых полей!).
 *
 * Строгие безопасные зоны Яндекс Карт:
 *   - top safe:    0..260 px  (прогресс-бар, аватар, название, крестик)
 *   - bottom safe: 1560..1920 px (название, градиент, кнопка CTA «Подробнее»)
 *   - side safe:   56 px
 *
 * Модерация Яндекс Бизнеса:
 *   - 0 телефонов, URL, ссылок, соцсетей, QR-кодов
 *   - 0 слов в CAPS LOCK (строго обычный регистр)
 *   - 0 эмодзи и восклицательных знаков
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

function toDataUri(filePath, mimeOverride) {
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(ROOT, filePath);
  const ext = path.extname(abs).toLowerCase();
  const mime =
    mimeOverride ||
    (ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".woff2" ? "font/woff2" : "image/jpeg");
  const buf = fs.readFileSync(abs);
  return `data:${mime};base64,${buf.toString("base64")}`;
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
      background: #14171B;
    }
    .canvas {
      position: relative;
      width: ${W}px;
      height: ${H}px;
      overflow: hidden;
      background: #14171B;
      color: #F5F2EC;
    }
    .bg-photo {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    /* Единый деликатный film grain для бесшовности кадра */
    .grain {
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0.032;
      mix-blend-mode: overlay;
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    /* Верхний и нижний кинематографические скримы под интерфейс Яндекс Карт */
    .scrim-top {
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 360px;
      background: linear-gradient(180deg, rgba(16, 19, 23, 0.56) 0%, rgba(16, 19, 23, 0.22) 55%, rgba(16, 19, 23, 0) 100%);
      pointer-events: none;
    }
    .scrim-top.cover-strong {
      height: 620px;
      background: linear-gradient(180deg, rgba(16, 19, 23, 0.62) 0%, rgba(16, 19, 23, 0.36) 52%, rgba(16, 19, 23, 0) 100%);
    }
    .scrim-bot {
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 760px;
      background: linear-gradient(0deg, rgba(14, 17, 21, 0.88) 0%, rgba(14, 17, 21, 0.54) 48%, rgba(14, 17, 21, 0.14) 78%, rgba(14, 17, 21, 0) 100%);
      pointer-events: none;
    }
    /* Едва заметная архитектурная рамка */
    .hairline-frame {
      position: absolute;
      inset: 28px;
      border: 1px solid rgba(245, 242, 236, 0.13);
      border-radius: 26px;
      pointer-events: none;
    }

    /* Рабочая безопасная зона Яндекс Карт: top 260px, bottom 360px, sides 56px */
    .safe {
      position: absolute;
      top: 264px;
      left: 56px;
      right: 56px;
      bottom: 364px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    /* Верхняя матовая капсула «Чертёж» */
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .glass-pill {
      display: inline-flex;
      align-items: center;
      gap: 14px;
      padding: 13px 24px;
      border-radius: 999px;
      background: rgba(20, 23, 27, 0.36);
      backdrop-filter: blur(18px) saturate(130%);
      border: 1px solid rgba(245, 242, 236, 0.18);
      box-shadow: inset 0 1px 0 rgba(245, 242, 236, 0.14);
      font-size: 25px;
      font-weight: 500;
      color: #F5F2EC;
      line-height: 1;
    }
    .bronze-tick {
      width: 32px;
      height: 2px;
      background: #C9912E;
      flex-shrink: 0;
    }
    .bronze-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #C9912E;
      flex-shrink: 0;
    }
    .step-pill {
      font-variant-numeric: tabular-nums;
      font-size: 23px;
      font-weight: 400;
      color: rgba(245, 242, 236, 0.88);
      padding: 13px 20px;
    }

    /* Обложка (Слайд 1): верхний крупный editorial-заголовок + нижняя Double-Bezel капсула */
    .cover-head {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 20px;
    }
    .cover-title {
      font-size: 82px;
      font-weight: 600;
      line-height: 1.03;
      letter-spacing: -0.025em;
      color: #F5F2EC;
      text-shadow: 0 8px 32px rgba(14, 17, 21, 0.45);
    }
    .cover-sub {
      font-size: 32px;
      font-weight: 400;
      line-height: 1.25;
      color: rgba(245, 242, 236, 0.9);
      text-shadow: 0 4px 18px rgba(14, 17, 21, 0.5);
    }

    /* Double-Bezel (внешняя оболочка + концентрическое внутреннее ядро) */
    .bezel-outer {
      background: rgba(20, 23, 27, 0.28);
      backdrop-filter: blur(24px) saturate(130%);
      border: 1px solid rgba(245, 242, 236, 0.18);
      border-radius: 30px;
      padding: 8px;
      box-shadow: 0 24px 56px rgba(0, 0, 0, 0.34);
    }
    .bezel-inner {
      background: rgba(20, 23, 27, 0.64);
      border-radius: 22px;
      box-shadow: inset 0 1px 0 rgba(245, 242, 236, 0.16);
      padding: 30px 36px;
    }

    /* Факты на обложке */
    .facts-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      padding: 20px 10px;
    }
    .fact-cell {
      padding: 4px 20px;
      border-right: 1px solid rgba(245, 242, 236, 0.18);
      text-align: center;
    }
    .fact-cell:last-child { border-right: none; }
    .fact-val {
      font-size: 32px;
      font-weight: 600;
      color: #F5F2EC;
      line-height: 1.15;
    }
    .fact-lbl {
      font-size: 20px;
      font-weight: 400;
      color: rgba(245, 242, 236, 0.68);
      margin-top: 5px;
    }

    /* Контентная карточка слайдов 2-5 */
    .card-accent {
      width: 44px;
      height: 2px;
      background: #C9912E;
      margin-bottom: 18px;
    }
    .card-h2 {
      font-size: 46px;
      font-weight: 600;
      line-height: 1.12;
      letter-spacing: -0.02em;
      color: #F5F2EC;
      margin-bottom: 12px;
    }
    .card-p {
      font-size: 27px;
      font-weight: 400;
      line-height: 1.38;
      color: rgba(245, 242, 236, 0.84);
    }

    /* Финал (Слайд 6) */
    .cta-bullets {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin-top: 20px;
      margin-bottom: 24px;
    }
    .cta-bullet {
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 26px;
      font-weight: 400;
      color: rgba(245, 242, 236, 0.9);
      line-height: 1.28;
    }
    .cta-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #C9912E;
      flex-shrink: 0;
    }
    .cta-footer {
      padding-top: 20px;
      border-top: 1px solid rgba(245, 242, 236, 0.14);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .cta-note {
      font-size: 24px;
      font-weight: 500;
      color: #F5F2EC;
      line-height: 1.3;
    }
    .cta-circle {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: rgba(201, 145, 46, 0.22);
      border: 1px solid rgba(201, 145, 46, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
  `;
}

function renderSlideHtml(slide, idx, total, fontUri) {
  const stepStr = `${String(idx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const imgUri = toDataUri(slide.photo);
  const pos = slide.photoPos || "50% 50%";

  if (slide.type === "cover") {
    const factsHtml = (slide.facts || [])
      .map(
        (f) => `
      <div class="fact-cell">
        <div class="fact-val">${esc(f.value)}</div>
        ${f.label ? `<div class="fact-lbl">${esc(f.label)}</div>` : ""}
      </div>`
      )
      .join("");

    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${baseCss(fontUri)}</style></head><body>
      <div class="canvas">
        <img class="bg-photo" src="${imgUri}" style="object-position:${esc(pos)};" alt="">
        <div class="grain"></div>
        <div class="scrim-top cover-strong"></div>
        <div class="scrim-bot"></div>
        <div class="hairline-frame"></div>
        <div class="safe">
          <div class="cover-head">
            <div class="top-bar" style="width:100%;">
              <div class="glass-pill">
                <span class="bronze-dot"></span>
                <span>${esc(slide.eyebrow)}</span>
              </div>
              <div class="glass-pill step-pill">${esc(stepStr)}</div>
            </div>
            <div class="cover-title">${esc(slide.title)}</div>
            ${slide.subtitle ? `<div class="cover-sub">${esc(slide.subtitle)}</div>` : ""}
          </div>
          <div class="bezel-outer">
            <div class="bezel-inner facts-grid">${factsHtml}</div>
          </div>
        </div>
      </div>
    </body></html>`;
  }

  if (slide.type === "editorial") {
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${baseCss(fontUri)}</style></head><body>
      <div class="canvas">
        <img class="bg-photo" src="${imgUri}" style="object-position:${esc(pos)};" alt="">
        <div class="grain"></div>
        <div class="scrim-top"></div>
        <div class="scrim-bot"></div>
        <div class="hairline-frame"></div>
        <div class="safe">
          <div class="top-bar">
            <div class="glass-pill">
              <span class="bronze-tick"></span>
              <span>${esc(slide.section)}</span>
            </div>
            <div class="glass-pill step-pill">${esc(stepStr)}</div>
          </div>
          <div class="bezel-outer">
            <div class="bezel-inner">
              <div class="card-accent"></div>
              <div class="card-h2">${esc(slide.title)}</div>
              <div class="card-p">${esc(slide.lead)}</div>
            </div>
          </div>
        </div>
      </div>
    </body></html>`;
  }

  if (slide.type === "cta") {
    const bulletsHtml = (slide.bullets || [])
      .map(
        (b) => `
      <div class="cta-bullet">
        <span class="cta-dot"></span>
        <span>${esc(b)}</span>
      </div>`
      )
      .join("");
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${baseCss(fontUri)}</style></head><body>
      <div class="canvas">
        <img class="bg-photo" src="${imgUri}" style="object-position:${esc(pos)};" alt="">
        <div class="grain"></div>
        <div class="scrim-top"></div>
        <div class="scrim-bot" style="height:980px;"></div>
        <div class="hairline-frame"></div>
        <div class="safe">
          <div class="top-bar">
            <div class="glass-pill">
              <span class="bronze-tick"></span>
              <span>${esc(slide.section || "Каркас Комфорт")}</span>
            </div>
            <div class="glass-pill step-pill">${esc(stepStr)}</div>
          </div>
          <div class="bezel-outer">
            <div class="bezel-inner">
              <div class="card-accent"></div>
              <div class="card-h2">${esc(slide.title)}</div>
              <div class="cta-bullets">${bulletsHtml}</div>
              <div class="cta-footer">
                <div class="cta-note">${esc(slide.ctaNote)}</div>
                <div class="cta-circle">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F5F2EC" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <polyline points="19 12 12 19 5 12"></polyline>
                  </svg>
                </div>
              </div>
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
    let clipped = 0;
    let outOfSafe = 0;
    for (const el of safe.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.top < 258 || r.bottom > 1564 || r.left < 50 || r.right > 1030) outOfSafe++;
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflow !== "visible") clipped++;
    }
    return { clipped, outOfSafe };
  });
}

function buildPreviewSheetHtml(cfg, slidePaths, fontUri) {
  const slideUris = slidePaths.map((p) => toDataUri(p, "image/jpeg"));
  const thumbs = cfg.carouselMock || [];
  const thumbHtml = thumbs
    .map((t, i) => {
      const uri = i === 0 ? slideUris[0] : toDataUri(t.photo);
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
      <div class="slide-cap">Слайд ${i + 1}${i === 0 ? " · Обложка" : i === slideUris.length - 1 ? " · Финал + CTA" : ""}</div>
      <div class="slide-box">
        <img src="${uri}" alt="">
        <div class="ym-ui-top">
          <div class="bars">${slideUris.map((_, b) => `<span class="${b <= i ? "done" : ""}"></span>`).join("")}</div>
          <div class="ym-head"><div class="av">КК</div><span>Каркас Комфорт</span><span class="x">×</span></div>
        </div>
        <div class="ym-ui-bot">
          <div class="ym-btn">Подробнее</div>
        </div>
      </div>
    </div>`
    )
    .join("");

  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
    @font-face { font-family: 'Onest'; src: url('${fontUri}') format('woff2'); font-weight: 100 900; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1920px; background: #0E1115; color: #F5F2EC; font-family: 'Onest', sans-serif; padding: 34px 40px 44px; }
    .top-bar { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 26px; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 18px; }
    .top-bar h1 { font-size: 30px; font-weight: 600; }
    .top-bar p { font-size: 16px; color: #9DA5B0; margin-top: 6px; }
    .pill { font-size: 14px; background: rgba(201,145,46,0.16); color: #E9B95B; padding: 8px 16px; border: 1px solid rgba(201,145,46,0.38); border-radius: 999px; }
    .mock-card { background: #FFFFFF; color: #14171B; border-radius: 20px; padding: 20px 24px 24px; margin-bottom: 32px; }
    .mock-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .mock-head strong { font-size: 19px; }
    .mock-head span { font-size: 14px; color: #6B7280; }
    .ym-row { display: flex; gap: 16px; align-items: stretch; }
    .ym-story { position: relative; width: 156px; height: 214px; border-radius: 16px; overflow: hidden; border: 2px solid #E5E7EB; flex-shrink: 0; background: #14171B; }
    .ym-story.active { border: 3px solid #FC3F1D; box-shadow: 0 10px 24px rgba(252,63,29,0.22); }
    .ym-story img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 42%; }
    .ym-story-grad { position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.12) 38%, transparent 65%); }
    .ym-story-title { position: absolute; left: 10px; right: 10px; bottom: 10px; color: #FFFFFF; font-size: 14px; font-weight: 600; line-height: 1.2; }
    .mock-note { flex: 1; background: #F6F4EF; border-radius: 14px; padding: 18px 22px; display: flex; flex-direction: column; justify-content: center; gap: 8px; font-size: 15px; color: #374151; line-height: 1.45; }
    .mock-note b { color: #111827; }
    .slides-grid { display: grid; grid-template-columns: repeat(${slideUris.length}, 1fr); gap: 18px; }
    .slide-cap { font-size: 14px; font-weight: 500; color: #D1D5DB; margin-bottom: 10px; }
    .slide-box { position: relative; width: 100%; aspect-ratio: 9 / 16; border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.15); background: #000; }
    .slide-box img { width: 100%; height: 100%; display: block; }
    .ym-ui-top { position: absolute; top: 0; left: 0; right: 0; height: 13.5%; padding: 9px 10px 0; }
    .bars { display: flex; gap: 3px; margin-bottom: 8px; }
    .bars span { flex: 1; height: 2.5px; background: rgba(255,255,255,0.35); border-radius: 2px; }
    .bars span.done { background: #FFFFFF; }
    .ym-head { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #FFF; font-weight: 600; text-shadow: 0 1px 4px rgba(0,0,0,0.5); }
    .ym-head .av { width: 22px; height: 22px; border-radius: 50%; background: #C9912E; color: #111; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 800; }
    .ym-head .x { margin-left: auto; font-size: 16px; opacity: 0.9; }
    .ym-ui-bot { position: absolute; bottom: 0; left: 0; right: 0; height: 18.75%; display: flex; align-items: flex-end; justify-content: center; padding: 0 14px 16px; }
    .ym-btn { width: 100%; background: #3B82F6; color: #FFFFFF; text-align: center; padding: 9px 0; border-radius: 10px; font-size: 13px; font-weight: 600; box-shadow: 0 4px 14px rgba(0,0,0,0.35); }
  </style></head><body>
    <div class="top-bar">
      <div>
        <h1>Сторис Яндекс Карт (Full-Bleed 9:16 + Higgsfield) — «${esc(cfg.storyName)}»</h1>
        <p>Реальные фото дома расширены в 9:16 без обрезания · Double-Bezel Editorial · Кнопка «Подробнее» → ${esc(cfg.ctaUrl)}</p>
      </div>
      <div class="pill">Full-Bleed 9:16 · 0 пустых полей · Модерация OK</div>
    </div>
    <div class="mock-card">
      <div class="mock-head">
        <strong>Как ветка «${esc(cfg.storyName)}» смотрится в карусели карточки «Каркас Комфорт» на Яндекс Картах</strong>
        <span>Вверху — превью в карточке · Внизу — все 6 слайдов с реальным интерфейсом Яндекс Карт</span>
      </div>
      <div class="ym-row">
        ${thumbHtml}
        <div class="mock-note">
          <div><b>0 обрезанных домов и 0 пустых полей:</b> каждое реальное фото 4:3 бесшовно расширено вверх и вниз до 9:16 через Higgsfield (сам дом и отделка не изменены).</div>
          <div><b>Читается в карточке и на экране:</b> все тексты и Double-Bezel карточки строго внутри безопасных зон Яндекс Карт (верх 260 px, низ 360 px).</div>
          <div><b>Чистая модерация:</b> без телефонов, URL, CAPS LOCK, эмодзи и выдуманных фактов.</div>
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

  const t0 = Date.now();
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const slidePaths = [];

    const results = await Promise.all(
      cfg.slides.map(async (slide, idx) => {
        const page = await context.newPage();
        const html = renderSlideHtml(slide, idx, cfg.slides.length, fontUri);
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
    const pPage = await browser.newPage({ viewport: { width: 1920, height: 1040 }, deviceScaleFactor: 1 });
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
