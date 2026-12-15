// Дизайнерский пакет Avito Ads (Click-in на объявление 8534240261 — «Гришкино — 117 м²», 8 199 000 ₽).
// 1 утверждённая концепция «Чертёж» × 4 ресайза Avito Ads: 4:5 (900×1125), 4:3 (1080×810), 1:1 (944×944), 8:3 (1600×600).
// Запуск:
//   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
//   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
//   node docs/avito/scripts/make-dom117-grishkino.mjs

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const sharp = require(path.join(ROOT, 'node_modules/sharp'));
const { chromium } = require('playwright');

const RAW_DIR = '/home/agywork/.gemini/antigravity/brain/3c7367c4-8f28-4e9d-be73-90ce364f079a/.user_uploaded';
const OUT_DIR = path.join(ROOT, 'docs/avito/kreativy/dom-117-grishkino');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FONT_B64 = fs.readFileSync(path.join(ROOT, 'assets/fonts/onest-wght.woff2')).toString('base64');
const LOGO_DARK_SVG = fs
  .readFileSync(path.join(ROOT, 'assets/img/logo-h.svg'), 'utf8')
  .replaceAll('#F9B233', '#9E6914'); // Контрастная бронза для светлого фона (≥4.5:1)
const LOGO_DARK_URI = `data:image/svg+xml;base64,${Buffer.from(LOGO_DARK_SVG).toString('base64')}`;

const NOISE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="0.45"/></svg>`
)}`;

async function prepPhotos() {
  // 1) Главный фасад барнхауса 117 м² (1024×768) — с воздухом над коньком, без водяного знака Авито
  const facadeBuf = await sharp(path.join(RAW_DIR, 'media_1797356095519_02ea59c2.webp'))
    .extract({ left: 48, top: 12, width: 956, height: 684 })
    .modulate({ brightness: 1.05, saturation: 1.07 })
    .linear(1.05, -4)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94, progressive: false })
    .toBuffer();

  // 1b) Максимально широкий кроп фасада для 1:1 и 4:3 — весь конёк крыши и крыльцо целиком
  const facadeWideBuf = await sharp(path.join(RAW_DIR, 'media_1797356095519_02ea59c2.webp'))
    .extract({ left: 0, top: 24, width: 1024, height: 660 })
    .modulate({ brightness: 1.05, saturation: 1.07 })
    .linear(1.05, -4)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94, progressive: false })
    .toBuffer();

  // 2) Цветная планировка 13,2 × 8,45 м (1024×724) — убираем Avito в правом нижнем углу пустого поля
  const whitePatch = Buffer.from('<svg width="140" height="60"><rect width="140" height="60" fill="#FFFFFF"/></svg>');
  const planBuf = await sharp(path.join(RAW_DIR, 'media_1797356100288_98ed8db9.webp'))
    .composite([{ input: whitePatch, left: 884, top: 664 }])
    .extract({ left: 112, top: 62, width: 792, height: 608 })
    .sharpen({ sigma: 0.55 })
    .jpeg({ quality: 95, progressive: false })
    .toBuffer();

  // 3) Входная группа с графитовой дверью и золотистой имитацией бруса (1280×960) — без Avito и кустов справа снизу
  const entryBuf = await sharp(path.join(RAW_DIR, 'media_1797356090108_f76c8bae'))
    .extract({ left: 0, top: 0, width: 1120, height: 840 })
    .modulate({ brightness: 1.05, saturation: 1.06 })
    .linear(1.05, -4)
    .sharpen({ sigma: 0.6 })
    .jpeg({ quality: 94, progressive: false })
    .toBuffer();

  return {
    facade: `data:image/jpeg;base64,${facadeBuf.toString('base64')}`,
    facadeWide: `data:image/jpeg;base64,${facadeWideBuf.toString('base64')}`,
    plan: `data:image/jpeg;base64,${planBuf.toString('base64')}`,
    entry: `data:image/jpeg;base64,${entryBuf.toString('base64')}`,
  };
}

const BASE_CSS = `
  @font-face {
    font-family: 'Onest';
    src: url(data:font/woff2;base64,${FONT_B64}) format('woff2');
    font-weight: 100 900;
    font-style: normal;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    font-family: 'Onest', -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
    text-rendering: geometricPrecision;
  }
  img { display: block; }
  .pic-inner {
    position: relative; width: 100%; height: 100%; overflow: hidden;
    min-width: 0; min-height: 0;
  }
  .pic-inner img {
    position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
  }
  .pic-plan {
    position: relative; width: 100%; height: 100%; overflow: hidden;
    background: #FFFFFF; padding: 8px;
    display: flex; align-items: center; justify-content: center;
    min-width: 0; min-height: 0;
  }
  .pic-plan img {
    max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain;
  }
`;

function wrap(W, H, css, body) {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<style>
${BASE_CSS}
.canvas { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
${css}
</style>
</head>
<body>
<div class="canvas">${body}</div>
</body>
</html>`;
}

function buildChertezh(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';
  const is83 = tag === '8x3';

  const paperCss = `
    .canvas {
      background: #EDE8DF;
      background-image:
        linear-gradient(to right, rgba(22,26,24,0.045) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(22,26,24,0.045) 1px, transparent 1px);
      background-size: 36px 36px;
      color: #161A18;
    }
    .grain {
      position: absolute; inset: 0; pointer-events: none;
      background: url("${NOISE_SVG}"); opacity: 0.085; mix-blend-mode: multiply;
    }
    .frame-outer {
      position: absolute; inset: 16px;
      border: 1px solid rgba(22,26,24,0.16);
      pointer-events: none;
    }
    .frame-outer::before, .frame-outer::after {
      content: ''; position: absolute; width: 14px; height: 14px;
      border-color: #B67D24; border-style: solid;
    }
    .frame-outer::before { top: -1px; left: -1px; border-width: 2px 0 0 2px; }
    .frame-outer::after { bottom: -1px; right: -1px; border-width: 0 2px 2px 0; }
    .bezel {
      position: relative; background: #FAF8F4; padding: 6px;
      border: 1px solid rgba(22,26,24,0.12);
      box-shadow: 0 12px 26px rgba(22,26,24,0.10), 0 2px 5px rgba(22,26,24,0.05);
      min-width: 0; min-height: 0; overflow: hidden;
    }
    .stamp {
      display: grid; grid-template-columns: repeat(4, auto);
      border: 1.5px solid rgba(22,26,24,0.26);
      background: #FAF8F4;
      box-shadow: 0 6px 18px rgba(22,26,24,0.06);
      flex-shrink: 0;
    }
    .stamp-cell {
      padding: 12px 16px;
      border-right: 1px solid rgba(22,26,24,0.16);
      display: flex; flex-direction: column; justify-content: center;
    }
    .stamp-cell:last-child { border-right: none; }
    .stamp-k {
      font-size: 11.5px; font-weight: 600; text-transform: uppercase;
      letter-spacing: 0.08em; color: #545C56; margin-bottom: 4px; white-space: nowrap;
    }
    .stamp-v {
      font-size: 22.5px; font-weight: 700; color: #14171A;
      letter-spacing: -0.025em; line-height: 1.05; white-space: nowrap;
    }
    .stamp-v.gold { color: #9C6819; }
  `;

  if (is83) {
    return wrap(W, H, `
      ${paperCss}
      .shell {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 32px 38px;
        display: grid; grid-template-columns: 455px 1.22fr 1fr; gap: 20px;
      }
      .info {
        display: flex; flex-direction: column; justify-content: space-between;
        padding-right: 4px; min-width: 0; min-height: 0;
      }
      .logo { width: 186px; height: auto; }
      .mid-copy { margin: 12px 0; }
      .headline {
        font-size: 38px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
      }
      .headline span { color: #9C6819; }
      .sub { margin-top: 8px; font-size: 16.5px; font-weight: 500; color: #4A514C; }

      .stamp {
        display: grid; grid-template-columns: 1fr 1fr;
        border: 1.5px solid rgba(22,26,24,0.26);
        background: #FAF8F4;
        box-shadow: 0 6px 18px rgba(22,26,24,0.06);
      }
      .stamp-cell {
        padding: 13px 18px;
        border-right: 1px solid rgba(22,26,24,0.16);
        border-bottom: 1px solid rgba(22,26,24,0.16);
      }
      .stamp-cell:nth-child(2n) { border-right: none; }
      .stamp-cell:nth-last-child(-n+2) { border-bottom: none; }
      .stamp-k { font-size: 11.5px; margin-bottom: 4px; }
      .stamp-v { font-size: 24px; }

      .main img { object-position: 50% 48%; }
      .plan-card {
        display: flex; flex-direction: column; justify-content: space-between;
        background: #FFFFFF; padding: 12px 12px 10px;
      }
      .plan-card .pic-plan { flex: 1; padding: 4px; }
      .plan-meta {
        border-top: 1px solid rgba(22,26,24,0.12); padding-top: 8px; margin-top: 6px;
        display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; color: #4A514C;
      }
      .plan-meta b { color: #14171A; }
    `, `
      <div class="grain"></div>
      <div class="frame-outer"></div>
      <div class="shell">
        <div class="info">
          <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
          <div class="mid-copy">
            <div class="headline" data-measure="text">Дом 117 м² —<br><span>8 199 000 ₽</span></div>
            <div class="sub" data-measure="text">Гришкино · 14 км до Твери</div>
          </div>
          <div class="stamp">
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Участок</div>
              <div class="stamp-v gold" data-measure="text">8 сот. ИЖС</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Сети</div>
              <div class="stamp-v" data-measure="text">в цене</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Планировка</div>
              <div class="stamp-v" data-measure="text">3 сп. · 2 с/у</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Терраса</div>
              <div class="stamp-v" data-measure="text">13,5 м²</div>
            </div>
          </div>
        </div>
        <div class="bezel main" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
        <div class="bezel plan-card">
          <div class="pic-plan" data-photo><img src="${P.plan}" alt=""></div>
          <div class="plan-meta">
            <span data-measure="text"><b>13,2 × 8,45 м</b> · 1 этаж</span>
            <span data-measure="text">Мастер-спальня</span>
          </div>
        </div>
      </div>
    `);
  }

  if (is43) {
    return wrap(W, H, `
      ${paperCss}
      .shell {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 26px 36px 26px;
        display: flex; flex-direction: column; justify-content: space-between;
      }
      .topbar { height: 42px; display: flex; align-items: center; justify-content: flex-start; flex-shrink: 0; }
      .logo { width: 178px; height: auto; }

      .grid {
        height: 568px; margin: 12px 0 14px;
        display: grid; grid-template-columns: 1.28fr 1fr; gap: 14px;
        min-height: 0;
      }
      .col-l { display: grid; grid-template-rows: 1.32fr 1fr; gap: 14px; min-height: 0; }
      .main img { object-position: 50% 48%; }
      .entry img { object-position: 42% 46%; }
      .plan-card {
        display: flex; flex-direction: column; justify-content: space-between;
        background: #FFFFFF; padding: 14px 14px 12px;
      }
      .plan-card .pic-plan { flex: 1; padding: 4px; }
      .plan-meta {
        border-top: 1px solid rgba(22,26,24,0.12); padding-top: 10px; margin-top: 8px;
        display: flex; justify-content: space-between; align-items: center;
        font-size: 13px; font-weight: 600; color: #4A514C;
      }
      .plan-meta b { color: #14171A; }

      .footer {
        flex-shrink: 0;
        border-top: 1px solid rgba(22,26,24,0.16); padding-top: 14px;
        display: flex; align-items: center; justify-content: space-between; gap: 18px;
      }
      .headline {
        font-size: 34px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
        white-space: nowrap;
      }
      .headline span { color: #9C6819; }
      .sub { margin-top: 6px; font-size: 15.5px; font-weight: 500; color: #4A514C; }
      .stamp-cell { padding: 13px 18px; }
      .stamp-v { font-size: 23.5px; }
    `, `
      <div class="grain"></div>
      <div class="frame-outer"></div>
      <div class="shell">
        <div class="topbar">
          <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
        </div>
        <div class="grid">
          <div class="col-l">
            <div class="bezel main" data-photo><div class="pic-inner"><img src="${P.facadeWide}" alt=""></div></div>
            <div class="bezel entry" data-photo><div class="pic-inner"><img src="${P.entry}" alt=""></div></div>
          </div>
          <div class="bezel plan-card">
            <div class="pic-plan" data-photo><img src="${P.plan}" alt=""></div>
            <div class="plan-meta">
              <span data-measure="text"><b>13,2 × 8,45 м</b> · 1 этаж</span>
              <span data-measure="text">Мастер-спальня</span>
            </div>
          </div>
        </div>
        <div class="footer">
          <div>
            <div class="headline" data-measure="text">Дом 117 м² —<br><span>8 199 000 ₽</span></div>
            <div class="sub" data-measure="text">Гришкино · 14 км до Твери</div>
          </div>
          <div class="stamp">
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Участок</div>
              <div class="stamp-v gold" data-measure="text">8 сот. ИЖС</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Сети</div>
              <div class="stamp-v" data-measure="text">в цене</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Планировка</div>
              <div class="stamp-v" data-measure="text">3 сп. · 2 с/у</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Терраса</div>
              <div class="stamp-v" data-measure="text">13,5 м²</div>
            </div>
          </div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944)
  const gridH = is11 ? 644 : 814;
  return wrap(W, H, `
    ${paperCss}
    .shell {
      position: relative; z-index: 1; width: 100%; height: 100%;
      padding: ${is11 ? '26px 34px 26px' : '30px 36px 28px'};
      display: flex; flex-direction: column; justify-content: space-between;
    }
    .topbar { height: 42px; display: flex; align-items: center; justify-content: flex-start; flex-shrink: 0; }
    .logo { width: 178px; height: auto; }

    .collage {
      height: ${gridH}px; margin: 12px 0 14px;
      display: grid; grid-template-rows: ${is11 ? '1.38fr 1fr' : '1.36fr 1fr'}; gap: 14px;
      min-height: 0;
    }
    .row2 { display: grid; grid-template-columns: 1.06fr 0.94fr; gap: 14px; min-height: 0; }
    .main img { object-position: 50% 48%; }
    .entry img { object-position: 42% 46%; }

    .footer {
      flex-shrink: 0;
      border-top: 1px solid rgba(22,26,24,0.16); padding-top: ${is11 ? '14px' : '16px'};
      display: flex; align-items: center; justify-content: space-between; gap: 14px;
    }
    .headline {
      font-size: ${is11 ? 33 : 34}px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
      white-space: nowrap;
    }
    .headline span { color: #9C6819; }
    .sub { margin-top: 6px; font-size: ${is11 ? 15 : 15.5}px; font-weight: 500; color: #4A514C; }
    .stamp-cell { padding: ${is11 ? '12px 15px' : '13px 14px'}; }
    .stamp-k { font-size: 11px; }
    .stamp-v { font-size: ${is11 ? 22 : 21.5}px; }
  `, `
    <div class="grain"></div>
    <div class="frame-outer"></div>
    <div class="shell">
      <div class="topbar">
        <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
      </div>
      <div class="collage">
        <div class="bezel main" data-photo><div class="pic-inner"><img src="${is11 ? P.facadeWide : P.facade}" alt=""></div></div>
        <div class="row2">
          <div class="bezel" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
          <div class="bezel entry" data-photo><div class="pic-inner"><img src="${P.entry}" alt=""></div></div>
        </div>
      </div>
      <div class="footer">
        <div>
          <div class="headline" data-measure="text">Дом 117 м² —<br><span>8 199 000 ₽</span></div>
          <div class="sub" data-measure="text">Гришкино · 14 км до Твери</div>
        </div>
        <div class="stamp">
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Участок</div>
            <div class="stamp-v gold" data-measure="text">8 сот.</div>
          </div>
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Сети</div>
            <div class="stamp-v" data-measure="text">в цене</div>
          </div>
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Спален</div>
            <div class="stamp-v" data-measure="text">3 · 2 с/у</div>
          </div>
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Терраса</div>
            <div class="stamp-v" data-measure="text">13,5 м²</div>
          </div>
        </div>
      </div>
    </div>
  `);
}

async function auditPage(page, W, H) {
  return await page.evaluate(({ W, H }) => {
    const rects = [];
    let clipped = 0;
    let photoOverlap = 0;

    const photoRects = [...document.querySelectorAll('[data-photo]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { x1: r.left, y1: r.top, x2: r.right, y2: r.bottom };
    });

    const checkBounds = (r) => {
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) clipped++;
      for (const p of photoRects) {
        const ox = Math.max(0, Math.min(r.right, p.x2) - Math.max(r.left, p.x1));
        const oy = Math.max(0, Math.min(r.bottom, p.y2) - Math.max(r.top, p.y1));
        if (ox * oy > 16) photoOverlap++;
      }
    };

    for (const el of document.querySelectorAll('[data-measure="text"]')) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.nodeValue || !node.nodeValue.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          if (r.width > 0 && r.height > 0) {
            rects.push({ x1: r.left, y1: r.top, x2: r.right, y2: r.bottom });
            checkBounds(r);
          }
        }
      }
    }
    for (const el of document.querySelectorAll('[data-measure="logo"]')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        rects.push({ x1: r.left, y1: r.top, x2: r.right, y2: r.bottom });
        checkBounds(r);
      }
    }

    const step = 4;
    let covered = 0;
    let total = 0;
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        total++;
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          if (x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2) {
            covered++;
            break;
          }
        }
      }
    }
    return {
      textPct: +((covered / total) * 100).toFixed(2),
      clipped,
      photoOverlap,
    };
  }, { W, H });
}

const SIZES = [
  ['4x5', 900, 1125],
  ['4x3', 1080, 810],
  ['1x1', 944, 944],
  ['8x3', 1600, 600],
];

const photos = await prepPhotos();
const browser = await chromium.launch({ headless: true });

try {
  const results = [];
  for (const [tag, W, H] of SIZES) {
    const name = `D1-chertezh-${tag}.jpg`;
    const outPath = path.join(OUT_DIR, name);
    const html = buildChertezh(tag, W, H, photos);

    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);

    const audit = await auditPage(page, W, H);
    const pngBuf = await page.screenshot({ type: 'png' });
    await page.close();

    await sharp(pngBuf).jpeg({ quality: 92, progressive: false }).toFile(outPath);
    const kb = Math.round(fs.statSync(outPath).size / 1024);
    const ok = audit.textPct <= 20 && kb <= 2000 && audit.clipped === 0 && audit.photoOverlap === 0;
    results.push({ name, W, H, ...audit, kb, ok });
    console.log(
      `${ok ? 'OK  ' : 'FAIL'} | ${name.padEnd(20)} | ${W}×${H} | text+logo: ${String(audit.textPct).padStart(5)}% | clip:${audit.clipped} ovlp:${audit.photoOverlap} | ${kb} KB`
    );
  }
  const fails = results.filter((r) => !r.ok);
  console.log(`\nDone: ${results.length} files generated, ${fails.length} issues.`);
  if (fails.length) process.exitCode = 1;
} finally {
  await browser.close();
}
