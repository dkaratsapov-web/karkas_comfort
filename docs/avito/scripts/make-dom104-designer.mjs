// Премиальные дизайнерские коллажи для Avito Ads (Click-in на объявление 8411816686 — «Неготино — 104,3 м²», 7,7 млн ₽).
// 4 непохожие концепции × 3 пропорции Avito Ads (4:5 900×1125, 4:3 1080×810, 1:1 944×944) = 12 baseline JPEG.
// Запуск:
//   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
//   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
//   node docs/avito/scripts/make-dom104-designer.mjs

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const sharp = require(path.join(ROOT, 'node_modules/sharp'));
const { chromium } = require('playwright');

const RAW_DIR = '/home/agywork/.gemini/antigravity/brain/3c7367c4-8f28-4e9d-be73-90ce364f079a/.user_uploaded';
const OUT_DIR = path.join(ROOT, 'docs/avito/kreativy/dom-104-negotino');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FONT_B64 = fs.readFileSync(path.join(ROOT, 'assets/fonts/onest-wght.woff2')).toString('base64');
const LOGO_DARK_SVG = fs
  .readFileSync(path.join(ROOT, 'assets/img/logo-h.svg'), 'utf8')
  .replaceAll('#F9B233', '#9E6914'); // Контрастная бронза для светлых макетов (≥4.5:1)
const LOGO_LIGHT_SVG = fs.readFileSync(path.join(ROOT, 'assets/img/logo-h-on-dark.svg'), 'utf8');

const LOGO_DARK_URI = `data:image/svg+xml;base64,${Buffer.from(LOGO_DARK_SVG).toString('base64')}`;
const LOGO_LIGHT_URI = `data:image/svg+xml;base64,${Buffer.from(LOGO_LIGHT_SVG).toString('base64')}`;

// 1. Чистые кропы всех 4 исходных фото (0 пикселей водяного знака Авито, без ЛЭП, чужих машин и незашитого потолка)
async function prepPhotos() {
  // 1) Главный фасад с большой террасой 15 м² (1024×768) — убираем ЛЭП слева, машину справа, Avito снизу
  const facadeBuf = await sharp(path.join(RAW_DIR, 'media_1797325477790_4f983903.jpg'))
    .extract({ left: 205, top: 108, width: 735, height: 492 })
    .modulate({ brightness: 1.07, saturation: 1.08 })
    .linear(1.07, -6)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94, progressive: false })
    .toBuffer();

  // 1b) Более широкий кроп главного фасада для широких баннерных слотов (1:1) — чтобы весь конёк и все ступеньки помещались целиком
  const facadeWideBuf = await sharp(path.join(RAW_DIR, 'media_1797325477790_4f983903.jpg'))
    .extract({ left: 162, top: 136, width: 820, height: 454 })
    .modulate({ brightness: 1.07, saturation: 1.08 })
    .linear(1.07, -6)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94, progressive: false })
    .toBuffer();

  // 2) Цветная планировка с размерами (1024×724) — убираем Avito в правом нижнем углу пустого поля, усиливаем чёткость
  const whitePatch = Buffer.from('<svg width="130" height="54"><rect width="130" height="54" fill="#FFFFFF"/></svg>');
  const planBuf = await sharp(path.join(RAW_DIR, 'media_1797325565401_30fc0699.jpg'))
    .composite([{ input: whitePatch, left: 894, top: 670 }])
    .extract({ left: 86, top: 44, width: 862, height: 646 })
    .sharpen({ sigma: 0.55 })
    .jpeg({ quality: 95, progressive: false })
    .toBuffer();

  // 3) Второй ракурс дома со стороны крыльца (1024×768) — чистый фасад без Avito
  const sideBuf = await sharp(path.join(RAW_DIR, 'media_1797325601001_7766a858.jpg'))
    .extract({ left: 36, top: 66, width: 870, height: 556 })
    .modulate({ brightness: 1.07, saturation: 1.08 })
    .linear(1.07, -6)
    .sharpen({ sigma: 0.65 })
    .jpeg({ quality: 94, progressive: false })
    .toBuffer();

  // 4) Внутренняя отделка: имитация бруса + ровная стяжка тёплого пола (1024×768) — без незашитого потолка, провода слева и Avito
  const interiorBuf = await sharp(path.join(RAW_DIR, 'media_1797325618315_aac2ffc4.jpg'))
    .extract({ left: 242, top: 118, width: 705, height: 575 })
    .modulate({ brightness: 1.06, saturation: 1.06 })
    .linear(1.06, -5)
    .sharpen({ sigma: 0.6 })
    .jpeg({ quality: 94, progressive: false })
    .toBuffer();

  return {
    facade: `data:image/jpeg;base64,${facadeBuf.toString('base64')}`,
    facadeWide: `data:image/jpeg;base64,${facadeWideBuf.toString('base64')}`,
    plan: `data:image/jpeg;base64,${planBuf.toString('base64')}`,
    side: `data:image/jpeg;base64,${sideBuf.toString('base64')}`,
    interior: `data:image/jpeg;base64,${interiorBuf.toString('base64')}`,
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

/* ============================================================================
 * D1 — «ЧЕРТЁЖ / ЦЕНА-ФИЛЬТР 7,7 МЛН ₽ С УЧАСТКОМ И СЕТЯМИ»
 * Фирменная чертёжная бумага #EDE8DF с сеткой, золотой размерной линией,
 * Double-Bezel паспарту-рамками, цветной планировкой и штампом 7,7 млн ₽.
 * ========================================================================== */
function buildD1(tag, W, H, P) {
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
    .dim-line { display: flex; align-items: center; gap: 10px; }
    .dim-rule { width: 44px; height: 1.5px; background: #B67D24; position: relative; }
    .dim-rule::before, .dim-rule::after {
      content: ''; position: absolute; top: -4px; width: 1.5px; height: 9px; background: #B67D24;
    }
    .dim-rule::before { left: 0; } .dim-rule::after { right: 0; }
    .dim-txt { font-size: 13px; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase; color: #5C4626; }
    .stamp {
      display: grid; grid-template-columns: repeat(4, auto);
      border: 1.5px solid rgba(22,26,24,0.26);
      background: #FAF8F4;
      box-shadow: 0 6px 18px rgba(22,26,24,0.06);
      flex-shrink: 0;
    }
    .stamp-cell {
      padding: 12px 18px;
      border-right: 1px solid rgba(22,26,24,0.16);
      display: flex; flex-direction: column; justify-content: center;
    }
    .stamp-cell:last-child { border-right: none; }
    .stamp-k {
      font-size: 11.5px; font-weight: 600; text-transform: uppercase;
      letter-spacing: 0.08em; color: #545C56; margin-bottom: 4px; white-space: nowrap;
    }
    .stamp-v {
      font-size: 23px; font-weight: 700; color: #14171A;
      letter-spacing: -0.025em; line-height: 1.05; white-space: nowrap;
    }
    .stamp-v.gold { color: #9C6819; }
  `;

  if (is83) {
    // 1600×600 (8:3): широкоформатный чертёжный лист — слева бренд + цена + 4 крупных УТП-таба (2×2),
    // по центру главный фасад с террасой, справа крупная цветная планировка
    return wrap(W, H, `
      ${paperCss}
      .shell {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 32px 38px;
        display: grid; grid-template-columns: 440px 1.24fr 1fr; gap: 20px;
      }
      .info {
        display: flex; flex-direction: column; justify-content: space-between;
        padding-right: 4px; min-width: 0; min-height: 0;
      }
      .logo { width: 186px; height: auto; }
      .mid-copy { margin: 12px 0; }
      .headline {
        font-size: 40px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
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

      .main img { object-position: 52% 52%; }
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
            <div class="headline" data-measure="text">Дом 104,3 м² —<br><span>7,7 млн ₽</span></div>
            <div class="sub" data-measure="text">Неготино · 9 км до Твери</div>
          </div>
          <div class="stamp">
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Участок</div>
              <div class="stamp-v gold" data-measure="text">7 сот. ИЖС</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Сети</div>
              <div class="stamp-v" data-measure="text">в цене</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Спален</div>
              <div class="stamp-v" data-measure="text">3</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Терраса</div>
              <div class="stamp-v" data-measure="text">15 м²</div>
            </div>
          </div>
        </div>
        <div class="bezel main" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
        <div class="bezel plan-card">
          <div class="pic-plan" data-photo><img src="${P.plan}" alt=""></div>
          <div class="plan-meta">
            <span data-measure="text"><b>11,5 × 7,5 м</b> · 1 этаж</span>
            <span data-measure="text">Гостиная <b>21,4 м²</b></span>
          </div>
        </div>
      </div>
    `);
  }

  if (is43) {
    // 1080×810: сверху только чистый логотип, слева — 2 широких фасада, справа — планировка,
    // снизу — цена 7,7 млн ₽ и 4 крупных УТП-таба (Участок, Сети, Спален, Терраса)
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
        display: grid; grid-template-columns: 1.30fr 1fr; gap: 14px;
        min-height: 0;
      }
      .col-l { display: grid; grid-template-rows: 1.32fr 1fr; gap: 14px; min-height: 0; }
      .main img { object-position: 52% 52%; }
      .side img { object-position: 48% 52%; }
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
        font-size: 35px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
      }
      .headline span { color: #9C6819; }
      .sub { margin-top: 6px; font-size: 15.5px; font-weight: 500; color: #4A514C; }
      .stamp-cell { padding: 13px 20px; }
      .stamp-v { font-size: 24px; }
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
            <div class="bezel side" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
          </div>
          <div class="bezel plan-card">
            <div class="pic-plan" data-photo><img src="${P.plan}" alt=""></div>
            <div class="plan-meta">
              <span data-measure="text"><b>11,5 × 7,5 м</b> · 1 этаж</span>
              <span data-measure="text">Кухня-гостиная <b>21,4 м²</b></span>
            </div>
          </div>
        </div>
        <div class="footer">
          <div>
            <div class="headline" data-measure="text">Дом 104,3 м² —<br><span>7,7 млн ₽</span></div>
            <div class="sub" data-measure="text">Неготино · 9 км до Твери</div>
          </div>
          <div class="stamp">
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Участок</div>
              <div class="stamp-v gold" data-measure="text">7 сот. ИЖС</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Сети</div>
              <div class="stamp-v" data-measure="text">в цене</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Спален</div>
              <div class="stamp-v" data-measure="text">3</div>
            </div>
            <div class="stamp-cell">
              <div class="stamp-k" data-measure="text">Терраса</div>
              <div class="stamp-v" data-measure="text">15 м²</div>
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
    .main img { object-position: 52% 52%; }
    .side img { object-position: 48% 52%; }

    .footer {
      flex-shrink: 0;
      border-top: 1px solid rgba(22,26,24,0.16); padding-top: ${is11 ? '14px' : '16px'};
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    .headline {
      font-size: ${is11 ? 33 : 35}px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
      white-space: nowrap;
    }
    .headline span { color: #9C6819; }
    .sub { margin-top: 6px; font-size: ${is11 ? 15 : 15.5}px; font-weight: 500; color: #4A514C; }
    .stamp-cell { padding: ${is11 ? '12px 16px' : '13px 16px'}; }
    .stamp-k { font-size: ${is11 ? 11.5 : 11.5}px; }
    .stamp-v { font-size: ${is11 ? 23 : 23}px; }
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
          <div class="bezel side" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        </div>
      </div>
      <div class="footer">
        <div>
          <div class="headline" data-measure="text">Дом 104,3 м² —<br><span>7,7 млн ₽</span></div>
          <div class="sub" data-measure="text">Неготино · 9 км до Твери</div>
        </div>
        <div class="stamp">
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Участок</div>
            <div class="stamp-v gold" data-measure="text">7 сот.</div>
          </div>
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Сети</div>
            <div class="stamp-v" data-measure="text">в цене</div>
          </div>
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Спален</div>
            <div class="stamp-v" data-measure="text">3</div>
          </div>
          <div class="stamp-cell">
            <div class="stamp-k" data-measure="text">Терраса</div>
            <div class="stamp-v" data-measure="text">15 м²</div>
          </div>
        </div>
      </div>
    </div>
  `);
}

/* ============================================================================
 * D2 — «ЖУРНАЛ / СЕМЕЙНЫЙ ДОМ С ТЕРРАСОЙ 15 М²»
 * Чистый светлый редакционный лукбук: главный герой — фасад с крытой террасой,
 * рядом — планировка (кухня-гостиная 21,38 м² + 3 спальни) и второй ракурс.
 * ========================================================================== */
function buildD2(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';
  const is83 = tag === '8x3';

  if (is83) {
    // 1600×600 (8:3): светлый журнальный разворот — слева редакционная типографика, по центру фасад с террасой, справа планировка
    return wrap(W, H, `
      .canvas {
        background: #F5F2EB; color: #161A18;
        padding: 28px 34px;
        display: grid; grid-template-columns: 460px 1.25fr 1fr; gap: 20px;
      }
      .info {
        display: flex; flex-direction: column; justify-content: space-between;
        padding: 4px 4px 4px 0; min-width: 0; min-height: 0;
      }
      .logo { width: 184px; height: auto; }
      .pill {
        display: inline-block; background: #1E4A35; color: #F5F2EB;
        font-size: 14.5px; font-weight: 600; letter-spacing: 0.02em;
        padding: 8px 14px; margin-bottom: 14px;
      }
      .title {
        font-size: 38px; font-weight: 700; line-height: 1.06; letter-spacing: -0.025em; color: #14171A;
      }
      .title span { color: #9C6819; }
      .meta { margin-top: 10px; font-size: 16.5px; font-weight: 500; color: #4A514C; }
      .foot {
        border-top: 1px solid rgba(22,26,24,0.14); padding-top: 14px;
        display: flex; align-items: baseline; justify-content: space-between;
      }
      .price { font-size: 28px; font-weight: 700; color: #9C6819; letter-spacing: -0.02em; }
      .loc { font-size: 15px; font-weight: 600; color: #4A514C; }
      .card {
        background: #FFFFFF; padding: 6px;
        border: 1px solid rgba(22,26,24,0.09);
        box-shadow: 0 14px 30px rgba(20,23,26,0.10);
        min-width: 0; min-height: 0;
      }
      .card.f img { object-position: 52% 52%; }
    `, `
      <div class="info">
        <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
        <div>
          <div class="pill" data-measure="text">3 спальни · гостиная 21 м² · терраса 15 м²</div>
          <div class="title" data-measure="text">9 км до Твери <span>·</span><br>Школа и сад</div>
          <div class="meta" data-measure="text">Асфальт, остановка, ж/д станция · 7 сот. ИЖС</div>
        </div>
        <div class="foot">
          <div class="price" data-measure="text">7,7 млн ₽</div>
          <div class="loc" data-measure="text">Неготино · 104,3 м²</div>
        </div>
      </div>
      <div class="card f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
      <div class="card" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
    `);
  }

  if (is43) {
    // 1080×810: слева — 2 широких фасада в родных пропорциях (главный с террасой + со входа),
    // справа — редакционная колонка с логотипом, крупной планировкой и чистой типографикой
    return wrap(W, H, `
      .canvas {
        background: #F5F2EB; color: #161A18;
        padding: 24px 26px;
        display: grid; grid-template-columns: 56% 1fr; gap: 20px;
      }
      .left-col {
        display: grid; grid-template-rows: 1.34fr 1fr; gap: 14px;
        min-height: 0; min-width: 0;
      }
      .hero {
        background: #FFFFFF; padding: 6px;
        border: 1px solid rgba(22,26,24,0.09);
        box-shadow: 0 14px 30px rgba(20,23,26,0.10);
        min-height: 0; min-width: 0;
      }
      .hero.f img { object-position: 52% 52%; }
      .hero.s img { object-position: 48% 52%; }

      .col {
        display: flex; flex-direction: column; justify-content: space-between;
        min-height: 0; min-width: 0;
      }
      .col-top { height: 38px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
      .logo { width: 158px; height: auto; }
      .issue { font-size: 12px; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase; color: #8A5E2B; }

      .plan-box {
        height: 528px; margin: 14px 0 14px;
        background: #FFFFFF; padding: 10px;
        border: 1px solid rgba(22,26,24,0.10);
        box-shadow: 0 10px 22px rgba(20,23,26,0.07);
        min-height: 0; min-width: 0;
      }

      .editorial {
        flex-shrink: 0; border-top: 1px solid rgba(22,26,24,0.14); padding-top: 14px;
      }
      .pill {
        display: inline-block; background: #1E4A35; color: #F5F2EB;
        font-size: 13.5px; font-weight: 600; letter-spacing: 0.02em;
        padding: 6px 12px; margin-bottom: 9px;
      }
      .title {
        font-size: 29px; font-weight: 700; line-height: 1.06; letter-spacing: -0.025em; color: #14171A;
      }
      .meta { margin-top: 6px; font-size: 15px; font-weight: 500; color: #4A514C; }
      .meta b { color: #9C6819; font-weight: 700; }
    `, `
      <div class="left-col">
        <div class="hero f" data-photo><div class="pic-inner"><img src="${P.facadeWide}" alt=""></div></div>
        <div class="hero s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
      </div>
      <div class="col">
        <div class="col-top">
          <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
          <div class="issue" data-measure="text">104,3 м² · 7 сот.</div>
        </div>
        <div class="plan-box" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
        <div class="editorial">
          <div class="pill" data-measure="text">3 спальни · гостиная 21 м²</div>
          <div class="title" data-measure="text">Терраса 15 м² · 9 км</div>
          <div class="meta" data-measure="text">Школа, сад, асфальт, ж/д <b>·</b> 7,7 млн ₽</div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944)
  const heroH = is11 ? 446 : 566;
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
    .hero-wrap img { object-position: 52% 52%; }

    .pair {
      display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 14px;
      height: ${subH}px; margin-top: 14px; flex-shrink: 0;
    }
    .card {
      background: #FFFFFF; padding: 5px;
      border: 1px solid rgba(22,26,24,0.10);
      box-shadow: 0 10px 22px rgba(20,23,26,0.07);
      min-height: 0; min-width: 0;
    }
    .card.s img { object-position: 48% 52%; }

    .bottom {
      margin-top: 16px; padding-top: 15px;
      border-top: 1px solid rgba(22,26,24,0.14);
      display: flex; align-items: flex-end; justify-content: space-between; gap: 16px;
      flex-shrink: 0;
    }
    .pill {
      display: inline-block; background: #1E4A35; color: #F5F2EB;
      font-size: ${is11 ? 14.5 : 15.5}px; font-weight: 600; letter-spacing: 0.02em;
      padding: 6px 13px; margin-bottom: 9px;
    }
    .title {
      font-size: ${is11 ? 29 : 32}px; font-weight: 700; line-height: 1.06; letter-spacing: -0.025em; color: #14171A;
    }
    .title span { color: #9C6819; }
    .right { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; flex-shrink: 0; }
    .logo { width: ${is11 ? 166 : 172}px; height: auto; }
    .loc { font-size: 14.5px; font-weight: 600; color: #4A514C; }
  `, `
    <div>
      <div class="hero-wrap" data-photo><div class="pic-inner"><img src="${is11 ? P.facadeWide : P.facade}" alt=""></div></div>
      <div class="pair">
        <div class="card" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
        <div class="card s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
      </div>
    </div>
    <div class="bottom">
      <div>
        <div class="pill" data-measure="text">3 спальни · гостиная 21 м² · терраса 15 м²</div>
        <div class="title" data-measure="text">9 км до Твери <span>·</span> Школа и сад</div>
      </div>
      <div class="right">
        <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
        <div class="loc" data-measure="text">Неготино · 7,7 млн ₽</div>
      </div>
    </div>
  `);
}

/* ============================================================================
 * D3 — «ГРАФИТ И ЗОЛОТО / СЕМЕЙНАЯ ИПОТЕКА И ЭСКРОУ»
 * Тёмный архитектурный премиум: бело-графитовый дом идеально сочетается с
 * угольной палитрой и золотом. Без «топ-5 банков» (чисто по ФЗ-38).
 * ========================================================================== */
function buildD3(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';
  const is83 = tag === '8x3';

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

  if (is83) {
    // 1600×600 (8:3): тёмный графит с золотым свечением и хвойной плашкой цены
    return wrap(W, H, `
      ${bgCss}
      .wrap {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 28px 34px;
        display: grid; grid-template-columns: 465px 1.24fr 1fr; gap: 20px;
      }
      .left {
        display: flex; flex-direction: column; justify-content: space-between;
        min-width: 0; min-height: 0;
      }
      .logo { width: 184px; height: auto; }
      .gold-rule { width: 48px; height: 2px; background: #D89C3A; margin-bottom: 14px; }
      .eyebrow {
        font-size: 13.5px; font-weight: 600; letter-spacing: 0.11em; text-transform: uppercase;
        color: #E0A84B; margin-bottom: 10px;
      }
      .title {
        font-size: 44px; font-weight: 700; line-height: 1.02; letter-spacing: -0.03em; color: #F7F4EE;
      }
      .sub {
        margin-top: 12px; font-size: 16.5px; line-height: 1.38; color: rgba(244,241,234,0.82);
      }
      .band {
        padding: 15px 18px;
        background: linear-gradient(90deg, rgba(30,74,53,0.95), rgba(18,46,32,0.95));
        border-top: 2px solid #D89C3A;
        display: flex; align-items: baseline; justify-content: space-between; gap: 12px;
      }
      .band-num { font-size: 27px; font-weight: 700; color: #FFFFFF; white-space: nowrap; }
      .band-lbl { font-size: 14.5px; font-weight: 500; color: #E8C078; white-space: nowrap; }
      .f img { object-position: 52% 52%; }
    `, `
      <div class="grain"></div>
      <div class="wrap">
        <div class="left">
          <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
          <div>
            <div class="gold-rule"></div>
            <div class="eyebrow" data-measure="text">Эскроу · Банки-партнёры</div>
            <div class="title" data-measure="text">Семейная<br>ипотека</div>
            <div class="sub" data-measure="text">Маткапитал · СК «Каркас Комфорт» с 2009 г.</div>
          </div>
          <div class="band">
            <div class="band-num" data-measure="text">7,7 млн ₽</div>
            <div class="band-lbl" data-measure="text">104,3 м² · 7 сот. ИЖС</div>
          </div>
        </div>
        <div class="bezel f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
        <div class="bezel" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
      </div>
    `);
  }

  if (is43) {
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
      .gold-rule { width: 46px; height: 2px; background: #D89C3A; margin: 20px 0 13px; }
      .eyebrow {
        font-size: 13px; font-weight: 600; letter-spacing: 0.11em; text-transform: uppercase;
        color: #E0A84B; margin-bottom: 9px;
      }
      .title {
        font-size: 42px; font-weight: 700; line-height: 1.02; letter-spacing: -0.03em; color: #F7F4EE;
      }
      .sub {
        margin-top: 12px; font-size: 16px; font-weight: 400; line-height: 1.38; color: rgba(244,241,234,0.82);
      }
      .sub b { color: #F7F4EE; font-weight: 600; }
      .plan-slot { height: 356px; flex-shrink: 0; margin-top: 16px; }

      .right {
        display: grid; grid-template-rows: 1.18fr 1fr; gap: 14px;
        min-height: 0; min-width: 0;
      }
      .f img { object-position: 52% 52%; }
      .s img { object-position: 48% 52%; }
    `, `
      <div class="grain"></div>
      <div class="wrap">
        <div class="left">
          <div class="top-copy">
            <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
            <div class="gold-rule"></div>
            <div class="eyebrow" data-measure="text">Эскроу · Банки-партнёры</div>
            <div class="title" data-measure="text">Семейная<br>ипотека</div>
            <div class="sub" data-measure="text"><b>104,3 м² и 7 сот. — 7,7 млн ₽</b><br>Маткапитал · СК с 2009 года</div>
          </div>
          <div class="bezel plan-slot" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
        </div>
        <div class="right">
          <div class="bezel f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
          <div class="bezel s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944)
  const topH = is11 ? 350 : 445;
  const botH = is11 ? 306 : 386;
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

    .row1 { height: ${topH}px; margin-top: 14px; flex-shrink: 0; }
    .f img { object-position: 52% 52%; }

    .band {
      margin: ${is11 ? '14px 0' : '18px 0'};
      padding: ${is11 ? '15px 20px' : '18px 22px'};
      background: linear-gradient(90deg, rgba(30,74,53,0.95), rgba(18,46,32,0.95));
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
    .band-num { font-size: ${is11 ? 24 : 26}px; font-weight: 700; color: #FFFFFF; line-height: 1.05; white-space: nowrap; }
    .band-lbl { font-size: 13px; color: rgba(244,241,234,0.78); margin-top: 3px; white-space: nowrap; }

    .row2 {
      display: grid; grid-template-columns: 1fr 1.05fr; gap: 14px;
      height: ${botH}px; flex-shrink: 0;
    }
    .s img { object-position: 48% 52%; }
  `, `
    <div class="grain"></div>
    <div class="wrap">
      <div class="top">
        <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
        <div class="tag" data-measure="text">Эскроу · СК с 2009 г.</div>
      </div>
      <div class="bezel f row1" data-photo><div class="pic-inner"><img src="${is11 ? P.facadeWide : P.facade}" alt=""></div></div>
      <div class="band">
        <div>
          <div class="band-title" data-measure="text">Семейная ипотека</div>
          <div class="band-sub" data-measure="text">Эскроу · маткапитал · банки-партнёры</div>
        </div>
        <div class="band-right">
          <div class="band-num" data-measure="text">7,7 млн ₽</div>
          <div class="band-lbl" data-measure="text">104,3 м² · 7 сот.</div>
        </div>
      </div>
      <div class="row2">
        <div class="bezel s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        <div class="bezel" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
      </div>
    </div>
  `);
}

/* ============================================================================
 * D4 — «ХВОЯ И ИНЖЕНЕРИЯ / КОТЕЛЬНАЯ И СЕТИ ПОД КЛЮЧ»
 * Главный фасад + реальная стяжка тёплых полов и имитация бруса (без потолка)
 * + планировка с котельной 5,5 м² + крупный графитовый паспорт инженерии.
 * ========================================================================== */
function buildD4(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';
  const is83 = tag === '8x3';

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

  if (is83) {
    // 1600×600 (8:3): глубокая хвоя + графитовый паспорт коммуникаций слева, фасад по центру, планировка справа
    return wrap(W, H, `
      ${shared}
      .wrap {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 26px 32px;
        display: grid; grid-template-columns: 470px 1.24fr 1fr; gap: 18px;
      }
      .spec {
        padding: 26px 28px; display: flex; flex-direction: column; justify-content: space-between;
      }
      .spec-head { display: flex; align-items: center; justify-content: space-between; }
      .logo { width: 170px; height: auto; }
      .spec-k { font-size: 12.5px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #E0A84B; margin-bottom: 8px; }
      .spec-title {
        font-size: 36px; font-weight: 700; line-height: 1.05; letter-spacing: -0.025em; color: #FFFFFF;
      }
      .list { display: flex; flex-direction: column; gap: 13px; margin: 16px 0; }
      .spec-item { font-size: 19.5px; line-height: 1.22; }
      .spec-foot {
        border-top: 1px solid rgba(255,255,255,0.14); padding-top: 14px;
        display: flex; align-items: baseline; justify-content: space-between;
      }
      .price { font-size: 26px; font-weight: 700; color: #E0A84B; }
      .area { font-size: 14.5px; font-weight: 600; color: rgba(245,242,235,0.78); }
      .f img { object-position: 52% 52%; }
    `, `
      <div class="grain"></div>
      <div class="wrap">
        <div class="spec">
          <div class="spec-head">
            <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
          </div>
          <div>
            <div class="spec-k" data-measure="text">Коммуникации под ключ</div>
            <div class="spec-title" data-measure="text">Дом со всеми сетями</div>
          </div>
          <div class="list">
            <div class="spec-item" data-measure="text"><span class="sq"></span>Котёл 9 кВт, бойлер, вода</div>
            <div class="spec-item" data-measure="text"><span class="sq"></span>Тёплые полы и биоочистка</div>
            <div class="spec-item" data-measure="text"><span class="sq"></span>Газ по границе · 7 сот. ИЖС</div>
          </div>
          <div class="spec-foot">
            <div class="price" data-measure="text">7,7 млн ₽</div>
            <div class="area" data-measure="text">104,3 м² · Неготино</div>
          </div>
        </div>
        <div class="tile f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
        <div class="tile" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
      </div>
    `);
  }

  if (is43) {
    return wrap(W, H, `
      ${shared}
      .wrap {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 24px 26px; display: flex; flex-direction: column; gap: 14px;
      }
      .row-top {
        display: grid; grid-template-columns: 1.48fr 1fr; gap: 14px;
        height: 416px; flex-shrink: 0;
      }
      .f img { object-position: 52% 52%; }

      .row-bot {
        display: grid; grid-template-columns: 1.06fr 1fr; gap: 14px;
        height: 332px; flex-shrink: 0;
      }
      .spec {
        padding: 22px 24px; display: flex; flex-direction: column; justify-content: space-between;
      }
      .spec-head { display: flex; align-items: center; justify-content: space-between; }
      .logo { width: 152px; height: auto; }
      .area { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #E0A84B; }
      .spec-title {
        font-size: 28px; font-weight: 700; line-height: 1.06; letter-spacing: -0.025em; color: #FFFFFF;
      }
      .list { display: flex; flex-direction: column; gap: 11px; }
      .spec-item { font-size: 18px; line-height: 1.22; }
      .s img { object-position: 48% 52%; }
    `, `
      <div class="grain"></div>
      <div class="wrap">
        <div class="row-top">
          <div class="tile f" data-photo><div class="pic-inner"><img src="${P.facade}" alt=""></div></div>
          <div class="tile" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
        </div>
        <div class="row-bot">
          <div class="spec">
            <div class="spec-head">
              <img class="logo" data-measure="logo" src="${LOGO_LIGHT_URI}" alt="">
              <div class="area" data-measure="text">104,3 м² · 7,7 млн ₽</div>
            </div>
            <div class="spec-title" data-measure="text">Коммуникации под ключ</div>
            <div class="list">
              <div class="spec-item" data-measure="text"><span class="sq"></span>Котёл 9 кВт, бойлер, вода</div>
              <div class="spec-item" data-measure="text"><span class="sq"></span>Тёплые полы и биоочистка</div>
              <div class="spec-item" data-measure="text"><span class="sq"></span>Газ по границе · 7 сот. ИЖС</div>
            </div>
          </div>
          <div class="tile s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944)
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
      font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      color: #E0A84B;
    }

    .facade-row { height: ${fH}px; flex-shrink: 0; }
    .f img { object-position: 52% 52%; }

    .mid-row {
      display: grid; grid-template-columns: 1.04fr 0.96fr; gap: 14px;
      height: ${midH}px; flex-shrink: 0;
    }
    .s img { object-position: 48% 52%; }

    .spec {
      padding: ${is11 ? '18px 22px' : '22px 26px'};
      display: flex; align-items: center; justify-content: space-between; gap: 22px;
      flex-shrink: 0;
    }
    .spec-left { flex-shrink: 0; }
    .spec-k { font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: #E0A84B; margin-bottom: 5px; }
    .spec-h { font-size: ${is11 ? 27 : 30}px; font-weight: 700; line-height: 1.05; letter-spacing: -0.025em; color: #FFFFFF; }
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
        <div class="badge" data-measure="text">Неготино · 104,3 м² · 7,7 млн ₽</div>
      </div>
      <div class="tile f facade-row" data-photo><div class="pic-inner"><img src="${is11 ? P.facadeWide : P.facade}" alt=""></div></div>
      <div class="mid-row">
        <div class="tile" data-photo><div class="pic-plan"><img src="${P.plan}" alt=""></div></div>
        <div class="tile s" data-photo><div class="pic-inner"><img src="${P.side}" alt=""></div></div>
      </div>
      <div class="spec">
        <div class="spec-left">
          <div class="spec-k" data-measure="text">Коммуникации под ключ</div>
          <div class="spec-h" data-measure="text">Дом со всеми<br>сетями</div>
        </div>
        <div class="list">
          <div class="spec-item" data-measure="text"><span class="sq"></span>Котёл 9 кВт, бойлер, вода</div>
          <div class="spec-item" data-measure="text"><span class="sq"></span>Тёплые полы и биоочистка</div>
          <div class="spec-item" data-measure="text"><span class="sq"></span>Газ по границе · 7 сот. ИЖС</div>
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

/* Контрольный нативный «Анти-глянец» (0% текста, чистое живое фото фасада без ЛЭП и Avito) */
function buildA0(tag, W, H, P) {
  if (tag === '8x3') {
    // 1600×600: диптих из двух живых ракурсов дома без текста — ничего не обрезано
    return wrap(W, H, `
      .canvas { background: #EDE8DF; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .slot { position: relative; overflow: hidden; min-width: 0; min-height: 0; }
      .slot img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 52% 52%; }
    `, `
      <div class="slot" data-photo><img src="${P.facade}" alt=""></div>
      <div class="slot" data-photo><img src="${P.side}" alt=""></div>
    `);
  }
  const src = tag === '4x5' ? P.facade : P.facadeWide;
  return wrap(W, H, `
    .canvas { background: #121518; }
    .full { position: absolute; inset: 0; }
    .full img { width: 100%; height: 100%; object-fit: cover; object-position: 54% 52%; }
  `, `<div class="full" data-photo><img src="${src}" alt=""></div>`);
}

const CONCEPTS = [
  ['D1-chertezh', buildD1],
  ['D2-zhurnal', buildD2],
  ['D3-grafit', buildD3],
  ['D4-hvoya', buildD4],
  ['A0-antiglyanec', buildA0],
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
