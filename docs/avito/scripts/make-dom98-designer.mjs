// Премиальные дизайнерские коллажи для Avito Ads (Click-in на объявление 8466572874 — «Липовая-85», 98 м²).
// 4 непохожие концепции × 3 пропорции Avito Ads (4:5 900×1125, 4:3 1080×810, 1:1 944×944) = 12 JPG.
// Запуск:
//   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
//   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
//   node docs/avito/scripts/make-dom98-designer.mjs

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const sharp = require(path.join(ROOT, 'node_modules/sharp'));
const { chromium } = require('playwright');

const RAW_DIR = '/home/agywork/.gemini/antigravity/brain/3c7367c4-8f28-4e9d-be73-90ce364f079a/scratch/dom-98-raw';
const OUT_DIR = path.join(ROOT, 'docs/avito/kreativy/dom-98-lipovaya');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FONT_B64 = fs.readFileSync(path.join(ROOT, 'assets/fonts/onest-wght.woff2')).toString('base64');
const LOGO_DARK_SVG = fs
  .readFileSync(path.join(ROOT, 'assets/img/logo-h.svg'), 'utf8')
  .replaceAll('#F9B233', '#9E6914'); // Контрастная бронза для светлого фона (≥4.5:1 в мобильной ленте)
const LOGO_LIGHT_SVG = fs.readFileSync(path.join(ROOT, 'assets/img/logo-h-on-dark.svg'), 'utf8');

const LOGO_DARK_URI = `data:image/svg+xml;base64,${Buffer.from(LOGO_DARK_SVG).toString('base64')}`;
const LOGO_LIGHT_URI = `data:image/svg+xml;base64,${Buffer.from(LOGO_LIGHT_SVG).toString('base64')}`;

// 1. Чистые кропы исходных фото без водяного знака Авито, зелёного навеса, досок и открытого короба кухни,
//    с деликатной естественной цветокоррекцией (без перерисовки деталей дома).
async function prepPhotos() {
  // photo-2.webp (1280×853): главный фасад (1.66:1) — без зелёного навеса слева и грязи+Avito снизу
  const facadeBuf = await sharp(path.join(RAW_DIR, 'photo-2.webp'))
    .extract({ left: 152, top: 32, width: 1120, height: 676 })
    .modulate({ brightness: 1.07, saturation: 1.06 })
    .linear(1.06, -5)
    .sharpen({ sigma: 0.7 })
    .jpeg({ quality: 94 })
    .toBuffer();

  // photo-1.webp (1280×853): интерьер кухни (1.36:1) — шкафы, чёрный мрамор, карельская имитация бруса,
  // без незакрытого белого короба под технику и без логотипа Avito
  const kitchenBuf = await sharp(path.join(RAW_DIR, 'photo-1.webp'))
    .extract({ left: 0, top: 0, width: 980, height: 585 })
    .modulate({ brightness: 1.09, saturation: 1.08 })
    .linear(1.07, -6)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94 })
    .toBuffer();

  // photo-1.webp панорамный кроп (1.96:1) — шкафы + мрамор + стена из бруса, строго выше белого короба
  const kitchenWideBuf = await sharp(path.join(RAW_DIR, 'photo-1.webp'))
    .extract({ left: 0, top: 0, width: 1150, height: 585 })
    .modulate({ brightness: 1.09, saturation: 1.08 })
    .linear(1.07, -6)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94 })
    .toBuffer();

  // photo-3.webp (719×960): светлый боковой фасад с окнами и бра (0.78:1) — без досок и Avito
  const sideBuf = await sharp(path.join(RAW_DIR, 'photo-3.webp'))
    .extract({ left: 0, top: 38, width: 618, height: 790 })
    .modulate({ brightness: 1.08, saturation: 1.04 })
    .linear(1.07, -6)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94 })
    .toBuffer();

  return {
    facade: `data:image/jpeg;base64,${facadeBuf.toString('base64')}`,
    kitchen: `data:image/jpeg;base64,${kitchenBuf.toString('base64')}`,
    kitchenWide: `data:image/jpeg;base64,${kitchenWideBuf.toString('base64')}`,
    side: `data:image/jpeg;base64,${sideBuf.toString('base64')}`,
  };
}

const NOISE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="0.45"/></svg>`
)}`;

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

/* ============================================================================
 * D1 — «ЧЕРТЁЖ / ПАСПОРТ ГОТОВОГО ДОМА»
 * Тёплая чертёжная бумага с сеткой, SVG-зерном, золотыми засечками,
 * Double-Bezel паспарту-рамками и архитектурным штампом.
 * Угол: готовый дом с ремонтом (не стройка).
 * ========================================================================== */
function buildD1(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';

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
    .dim-line { display: flex; align-items: center; gap: 10px; }
    .dim-rule { width: 46px; height: 1.5px; background: #B67D24; position: relative; }
    .dim-rule::before, .dim-rule::after {
      content: ''; position: absolute; top: -4px; width: 1.5px; height: 9px; background: #B67D24;
    }
    .dim-rule::before { left: 0; } .dim-rule::after { right: 0; }
    .dim-txt { font-size: 13px; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase; color: #5C4626; }
    .stamp {
      display: flex; border: 1px solid rgba(22,26,24,0.22); background: rgba(250,248,244,0.85);
      flex-shrink: 0;
    }
    .stamp-cell { padding: 9px 16px; border-right: 1px solid rgba(22,26,24,0.16); }
    .stamp-cell:last-child { border-right: none; }
    .stamp-k { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #5D645F; margin-bottom: 2px; }
    .stamp-v { font-size: 18px; font-weight: 700; color: #14171A; letter-spacing: -0.02em; white-space: nowrap; }
  `;

  if (is43) {
    // 1080×810: все 3 фото в естественных пропорциях!
    // Левый столбец (650px): сверху главный фасад (1.66:1), снизу кухня (1.84:1).
    // Правый столбец (330px): вертикальный светлый боковой фасад (0.78:1) во всю высоту коллажа!
    return wrap(W, H, `
      ${paperCss}
      .shell {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 30px 38px 28px;
        display: flex; flex-direction: column; justify-content: space-between;
      }
      .topbar { height: 40px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
      .logo { width: 170px; height: auto; }

      .grid {
        height: 582px; margin: 14px 0 16px;
        display: grid; grid-template-columns: 1.85fr 1fr; gap: 14px;
        min-height: 0;
      }
      .col-l { display: grid; grid-template-rows: 1.38fr 1fr; gap: 14px; min-height: 0; }
      .main img { object-position: 54% 50%; }
      .kitch img { object-position: 42% 48%; }
      .side img { object-position: 46% 38%; }

      .footer {
        height: 82px; flex-shrink: 0;
        border-top: 1px solid rgba(22,26,24,0.16); padding-top: 12px;
        display: flex; align-items: center; justify-content: space-between; gap: 16px;
      }
      .headline {
        font-size: 36px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
      }
      .headline span { color: #9C6819; }
      .sub { margin-top: 4px; font-size: 15px; font-weight: 500; color: #4A514C; }
    `, `
      <div class="grain"></div>
      <div class="frame-outer"></div>
      <div class="shell">
        <div class="topbar">
          <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
          <div class="dim-line">
            <div class="dim-rule"></div>
            <div class="dim-txt" data-measure="text">Проект Липовая-85</div>
          </div>
        </div>
        <div class="grid">
          <div class="col-l">
            <div class="bezel main" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
            <div class="bezel kitch" data-photo><div class="pic-inner"><img src="${P.kitchenWide}" alt=""></div></div>
          </div>
          <div class="bezel side" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        </div>
        <div class="footer">
          <div>
            <div class="headline" data-measure="text">Готовый дом <span>с ремонтом</span></div>
            <div class="sub" data-measure="text">Заезжай и живи · 6 км до центра Твери</div>
          </div>
          <div class="stamp">
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Дом</div>
              <div class="stamp-v" data-measure="text">98 м²</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Участок</div>
              <div class="stamp-v" data-measure="text">6 сот. ИЖС</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">До Твери</div>
              <div class="stamp-v" data-measure="text">6 км</div>
            </div>
          </div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944)
  const padX = is11 ? 38 : 38;
  const gridH = is11 ? 656 : 828;
  return wrap(W, H, `
    ${paperCss}
    .shell {
      position: relative; z-index: 1; width: 100%; height: 100%;
      padding: ${is11 ? '30px' : '32px'} ${padX}px ${is11 ? '28px' : '32px'};
      display: flex; flex-direction: column; justify-content: space-between;
    }
    .topbar { height: 40px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
    .logo { width: 170px; height: auto; }

    .collage {
      height: ${gridH}px; margin: 14px 0 16px;
      display: grid; grid-template-rows: ${is11 ? '1.46fr 1fr' : '1.42fr 1fr'}; gap: 14px;
      min-height: 0;
    }
    .row2 { display: grid; grid-template-columns: 0.78fr 1.22fr; gap: 14px; min-height: 0; }
    .main img { object-position: 54% 48%; }
    .side img { object-position: 46% 36%; }
    .kitch img { object-position: 40% 50%; }

    .footer {
      flex-shrink: 0;
      border-top: 1px solid rgba(22,26,24,0.16); padding-top: ${is11 ? '14px' : '16px'};
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    .headline {
      font-size: ${is11 ? 34 : 38}px; font-weight: 700; line-height: 1.03; letter-spacing: -0.03em; color: #14171A;
    }
    .headline span { color: #9C6819; }
    .sub { margin-top: 6px; font-size: ${is11 ? 15 : 16}px; font-weight: 500; color: #4A514C; }
  `, `
    <div class="grain"></div>
    <div class="frame-outer"></div>
    <div class="shell">
      <div class="topbar">
        <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
        <div class="dim-line">
          <div class="dim-rule"></div>
          <div class="dim-txt" data-measure="text">Липовая-85 · ИЖС</div>
        </div>
      </div>
      <div class="collage">
        <div class="bezel main" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
        <div class="row2">
          <div class="bezel side" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
          <div class="bezel kitch" data-photo><div class="pic-inner"><img src="${P.kitchen}" alt=""></div></div>
        </div>
      </div>
      <div class="footer">
        <div>
          <div class="headline" data-measure="text">Готовый дом<br><span>с ремонтом</span></div>
          <div class="sub" data-measure="text">6 км до Твери · заезжай и живи</div>
        </div>
        <div class="stamp">
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Дом</div>
            <div class="stamp-v" data-measure="text">98 м²</div>
          </div>
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Земля</div>
            <div class="stamp-v" data-measure="text">6 сот.</div>
          </div>
        </div>
      </div>
    </div>
  `);
}

/* ============================================================================
 * D2 — «ЖУРНАЛ / СЕМЕЙНЫЙ РАЗВОРОТ»
 * Чистый редакционный лукбук: главный герой — широкий фасад готового дома
 * в журнальном паспарту (без путаницы с мебелью в мобильной ленте), а рядом —
 * кухня и боковой фасад. Текст строго на чистой бумажной полосе, без перекрытий.
 * Угол: 1 этаж, 4 комнаты, 2 с/у, 6 км до Твери, школа и сад.
 * ========================================================================== */
function buildD2(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';

  if (is43) {
    // 1080×810: слева — главный фасад (58%) в паспарту, справа — редакционная колонка (42%) с кухней и боковым фасадом
    return wrap(W, H, `
      .canvas {
        background: #F5F2EB; color: #161A18;
        padding: 24px 26px;
        display: grid; grid-template-columns: 58% 1fr; gap: 22px;
      }
      .hero {
        background: #FFFFFF; padding: 6px;
        border: 1px solid rgba(22,26,24,0.09);
        box-shadow: 0 18px 36px rgba(20,23,26,0.12);
        min-height: 0; min-width: 0;
      }
      .hero img { object-position: 56% 48%; }

      .col {
        display: flex; flex-direction: column; justify-content: space-between;
        min-height: 0; min-width: 0;
      }
      .col-top { height: 38px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
      .logo { width: 158px; height: auto; }
      .issue { font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: #8A5E2B; }

      .photos {
        height: 534px; margin: 14px 0 16px;
        display: grid; grid-template-rows: 1.05fr 1fr; gap: 12px;
        min-height: 0;
      }
      .card {
        background: #FFFFFF; padding: 5px;
        border: 1px solid rgba(22,26,24,0.10);
        box-shadow: 0 10px 22px rgba(20,23,26,0.07);
        min-height: 0; min-width: 0;
      }
      .card.k img { object-position: 42% 50%; }
      .card.s img { object-position: 48% 36%; }

      .editorial {
        flex-shrink: 0; border-top: 1px solid rgba(22,26,24,0.14); padding-top: 14px;
      }
      .pill {
        display: inline-block; background: #1E4A35; color: #F5F2EB;
        font-size: 14px; font-weight: 600; letter-spacing: 0.02em;
        padding: 6px 13px; margin-bottom: 10px;
      }
      .title {
        font-size: 31px; font-weight: 700; line-height: 1.06; letter-spacing: -0.025em; color: #14171A;
      }
      .meta { margin-top: 6px; font-size: 15.5px; font-weight: 500; color: #4A514C; }
      .meta b { color: #9C6819; font-weight: 700; }
    `, `
      <div class="hero" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
      <div class="col">
        <div class="col-top">
          <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
          <div class="issue" data-measure="text">98 м² · ИЖС</div>
        </div>
        <div class="photos">
          <div class="card k" data-photo><div class="pic-inner"><img src="${P.kitchenWide}" alt=""></div></div>
          <div class="card s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        </div>
        <div class="editorial">
          <div class="pill" data-measure="text">1 этаж · 4 комнаты · 2 с/у</div>
          <div class="title" data-measure="text">6 км до Твери</div>
          <div class="meta" data-measure="text">Школа и сад рядом <b>·</b> асфальт</div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944):
  // Сверху — главный фасад дома в светлом паспарту, посередине — панорама кухни + боковой фасад,
  // снизу — чистая журнальная типографика (хвойный бейдж 1 этаж · 4 комнаты · 2 с/у + 6 км до Твери).
  const heroH = is11 ? 445 : 566;
  const subH = is11 ? 280 : 326;
  return wrap(W, H, `
    .canvas {
      background: #F5F2EB; color: #161A18;
      padding: 26px 28px 26px;
      display: flex; flex-direction: column; justify-content: space-between;
    }
    .hero-wrap {
      width: 100%; height: ${heroH}px; background: #FFFFFF; padding: 6px;
      border: 1px solid rgba(22,26,24,0.09);
      box-shadow: 0 18px 36px rgba(20,23,26,0.11);
      flex-shrink: 0;
    }
    .hero-wrap img { object-position: 54% 48%; }

    .pair {
      display: grid; grid-template-columns: 1.35fr 0.65fr; gap: 14px;
      height: ${subH}px; margin-top: 14px; flex-shrink: 0;
    }
    .card {
      background: #FFFFFF; padding: 5px;
      border: 1px solid rgba(22,26,24,0.10);
      box-shadow: 0 10px 22px rgba(20,23,26,0.07);
      min-height: 0; min-width: 0;
    }
    .card.k img { object-position: 42% 48%; }
    .card.s img { object-position: 46% 36%; }

    .bottom {
      margin-top: 16px; padding-top: 15px;
      border-top: 1px solid rgba(22,26,24,0.14);
      display: flex; align-items: flex-end; justify-content: space-between; gap: 16px;
      flex-shrink: 0;
    }
    .pill {
      display: inline-block; background: #1E4A35; color: #F5F2EB;
      font-size: ${is11 ? 15 : 16}px; font-weight: 600; letter-spacing: 0.02em;
      padding: 6px 14px; margin-bottom: 9px;
    }
    .title {
      font-size: ${is11 ? 31 : 34}px; font-weight: 700; line-height: 1.06; letter-spacing: -0.025em; color: #14171A;
    }
    .title span { color: #9C6819; }
    .right { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; flex-shrink: 0; }
    .logo { width: ${is11 ? 168 : 174}px; height: auto; }
    .loc { font-size: 14.5px; font-weight: 600; color: #4A514C; }
  `, `
    <div>
      <div class="hero-wrap" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
      <div class="pair">
        <div class="card k" data-photo><div class="pic-inner"><img src="${P.kitchenWide}" alt=""></div></div>
        <div class="card s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
      </div>
    </div>
    <div class="bottom">
      <div>
        <div class="pill" data-measure="text">1 этаж · 4 комнаты · 2 с/у</div>
        <div class="title" data-measure="text">6 км до Твери <span>·</span> Школа и сад</div>
      </div>
      <div class="right">
        <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
        <div class="loc" data-measure="text">Липовая-85 · 98 м²</div>
      </div>
    </div>
  `);
}

/* ============================================================================
 * D3 — «ГРАФИТ И ЗОЛОТО / СЕМЕЙНАЯ ИПОТЕКА & ЭСКРОУ»
 * Тёмный архитектурный премиум: ритм каркасных стоек на фоне, тёплое золотое
 * свечение, Double-Bezel тёмные контейнеры, хвойно-золотая лента.
 * Угол: безопасная сделка, семейная ипотека, эскроу, топ-5 банков, СК с 2009.
 * ========================================================================== */
function buildD3(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';

  const bgCss = `
    .canvas {
      background:
        radial-gradient(ellipse 68% 45% at 78% 12%, rgba(212,150,48,0.16), transparent 65%),
        radial-gradient(ellipse 55% 40% at 15% 95%, rgba(30,74,53,0.22), transparent 60%),
        repeating-linear-gradient(90deg, rgba(255,255,255,0.028) 0 1px, transparent 1px 64px),
        #121518;
      color: #F4F1EA;
    }
    .grain {
      position: absolute; inset: 0; pointer-events: none;
      background: url("${NOISE_SVG}"); opacity: 0.06; mix-blend-mode: overlay;
    }
    .bezel {
      background: rgba(255,255,255,0.04); padding: 5px;
      border: 1px solid rgba(255,255,255,0.13);
      box-shadow: 0 18px 36px rgba(0,0,0,0.42);
      min-width: 0; min-height: 0; overflow: hidden;
    }
  `;

  if (is43) {
    // 1080×810: слева — премиум-блок ипотеки + кухня снизу; справа — широкий главный фасад + боковой фасад
    return wrap(W, H, `
      ${bgCss}
      .wrap {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 28px 30px;
        display: grid; grid-template-columns: 44% 1fr; gap: 20px;
      }
      .left {
        display: flex; flex-direction: column; justify-content: space-between;
        min-height: 0; min-width: 0;
      }
      .top-copy { flex-shrink: 0; }
      .logo { width: 170px; height: auto; }
      .gold-rule { width: 46px; height: 2px; background: #D89C3A; margin: 22px 0 14px; }
      .eyebrow {
        font-size: 13px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase;
        color: #E0A84B; margin-bottom: 10px;
      }
      .title {
        font-size: 44px; font-weight: 700; line-height: 1.02; letter-spacing: -0.03em; color: #F7F4EE;
      }
      .sub {
        margin-top: 12px; font-size: 16.5px; font-weight: 400; line-height: 1.38; color: rgba(244,241,234,0.80);
      }
      .sub b { color: #F7F4EE; font-weight: 600; }
      .kitch { height: 365px; flex-shrink: 0; margin-top: 18px; }
      .kitch img { object-position: 38% 50%; }

      .right {
        display: grid; grid-template-rows: 1.18fr 1fr; gap: 14px;
        min-height: 0; min-width: 0;
      }
      .f img { object-position: 54% 48%; }
      .s img { object-position: 48% 36%; }
    `, `
      <div class="grain"></div>
      <div class="wrap">
        <div class="left">
          <div class="top-copy">
            <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
            <div class="gold-rule"></div>
            <div class="eyebrow" data-measure="text">Эскроу · Банки-партнёры</div>
            <div class="title" data-measure="text">Семейная<br>ипотека</div>
            <div class="sub" data-measure="text"><b>98 м² · 6 сот. ИЖС</b><br>Маткапитал · СК с 2009 года</div>
          </div>
          <div class="bezel kitch" data-photo><div class="pic-inner"><img src="${P.kitchen}" alt=""></div></div>
        </div>
        <div class="right">
          <div class="bezel f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
          <div class="bezel s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944)
  const topRowH = is11 ? 330 : 418;
  const kitchH = is11 ? 330 : 418;
  return wrap(W, H, `
    ${bgCss}
    .wrap {
      position: relative; z-index: 1; width: 100%; height: 100%;
      padding: ${is11 ? '26px 28px' : '30px 30px'};
      display: flex; flex-direction: column; justify-content: space-between;
    }
    .top { height: 42px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
    .logo { width: ${is11 ? 166 : 174}px; height: auto; }
    .tag {
      font-size: 13px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase;
      color: #E0A84B; padding: 6px 12px; border: 1px solid rgba(224,168,75,0.42);
      background: rgba(224,168,75,0.08);
    }

    .row1 {
      display: grid; grid-template-columns: 1.32fr 0.68fr; gap: 14px;
      height: ${topRowH}px; margin-top: 14px; flex-shrink: 0;
    }
    .f img { object-position: 54% 48%; }
    .s img { object-position: 48% 36%; }

    .band {
      margin: ${is11 ? '14px 0' : '18px 0'};
      padding: ${is11 ? '15px 20px' : '18px 22px'};
      background: linear-gradient(90deg, rgba(30,74,53,0.94), rgba(18,46,32,0.94));
      border-top: 2px solid #D89C3A;
      border-bottom: 1px solid rgba(255,255,255,0.10);
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
      flex-shrink: 0;
    }
    .band-title {
      font-size: ${is11 ? 30 : 34}px; font-weight: 700; letter-spacing: -0.025em; line-height: 1.05; color: #F7F4EE;
    }
    .band-sub {
      margin-top: 5px; font-size: ${is11 ? 15 : 16}px; font-weight: 500; color: #E8C078;
    }
    .band-right {
      text-align: right; flex-shrink: 0; border-left: 1px solid rgba(255,255,255,0.18); padding-left: 18px;
    }
    .band-num { font-size: ${is11 ? 24 : 26}px; font-weight: 700; color: #FFFFFF; line-height: 1.05; }
    .band-lbl { font-size: 13px; color: rgba(244,241,234,0.78); margin-top: 3px; }

    .kitch { height: ${kitchH}px; flex-shrink: 0; }
    .kitch img { object-position: 42% 48%; }
  `, `
    <div class="grain"></div>
    <div class="wrap">
      <div class="top">
        <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
        <div class="tag" data-measure="text">Эскроу · с 2009 года</div>
      </div>
      <div class="row1">
        <div class="bezel f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
        <div class="bezel s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
      </div>
      <div class="band">
        <div>
          <div class="band-title" data-measure="text">Семейная ипотека</div>
          <div class="band-sub" data-measure="text">Эскроу · маткапитал · банки-партнёры</div>
        </div>
        <div class="band-right">
          <div class="band-num" data-measure="text">98 м²</div>
          <div class="band-lbl" data-measure="text">6 сот. ИЖС</div>
        </div>
      </div>
      <div class="bezel kitch" data-photo><div class="pic-inner"><img src="${P.kitchenWide}" alt=""></div></div>
    </div>
  `);
}

/* ============================================================================
 * D4 — «ХВОЯ И ИНЖЕНЕРИЯ / АНТИ-ГЛЯНЕЦ ПРЕМИУМ»
 * Фирменный глубокий хвойно-графитовый модульный коллаж, все 3 фото в своих
 * естественных пропорциях + инженерный паспорт с 3 золотыми маркерами.
 * Угол: реальные коммуникации, а не пустая коробка.
 * ========================================================================== */
function buildD4(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';

  const shared = `
    .canvas {
      background:
        radial-gradient(ellipse 70% 55% at 10% 10%, rgba(36,92,64,0.58), transparent 65%),
        #10281C;
      color: #F5F2EB;
    }
    .grain {
      position: absolute; inset: 0; pointer-events: none;
      background: url("${NOISE_SVG}"); opacity: 0.055; mix-blend-mode: overlay;
    }
    .tile {
      position: relative; overflow: hidden;
      border: 1px solid rgba(255,255,255,0.14);
      box-shadow: 0 16px 32px rgba(0,0,0,0.32);
      min-width: 0; min-height: 0;
    }
    .spec {
      background: rgba(16,19,22,0.95);
      border: 1px solid rgba(255,255,255,0.12);
      border-top: 3px solid #D89C3A;
      box-shadow: 0 18px 36px rgba(0,0,0,0.38);
      min-width: 0; min-height: 0;
    }
    .spec-item {
      display: flex; align-items: center; gap: 11px;
      font-weight: 500; color: #F5F2EB;
    }
    .sq { width: 7px; height: 7px; background: #D89C3A; flex-shrink: 0; }
  `;

  if (is43) {
    // 1080×810: верхний ряд 410px (фасад + боковой фасад), нижний ряд 338px (инженерный паспорт + кухня)
    return wrap(W, H, `
      ${shared}
      .wrap {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 24px 26px; display: flex; flex-direction: column; gap: 14px;
      }
      .row-top {
        display: grid; grid-template-columns: 1.68fr 1fr; gap: 14px;
        height: 416px; flex-shrink: 0;
      }
      .f img { object-position: 54% 48%; }
      .s img { object-position: 48% 36%; }

      .row-bot {
        display: grid; grid-template-columns: 1fr 1.12fr; gap: 14px;
        height: 332px; flex-shrink: 0;
      }
      .spec {
        padding: 22px 24px; display: flex; flex-direction: column; justify-content: space-between;
      }
      .spec-head { display: flex; align-items: center; justify-content: space-between; }
      .logo { width: 152px; height: auto; }
      .area { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #E0A84B; }
      .spec-title {
        font-size: 29px; font-weight: 700; line-height: 1.06; letter-spacing: -0.025em;
        color: #FFFFFF;
      }
      .list { display: flex; flex-direction: column; gap: 11px; }
      .spec-item { font-size: 18.5px; line-height: 1.22; }
      .k img { object-position: 40% 50%; }
    `, `
      <div class="grain"></div>
      <div class="wrap">
        <div class="row-top">
          <div class="tile f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
          <div class="tile s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        </div>
        <div class="row-bot">
          <div class="spec">
            <div class="spec-head">
              <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
              <div class="area" data-measure="text">98 м² · ИЖС</div>
            </div>
            <div class="spec-title" data-measure="text">Инженерия и отделка</div>
            <div class="list">
              <div class="spec-item" data-measure="text"><span class="sq"></span>Тёплые полы и отделка</div>
              <div class="spec-item" data-measure="text"><span class="sq"></span>Вода и биоочистка в доме</div>
              <div class="spec-item" data-measure="text"><span class="sq"></span>Газ по границе · котельная</div>
            </div>
          </div>
          <div class="tile k" data-photo><div class="pic-inner"><img src="${P.kitchen}" alt=""></div></div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944):
  // Сверху на всю ширину — полный главный фасад (1.66:1),
  // посередине — пара боковой фасад (38%) + кухня (62%),
  // снизу — чёткий графитовый инженерный паспорт с 3 золотыми пунктами!
  const fH = is11 ? 372 : 472;
  const midH = is11 ? 264 : 338;
  return wrap(W, H, `
    ${shared}
    .wrap {
      position: relative; z-index: 1; width: 100%; height: 100%;
      padding: ${is11 ? '24px 26px' : '26px 28px'};
      display: flex; flex-direction: column; justify-content: space-between; gap: 14px;
    }
    .topbar { height: 40px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
    .logo { width: ${is11 ? 164 : 172}px; height: auto; }
    .badge {
      font-size: 13px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase;
      color: #E0A84B;
    }

    .facade-row { height: ${fH}px; flex-shrink: 0; }
    .f img { object-position: 54% 48%; }

    .mid-row {
      display: grid; grid-template-columns: 0.78fr 1.22fr; gap: 14px;
      height: ${midH}px; flex-shrink: 0;
    }
    .s img { object-position: 46% 36%; }
    .k img { object-position: 38% 50%; }

    .spec {
      padding: ${is11 ? '18px 22px' : '22px 26px'};
      display: flex; align-items: center; justify-content: space-between; gap: 22px;
      flex-shrink: 0;
    }
    .spec-left { flex-shrink: 0; }
    .spec-k { font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: #E0A84B; margin-bottom: 5px; }
    .spec-h { font-size: ${is11 ? 28 : 31}px; font-weight: 700; line-height: 1.05; letter-spacing: -0.025em; color: #FFFFFF; }
    .list {
      display: flex; flex-direction: column; gap: ${is11 ? 9 : 10}px;
      border-left: 1px solid rgba(255,255,255,0.16); padding-left: 22px;
    }
    .spec-item { font-size: ${is11 ? 18 : 19.5}px; line-height: 1.22; }
  `, `
    <div class="grain"></div>
    <div class="wrap">
      <div class="topbar">
        <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
        <div class="badge" data-measure="text">Липовая-85 · 98 м² · 6 сот.</div>
      </div>
      <div class="tile f facade-row" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
      <div class="mid-row">
        <div class="tile s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        <div class="tile k" data-photo><div class="pic-inner"><img src="${P.kitchen}" alt=""></div></div>
      </div>
      <div class="spec">
        <div class="spec-left">
          <div class="spec-k" data-measure="text">Комплектация</div>
          <div class="spec-h" data-measure="text">Не коробка —<br>готовый дом</div>
        </div>
        <div class="list">
          <div class="spec-item" data-measure="text"><span class="sq"></span>Тёплые полы и отделка</div>
          <div class="spec-item" data-measure="text"><span class="sq"></span>Вода и биоочистка в доме</div>
          <div class="spec-item" data-measure="text"><span class="sq"></span>Газ по границе · котельная</div>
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
];

const CONCEPTS = [
  ['D1-chertezh', buildD1],
  ['D2-zhurnal', buildD2],
  ['D3-grafit', buildD3],
  ['D4-hvoya', buildD4],
];

const photos = await prepPhotos();
const browser = await chromium.launch({ headless: true });

try {
  const results = [];
  for (const [slug, builder] of CONCEPTS) {
    for (const [tag, W, H] of SIZES) {
      const name = `${slug}-${tag}.jpg`;
      const outPath = path.join(OUT_DIR, name);
      const html = builder(tag, W, H, photos);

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
        `${ok ? 'OK  ' : 'FAIL'} | ${name.padEnd(22)} | ${W}×${H} | text+logo: ${String(audit.textPct).padStart(5)}% | clip:${audit.clipped} ovlp:${audit.photoOverlap} | ${kb} KB`
      );
    }
  }
  const fails = results.filter((r) => !r.ok);
  console.log(`\nDone: ${results.length} files generated, ${fails.length} issues.`);
  if (fails.length) process.exitCode = 1;
} finally {
  await browser.close();
}
