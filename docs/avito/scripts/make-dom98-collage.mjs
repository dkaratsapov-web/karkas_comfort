#!/usr/bin/env node
/**
 * Коллажи Avito Ads (3 фото в одном кадре: главный фасад + кухня + боковой фасад)
 * для объявления «Дом 98 м² на участке 6 сот.» (проект Липовая-85, iid=8466572874).
 * 2 варианта (чистый «Анти-глянец» и «Чертёж» с плашкой ≤14% текста) × 3 пропорции (4:5, 4:3, 1:1).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const OUT = '/home/agywork/projects/karkas_comfort/docs/avito/kreativy/dom-98-lipovaya';
const RAW = '/home/agywork/.gemini/antigravity/brain/3c7367c4-8f28-4e9d-be73-90ce364f079a/scratch/dom-98-raw';
const FONT = '/home/agywork/projects/karkas_comfort/tools/fonts-src/Onest.ttf';

fs.mkdirSync(OUT, { recursive: true });

const toDataUri = (fp, mime) => `data:${mime};base64,${fs.readFileSync(fp).toString('base64')}`;
const p1 = toDataUri(`${RAW}/photo-1.webp`, 'image/webp'); // кухня
const p2 = toDataUri(`${RAW}/photo-2.webp`, 'image/webp'); // главный фасад
const p3 = toDataUri(`${RAW}/photo-3.webp`, 'image/webp'); // боковой фасад
const fontB64 = fs.readFileSync(FONT).toString('base64');

const SIZES = [
  { key: '4x5', w: 900, h: 1125, layout: 'top-bottom' },
  { key: '1x1', w: 944, h: 944, layout: 'top-bottom' },
  { key: '4x3', w: 1080, h: 810, layout: 'left-right' },
];

function buildCollageHtml(sz, withBar) {
  const gap = 8;
  const barH = withBar ? (sz.key === '4x5' ? 144 : sz.key === '1x1' ? 126 : 112) : 0;
  const gridH = sz.h - barH;

  // Все кропы гарантированно отрезают водяной знак Avito (правый нижний угол) и мусор по краям
  const gridCss =
    sz.layout === 'top-bottom'
      ? `
        .grid {
          display: grid;
          width: ${sz.w}px;
          height: ${gridH}px;
          grid-template-rows: 60% 1fr;
          grid-template-columns: 1fr 1fr;
          gap: ${gap}px;
          padding: ${gap}px;
          background: #F4F5F2;
        }
        .main { grid-column: 1 / 3; grid-row: 1; }
        .sub1 { grid-column: 1; grid-row: 2; }
        .sub2 { grid-column: 2; grid-row: 2; }
      `
      : `
        .grid {
          display: grid;
          width: ${sz.w}px;
          height: ${gridH}px;
          grid-template-columns: 62% 1fr;
          grid-template-rows: 1fr 1fr;
          gap: ${gap}px;
          padding: ${gap}px;
          background: #F4F5F2;
        }
        .main { grid-column: 1; grid-row: 1 / 3; }
        .sub1 { grid-column: 2; grid-row: 1; }
        .sub2 { grid-column: 2; grid-row: 2; }
      `;

  const mainCrop =
    sz.layout === 'top-bottom'
      ? 'object-position: 64% 34%; transform: scale(1.26); transform-origin: 66% 30%;'
      : 'object-position: 62% 40%; transform: scale(1.16); transform-origin: 60% 34%;';

  const barHtml = withBar
    ? `
    <div class="bar">
      <div class="bar-left">
        <div class="tag"><span class="dim"></span>ТВЕРЬ · 6 КМ ДО ЦЕНТРА · ЛИПОВАЯ-85</div>
        <div class="hl">Дом 98 м² · 6 сот. ИЖС</div>
      </div>
      <div class="bar-right">
        <div class="pill">4 комнаты · Ремонт</div>
        <div class="sub">Семейная ипотека · Эскроу</div>
      </div>
    </div>`
    : '';

  const hlSize = sz.key === '4x5' ? 40 : sz.key === '1x1' ? 37 : 34;
  const tagSize = sz.key === '4x5' ? 13 : 12.5;
  const subSize = sz.key === '4x5' ? 16 : 15;

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  @font-face {
    font-family: "Onest";
    src: url("data:font/ttf;base64,${fontB64}") format("truetype");
    font-weight: 100 900;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: ${sz.w}px; height: ${sz.h}px; overflow: hidden;
    background: #14171A; font-family: "Onest", sans-serif;
  }
  ${gridCss}
  .cell {
    position: relative; overflow: hidden; border-radius: 6px; background: #1C2126;
  }
  .cell img {
    width: 100%; height: 100%; object-fit: cover; display: block;
  }
  .main img {
    filter: brightness(1.07) contrast(1.06) saturate(1.08);
    ${mainCrop}
  }
  .sub1 img {
    /* Кухня: отрезаем водяной знак Avito справа внизу */
    filter: brightness(1.10) contrast(1.05) saturate(1.06);
    object-position: 36% 32%;
    transform: scale(1.18);
    transform-origin: 32% 28%;
  }
  .sub2 img {
    /* Боковой светлый фасад: отрезаем доски и Avito справа внизу */
    filter: brightness(1.07) contrast(1.06) saturate(1.06);
    object-position: 34% 26%;
    transform: scale(1.24);
    transform-origin: 30% 22%;
  }
  .bar {
    width: ${sz.w}px;
    height: ${barH}px;
    background: #14171A;
    padding: 0 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-top: 3px solid #C8871F;
  }
  .bar-left { display: flex; flex-direction: column; gap: 5px; }
  .tag {
    display: inline-flex; align-items: center; gap: 8px;
    font-size: ${tagSize}px; font-weight: 700; letter-spacing: 0.08em; color: #E3A94B;
  }
  .dim {
    display: inline-block; width: 18px; height: 2px; background: #E3A94B; position: relative;
  }
  .dim::before, .dim::after {
    content: ""; position: absolute; top: -3px; width: 2px; height: 8px; background: #E3A94B;
  }
  .dim::before { left: 0; }
  .dim::after { right: 0; }
  .hl {
    font-size: ${hlSize}px; font-weight: 800; color: #FFFFFF; line-height: 1.05; letter-spacing: -0.02em;
  }
  .bar-right {
    display: flex; flex-direction: column; align-items: flex-end; gap: 6px;
  }
  .pill {
    background: #1E4A35; color: #FFFFFF; font-size: ${subSize}px; font-weight: 700;
    padding: 6px 14px; border-radius: 5px; white-space: nowrap;
  }
  .sub {
    color: #C9D2CE; font-size: ${subSize - 1}px; font-weight: 500; white-space: nowrap;
  }
</style></head>
<body>
  <div class="grid">
    <div class="cell main"><img src="${p2}" /></div>
    <div class="cell sub1"><img src="${p1}" /></div>
    <div class="cell sub2"><img src="${p3}" /></div>
  </div>
  ${barHtml}
</body></html>`;
}

const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await b.newPage();

for (const mode of [
  { prefix: '05-kollazh-clean', withBar: false },
  { prefix: '06-kollazh-akcent', withBar: true },
]) {
  for (const sz of SIZES) {
    await page.setViewportSize({ width: sz.w, height: sz.h });
    await page.setContent(buildCollageHtml(sz, mode.withBar), { waitUntil: 'load' });
    const outPath = path.join(OUT, `${mode.prefix}-${sz.key}.jpg`);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 92 });
    const kb = Math.round(fs.statSync(outPath).size / 1024);
    console.log(`${mode.prefix}-${sz.key}.jpg -> ${sz.w}x${sz.h} (${kb} KB)`);
  }
}

await b.close();
