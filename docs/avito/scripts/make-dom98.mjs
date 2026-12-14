#!/usr/bin/env node
/**
 * Сборка пакета креативов Avito Ads (4:5, 4:3, 1:1) для объявления
 * «Дом 98 м² на участке 6 сот.» (проект Липовая-85, Тверь, 6 км до центра, iid=8466572874).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const OUT = process.env.OUT || '/home/agywork/projects/karkas_comfort/docs/avito/kreativy/dom-98-lipovaya';
const RAW = process.env.RAW || '/home/agywork/.gemini/antigravity/brain/3c7367c4-8f28-4e9d-be73-90ce364f079a/scratch/dom-98-raw';
const FONT = process.env.FONT || '/home/agywork/projects/karkas_comfort/tools/fonts-src/Onest.ttf';

fs.mkdirSync(OUT, { recursive: true });

const toDataUri = (fp, mime) => `data:${mime};base64,${fs.readFileSync(fp).toString('base64')}`;
const p1 = toDataUri(`${RAW}/photo-1.webp`, 'image/webp');
const p2 = toDataUri(`${RAW}/photo-2.webp`, 'image/webp');
const p3 = toDataUri(`${RAW}/photo-3.webp`, 'image/webp');
const fontB64 = fs.readFileSync(FONT).toString('base64');

const SIZES = [
  { key: '4x5', w: 900, h: 1125 },
  { key: '4x3', w: 1080, h: 810 },
  { key: '1x1', w: 944, h: 944 },
];

const CARDS = [
  {
    id: '01-fasad-clean',
    img: p2,
    clean: true,
    crop: {
      '4x5': 'object-position: 62% 50%; transform: scale(1.04); transform-origin: 60% 35%;',
      '4x3': 'object-position: 60% 34%; transform: scale(1.20); transform-origin: 55% 30%;',
      '1x1': 'object-position: 62% 38%; transform: scale(1.16); transform-origin: 56% 32%;',
    },
    filter: 'brightness(1.07) contrast(1.06) saturate(1.08)',
  },
  {
    id: '02-kuhnya-clean',
    img: p1,
    clean: true,
    crop: {
      '4x5': 'object-position: 36% 35%; transform: scale(1.18); transform-origin: 32% 30%;',
      '4x3': 'object-position: 42% 35%; transform: scale(1.18); transform-origin: 38% 28%;',
      '1x1': 'object-position: 38% 35%; transform: scale(1.18); transform-origin: 34% 28%;',
    },
    filter: 'brightness(1.10) contrast(1.05) saturate(1.06)',
  },
  {
    id: '03-fasad-98m2-ipoteka',
    img: p2,
    clean: false,
    crop: {
      '4x5': 'object-position: 62% 46%; transform: scale(1.05); transform-origin: 60% 32%;',
      '4x3': 'object-position: 60% 28%; transform: scale(1.20); transform-origin: 55% 26%;',
      '1x1': 'object-position: 62% 34%; transform: scale(1.16); transform-origin: 56% 28%;',
    },
    filter: 'brightness(1.07) contrast(1.06) saturate(1.08)',
    badge: 'ТВЕРЬ · 6 КМ ДО ЦЕНТРА',
    headline: '98 м² · 6 сот. ИЖС',
    sub: '4 комнаты · Семейная ипотека · Эскроу',
  },
  {
    id: '04-rakurs-otdelka',
    img: p3,
    clean: false,
    crop: {
      '4x5': 'object-position: 34% 24%; transform: scale(1.24); transform-origin: 32% 18%;',
      '4x3': 'object-position: 34% 30%; transform: scale(1.24); transform-origin: 30% 26%;',
      '1x1': 'object-position: 34% 26%; transform: scale(1.24); transform-origin: 30% 22%;',
    },
    filter: 'brightness(1.07) contrast(1.06) saturate(1.06)',
    badge: 'ГОТОВЫЙ ДОМ · ЛИПОВАЯ-85',
    headline: 'С ремонтом и тёплыми полами',
    sub: 'Все коммуникации заведены · 2 санузла',
  },
];

function buildHtml(card, sz) {
  const isTall = sz.key === '4x5';
  const pad = isTall ? 40 : 34;
  const hSize = card.headline && card.headline.length > 22 ? (isTall ? 46 : 42) : (isTall ? 56 : 50);
  const subSize = isTall ? 23 : 21;
  const badgeSize = isTall ? 16 : 15;

  const overlay = card.clean
    ? ''
    : `
    <div class="scrim"></div>
    <div class="text-box" style="padding: 0 ${pad}px ${pad}px ${pad}px;">
      <div class="badge" style="font-size:${badgeSize}px;"><span class="dim"></span>${card.badge}</div>
      <div class="hl" style="font-size:${hSize}px;">${card.headline}</div>
      <div class="sub" style="font-size:${subSize}px;">${card.sub}</div>
    </div>
  `;

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  @font-face {
    font-family: "Onest";
    src: url("data:font/ttf;base64,${fontB64}") format("truetype");
    font-weight: 100 900;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${sz.w}px; height: ${sz.h}px; overflow: hidden; background: #14171A; font-family: "Onest", sans-serif; }
  .wrap { position: relative; width: ${sz.w}px; height: ${sz.h}px; overflow: hidden; }
  img.bg {
    width: 100%; height: 100%; object-fit: cover; display: block;
    filter: ${card.filter};
    ${card.crop[sz.key]}
  }
  .scrim {
    position: absolute; left: 0; right: 0; bottom: 0; height: 38%;
    background: linear-gradient(to top, rgba(16, 20, 22, 0.88) 0%, rgba(16, 20, 22, 0.54) 56%, rgba(16, 20, 22, 0) 100%);
  }
  .text-box {
    position: absolute; left: 0; right: 0; bottom: 0;
    display: flex; flex-direction: column; gap: 7px;
  }
  .badge {
    display: inline-flex; align-items: center; gap: 10px;
    color: #E3A94B; font-weight: 700; letter-spacing: 0.08em;
    text-shadow: 0 2px 8px rgba(0,0,0,0.5);
  }
  .dim {
    display: inline-block; width: 22px; height: 2px; background: #E3A94B; position: relative;
  }
  .dim::before, .dim::after {
    content: ""; position: absolute; top: -3px; width: 2px; height: 8px; background: #E3A94B;
  }
  .dim::before { left: 0; }
  .dim::after { right: 0; }
  .hl {
    color: #FFFFFF; font-weight: 800; line-height: 1.06;
    letter-spacing: -0.02em;
    text-shadow: 0 3px 14px rgba(0,0,0,0.45);
  }
  .sub {
    color: #E6ECE8; font-weight: 500; line-height: 1.25;
    text-shadow: 0 2px 8px rgba(0,0,0,0.45);
  }
</style></head>
<body>
  <div class="wrap">
    <img class="bg" src="${card.img}" />
    ${overlay}
  </div>
</body></html>`;
}

const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await b.newPage();
for (const card of CARDS) {
  for (const sz of SIZES) {
    await page.setViewportSize({ width: sz.w, height: sz.h });
    await page.setContent(buildHtml(card, sz), { waitUntil: 'load' });
    const outPath = path.join(OUT, `${card.id}-${sz.key}.jpg`);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 92 });
    const kb = Math.round(fs.statSync(outPath).size / 1024);
    console.log(`${card.id}-${sz.key}.jpg -> ${sz.w}x${sz.h} (${kb} KB)`);
  }
}
await b.close();
