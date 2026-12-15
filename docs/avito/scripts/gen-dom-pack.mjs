// Универсальный быстрый генератор пакетов Avito Ads в утверждённой концепции «Чертёж»
// (4 ресайза: 4:5 900×1125, 4:3 1080×810, 1:1 944×944, 8:3 1600×600; чистый верх, без адреса,
// 4 крупных УТП-таба на всю ширину, понятные имена <slug>-{4x5,4x3,1x1,8x3}.jpg,
// параллельный рендер + 1 контакт-лист для мгновенной визуальной приёмки).
//
// Запуск:
//   docs/avito/scripts/gen-dom.sh --config /path/to/dom.json [--only 4x5,8x3] [--sheet /tmp/sheet.jpg] [--out /custom/dir]
//   cat dom.json | docs/avito/scripts/gen-dom.sh --stdin

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const sharp = require(path.join(ROOT, 'node_modules/sharp'));
const { chromium } = require('playwright');

// --- CLI args ---
const argv = process.argv.slice(2);
const arg = (flag) => {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : null;
};
const hasFlag = (flag) => argv.includes(flag);

let cfgRaw;
if (hasFlag('--stdin')) {
  cfgRaw = fs.readFileSync(0, 'utf8');
} else {
  const cfgPath = arg('--config');
  if (!cfgPath) {
    console.error('Usage: gen-dom-pack.mjs --config <dom.json> | --stdin [--only 4x5,8x3] [--sheet <path>] [--out <dir>]');
    process.exit(1);
  }
  cfgRaw = fs.readFileSync(cfgPath, 'utf8');
}
const cfg = JSON.parse(cfgRaw);

const OUT_DIR = arg('--out') || path.join(ROOT, 'docs/avito/kreativy', cfg.slug);
const SHEET_PATH = arg('--sheet') || `/tmp/${cfg.slug}-sheet.jpg`;
const ONLY = arg('--only') ? new Set(arg('--only').split(',').map((s) => s.trim())) : null;

fs.mkdirSync(OUT_DIR, { recursive: true });

const FONT_B64 = fs.readFileSync(path.join(ROOT, 'assets/fonts/onest-wght.woff2')).toString('base64');
const LOGO_DARK_SVG = fs
  .readFileSync(path.join(ROOT, 'assets/img/logo-h.svg'), 'utf8')
  .replaceAll('#F9B233', '#9E6914'); // Контрастная бронза для светлого фона (≥4.5:1)
const LOGO_DARK_URI = `data:image/svg+xml;base64,${Buffer.from(LOGO_DARK_SVG).toString('base64')}`;

const NOISE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="0.45"/></svg>`
)}`;

async function processPhoto(spec, useWide = false) {
  if (!spec || !spec.path) return null;
  let img = sharp(spec.path);
  const meta = await img.metadata();

  // Белая маска (например, убрать водяной знак Авито с белого поля планировки)
  if (spec.whitePatch) {
    const wp = spec.whitePatch;
    const w = wp.width || 140;
    const h = wp.height || 60;
    const left = wp.left ?? Math.max(0, meta.width - w);
    const top = wp.top ?? Math.max(0, meta.height - h);
    const patch = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#FFFFFF"/></svg>`);
    img = img.composite([{ input: patch, left, top }]);
  }

  const crop = useWide && spec.cropWide ? spec.cropWide : spec.crop;
  if (crop) {
    img = img.extract({
      left: Math.max(0, Math.round(crop.left)),
      top: Math.max(0, Math.round(crop.top)),
      width: Math.min(meta.width - Math.round(crop.left), Math.round(crop.width)),
      height: Math.min(meta.height - Math.round(crop.top), Math.round(crop.height)),
    });
  } else if (!spec.isPlan && spec.autoTrimBottom !== false) {
    // По умолчанию аккуратно срезаем нижние 8% с водяным знаком Авито, если кроп не задан вручную
    const trimH = Math.round(meta.height * 0.91);
    img = img.extract({ left: 0, top: 0, width: meta.width, height: trimH });
  }

  if (spec.isPlan) {
    img = img.sharpen({ sigma: 0.55 });
  } else {
    img = img
      .modulate({ brightness: spec.brightness ?? 1.05, saturation: spec.saturation ?? 1.06 })
      .linear(1.05, -4)
      .sharpen({ sigma: 0.62 });
  }

  const buf = await img.jpeg({ quality: spec.isPlan ? 95 : 94, progressive: false }).toBuffer();
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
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

function renderTabs(tabs, wide) {
  return tabs
    .map((t) => {
      const val = wide && t.vWide ? t.vWide : t.v;
      return `<div class="stamp-cell">
        <div class="stamp-k" data-measure="text">${t.k}</div>
        <div class="stamp-v${t.gold ? ' gold' : ''}" data-measure="text">${val}</div>
      </div>`;
    })
    .join('\n');
}

function renderSecondarySlot(src, spec, extraClass = '') {
  if (spec?.isPlan) {
    if (spec.planMeta) {
      return `<div class="bezel plan-card ${extraClass}">
        <div class="pic-plan" data-photo><img src="${src}" alt=""></div>
        <div class="plan-meta">
          <span data-measure="text">${spec.planMeta[0]}</span>
          <span data-measure="text">${spec.planMeta[1]}</span>
        </div>
      </div>`;
    }
    return `<div class="bezel ${extraClass}" data-photo><div class="pic-plan"><img src="${src}" alt=""></div></div>`;
  }
  return `<div class="bezel ${extraClass}" data-photo><div class="pic-inner"><img src="${src}" style="object-position:${spec?.pos || '50% 50%'}" alt=""></div></div>`;
}

function buildHtml(tag, W, H, P) {
  const is43 = tag === '4x3';
  const is11 = tag === '1x1';
  const is83 = tag === '8x3';

  const mainPos = cfg.photos.main?.pos || '50% 50%';
  const rightPos = cfg.photos.right?.pos || '48% 50%';
  const leftSpec = cfg.photos.left;
  const tabs4 = cfg.tabs.slice(0, 4);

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
    .stamp {
      display: grid; grid-template-columns: repeat(4, 1fr);
      border: 1.5px solid rgba(22,26,24,0.28);
      background: #FAF8F4;
      box-shadow: 0 8px 22px rgba(22,26,24,0.07);
      flex: 1; min-width: 0;
    }
    .stamp-cell {
      padding: 16px 14px;
      border-right: 1px solid rgba(22,26,24,0.16);
      display: flex; flex-direction: column; justify-content: center;
    }
    .stamp-cell:last-child { border-right: none; }
    .stamp-k {
      font-size: 13px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.07em; color: #545C56; margin-bottom: 6px; white-space: nowrap;
    }
    .stamp-v {
      font-size: 27px; font-weight: 700; color: #14171A;
      letter-spacing: -0.025em; line-height: 1.04; white-space: nowrap;
    }
    .stamp-v.gold { color: #9C6819; }
  `;

  if (is83) {
    return wrap(W, H, `
      ${paperCss}
      .shell {
        position: relative; z-index: 1; width: 100%; height: 100%;
        padding: 32px 38px;
        display: grid; grid-template-columns: 470px 1.20fr 1fr; gap: 20px;
      }
      .info {
        display: flex; flex-direction: column; justify-content: space-between;
        padding-right: 4px; min-width: 0; min-height: 0;
      }
      .logo { width: 188px; height: auto; }
      .mid-copy { margin: 10px 0; }
      .headline {
        font-size: 42px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
      }
      .headline span { color: #9C6819; }

      .stamp {
        flex: none;
        display: grid; grid-template-columns: 1fr 1fr;
        border: 1.5px solid rgba(22,26,24,0.28);
        background: #FAF8F4;
        box-shadow: 0 8px 22px rgba(22,26,24,0.07);
      }
      .stamp-cell {
        padding: 18px 20px;
        border-right: 1px solid rgba(22,26,24,0.16);
        border-bottom: 1px solid rgba(22,26,24,0.16);
      }
      .stamp-cell:nth-child(2n) { border-right: none; }
      .stamp-cell:nth-last-child(-n+2) { border-bottom: none; }
      .stamp-k { font-size: 13px; margin-bottom: 6px; }
      .stamp-v { font-size: 29px; }
    `, `
      <div class="grain"></div>
      <div class="frame-outer"></div>
      <div class="shell">
        <div class="info">
          <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
          <div class="mid-copy">
            <div class="headline" data-measure="text">${cfg.titleLine1}<br><span>${cfg.price}</span></div>
          </div>
          <div class="stamp">${renderTabs(tabs4, true)}</div>
        </div>
        <div class="bezel" data-photo><div class="pic-inner"><img src="${P.main}" style="object-position:${mainPos}" alt=""></div></div>
        ${renderSecondarySlot(P.left, leftSpec)}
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
        height: 558px; margin: 12px 0 14px;
        display: grid; grid-template-columns: 1.26fr 1fr; gap: 14px;
        min-height: 0;
      }
      .col-l { display: grid; grid-template-rows: 1.32fr 1fr; gap: 14px; min-height: 0; }

      .footer {
        flex-shrink: 0;
        border-top: 1px solid rgba(22,26,24,0.16); padding-top: 14px;
        display: flex; align-items: stretch; justify-content: space-between; gap: 24px;
      }
      .head-wrap { display: flex; flex-direction: column; justify-content: center; flex-shrink: 0; }
      .headline {
        font-size: 38px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
        white-space: nowrap;
      }
      .headline span { color: #9C6819; }
      .stamp-cell { padding: 16px 18px; }
      .stamp-k { font-size: 13.5px; }
      .stamp-v { font-size: 29px; }
    `, `
      <div class="grain"></div>
      <div class="frame-outer"></div>
      <div class="shell">
        <div class="topbar">
          <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
        </div>
        <div class="grid">
          <div class="col-l">
            <div class="bezel" data-photo><div class="pic-inner"><img src="${P.mainWide}" style="object-position:${mainPos}" alt=""></div></div>
            <div class="bezel" data-photo><div class="pic-inner"><img src="${P.right}" style="object-position:${rightPos}" alt=""></div></div>
          </div>
          ${renderSecondarySlot(P.left, leftSpec)}
        </div>
        <div class="footer">
          <div class="head-wrap">
            <div class="headline" data-measure="text">${cfg.titleLine1}<br><span>${cfg.price}</span></div>
          </div>
          <div class="stamp">${renderTabs(tabs4, true)}</div>
        </div>
      </div>
    `);
  }

  // 4:5 (900×1125) & 1:1 (944×944)
  const gridH = is11 ? 634 : 802;
  const leftSimple = { ...leftSpec, planMeta: null };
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
    .row2 { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 14px; min-height: 0; }

    .footer {
      flex-shrink: 0;
      border-top: 1px solid rgba(22,26,24,0.16); padding-top: ${is11 ? '14px' : '16px'};
      display: flex; align-items: stretch; justify-content: space-between; gap: 20px;
    }
    .head-wrap { display: flex; flex-direction: column; justify-content: center; flex-shrink: 0; }
    .headline {
      font-size: 37px; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; color: #14171A;
      white-space: nowrap;
    }
    .headline span { color: #9C6819; }
    .stamp-cell { padding: ${is11 ? '16px 14px' : '18px 14px'}; }
    .stamp-k { font-size: 13px; }
    .stamp-v { font-size: ${is11 ? 28 : 27}px; }
  `, `
    <div class="grain"></div>
    <div class="frame-outer"></div>
    <div class="shell">
      <div class="topbar">
        <img class="logo" data-measure="logo" src="${LOGO_DARK_URI}" alt="">
      </div>
      <div class="collage">
        <div class="bezel" data-photo><div class="pic-inner"><img src="${is11 ? P.mainWide : P.main}" style="object-position:${mainPos}" alt=""></div></div>
        <div class="row2">
          ${renderSecondarySlot(P.left, leftSimple)}
          <div class="bezel" data-photo><div class="pic-inner"><img src="${P.right}" style="object-position:${rightPos}" alt=""></div></div>
        </div>
      </div>
      <div class="footer">
        <div class="head-wrap">
          <div class="headline" data-measure="text">${cfg.titleLine1}<br><span>${cfg.price}</span></div>
        </div>
        <div class="stamp">${renderTabs(tabs4, false)}</div>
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

// Сборка 1 контакт-листа (все 4 ресайза на одном изображении) для мгновенной визуальной приёмки
async function buildContactSheet(rendered, outPath) {
  const byTag = Object.fromEntries(rendered.map((r) => [r.tag, r]));
  const items = [];
  if (byTag['4x5']) {
    items.push({
      input: await sharp(byTag['4x5'].outPath).resize(440, 550).toBuffer(),
      left: 24,
      top: 24,
    });
  }
  if (byTag['4x3']) {
    items.push({
      input: await sharp(byTag['4x3'].outPath).resize(540, 405).toBuffer(),
      left: 488,
      top: 24,
    });
  }
  if (byTag['1x1']) {
    items.push({
      input: await sharp(byTag['1x1'].outPath).resize(520, 520).toBuffer(),
      left: 1052,
      top: 24,
    });
  }
  if (byTag['8x3']) {
    items.push({
      input: await sharp(byTag['8x3'].outPath).resize(1120, 420).toBuffer(),
      left: 24,
      top: 598,
    });
  }
  await sharp({
    create: { width: 1596, height: 1042, channels: 3, background: { r: 24, g: 27, b: 30 } },
  })
    .composite(items)
    .jpeg({ quality: 88, progressive: false })
    .toFile(outPath);
}

const ALL_SIZES = [
  ['4x5', 900, 1125],
  ['4x3', 1080, 810],
  ['1x1', 944, 944],
  ['8x3', 1600, 600],
];
const SIZES = ONLY ? ALL_SIZES.filter(([t]) => ONLY.has(t)) : ALL_SIZES;

const t0 = Date.now();
const [main, mainWide, left, right] = await Promise.all([
  processPhoto(cfg.photos.main, false),
  processPhoto(cfg.photos.main, true),
  processPhoto(cfg.photos.left, false),
  processPhoto(cfg.photos.right, false),
]);
const P = { main, mainWide: mainWide || main, left, right };

const browser = await chromium.launch({ headless: true });
try {
  // Параллельный рендер всех выбранных ресайзов одновременно!
  const results = await Promise.all(
    SIZES.map(async ([tag, W, H]) => {
      const name = `${cfg.slug}-${tag}.jpg`;
      const outPath = path.join(OUT_DIR, name);
      const html = buildHtml(tag, W, H, P);

      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);

      const audit = await auditPage(page, W, H);
      const pngBuf = await page.screenshot({ type: 'png' });
      await page.close();

      await sharp(pngBuf).jpeg({ quality: 92, progressive: false }).toFile(outPath);
      const kb = Math.round(fs.statSync(outPath).size / 1024);
      const ok = audit.textPct <= 20 && kb <= 2000 && audit.clipped === 0 && audit.photoOverlap === 0;
      return { tag, name, outPath, W, H, ...audit, kb, ok };
    })
  );

  for (const r of results) {
    console.log(
      `${r.ok ? 'OK  ' : 'FAIL'} | ${r.name.padEnd(26)} | ${r.W}×${r.H} | text+logo: ${String(r.textPct).padStart(5)}% | clip:${r.clipped} ovlp:${r.photoOverlap} | ${r.kb} KB`
    );
  }

  if (SHEET_PATH && !hasFlag('--no-sheet')) {
    await buildContactSheet(results, SHEET_PATH);
    console.log(`SHEET | ${SHEET_PATH}`);
  }

  const fails = results.filter((r) => !r.ok);
  console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${results.length} files, ${fails.length} issues.`);
  if (fails.length) process.exitCode = 1;
} finally {
  await browser.close();
}
