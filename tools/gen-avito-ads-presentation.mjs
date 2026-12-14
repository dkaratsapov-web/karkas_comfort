#!/usr/bin/env node
/**
 * Генератор PDF-презентации (16:9, 10 слайдов)
 * «Стратегия продвижения Каркас Комфорт в Avito Ads (Авито Реклама)»
 * Дизайн-система: «Чертёж» (бумага, графит, хвойный, золото размерных линий, шрифт Onest).
 *
 * Запуск:
 *   NODE_PATH=/home/agywork/.local/share/node-pdf/node_modules node tools/gen-avito-ads-presentation.mjs
 * Выход:
 *   docs/avito/avito-ads-strategy-karkas-2026-12.pdf
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PDFDocument = require('pdfkit');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PDF = path.join(ROOT, 'docs', 'avito', 'avito-ads-strategy-karkas-2026-12.pdf');
const FONT_ONEST = path.join(ROOT, 'tools', 'fonts-src', 'Onest.ttf');
const PHOTOS_DIR = path.join(ROOT, 'assets', 'img', 'photos');

const C = {
  brand: '#1E4A35',
  brandDeep: '#143525',
  brandTint: '#E6EEE8',
  gold: '#C8871F',
  goldDeep: '#9C6510',
  goldTint: '#FBF4E6',
  dark: '#14171A',
  darkCard: '#1C2126',
  darkLine: '#2B323A',
  ink: '#161A18',
  ink2: '#3B423D',
  muted: '#646C65',
  line: '#CFD5CD',
  lineSoft: '#E2E6E0',
  surface: '#F6F7F4',
  white: '#FFFFFF',
  danger: '#A62B2B',
  dangerTint: '#FBECEC',
  blue: '#26547C',
  blueTint: '#EAF1F8',
};

// Widescreen 16:9 presentation slide (960 x 540 pt)
const W = 960;
const H = 540;
const ML = 44;
const MR = 44;
const CW = W - ML - MR; // 872
const TOTAL_SLIDES = 10;

const doc = new PDFDocument({
  size: [W, H],
  margins: { top: 0, bottom: 0, left: 0, right: 0 },
  bufferPages: true,
  info: {
    Title: 'Каркас Комфорт — Стратегия продвижения в Avito Ads (Авито Реклама)',
    Author: 'Каркас Комфорт · Маркетинговая стратегия',
    Subject: 'Перформанс-стратегия Avito Ads, сегменты, аудитории, креативы и медиаплан',
  },
});

fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true });
const outStream = fs.createWriteStream(OUT_PDF);
doc.pipe(outStream);

doc.registerFont('Regular', FONT_ONEST, 'Regular');
doc.registerFont('Medium', FONT_ONEST, 'Medium');
doc.registerFont('SemiBold', FONT_ONEST, 'SemiBold');
doc.registerFont('Bold', FONT_ONEST, 'Bold');

let slideNum = 0;

function drawGridBg(dark = false) {
  doc.rect(0, 0, W, H).fill(dark ? C.dark : C.surface);
  doc.save().lineWidth(0.35).strokeColor(dark ? '#20262C' : '#EAECE8');
  for (let x = 44; x < W; x += 44) {
    doc.moveTo(x, 0).lineTo(x, H).stroke();
  }
  for (let y = 44; y < H; y += 44) {
    doc.moveTo(0, y).lineTo(W, y).stroke();
  }
  doc.restore();
}

function drawDimensionTag(x, y, text, dark = false) {
  const len = 24;
  doc.save().lineWidth(1.1).strokeColor(C.gold);
  doc.moveTo(x, y + 5).lineTo(x + len, y + 5).stroke();
  doc.moveTo(x, y + 2).lineTo(x, y + 8).stroke();
  doc.moveTo(x + len, y + 2).lineTo(x + len, y + 8).stroke();
  doc.restore();
  doc
    .font('SemiBold')
    .fontSize(8.5)
    .fillColor(dark ? C.gold : C.brand)
    .text(text.toUpperCase(), x + len + 8, y, { characterSpacing: 0.7, lineBreak: false });
}

function drawFooter(num, dark = false) {
  const fy = H - 28;
  doc.save().lineWidth(0.6).strokeColor(dark ? C.darkLine : C.line);
  doc.moveTo(ML, fy - 7).lineTo(W - MR, fy - 7).stroke();
  doc.restore();

  doc
    .font('Medium')
    .fontSize(7.8)
    .fillColor(dark ? '#8B949E' : C.muted)
    .text('КАРКАС КОМФОРТ  ·  каркаскомфорт.рф  ·  СТРАТЕГИЯ AVITO ADS (2026–2027)', ML, fy, {
      lineBreak: false,
    });

  const label = `${String(num).padStart(2, '0')} / ${String(TOTAL_SLIDES).padStart(2, '0')}`;
  doc
    .font('Bold')
    .fontSize(8.2)
    .fillColor(dark ? C.gold : C.brand)
    .text(label, W - MR - 60, fy, { width: 60, align: 'right', lineBreak: false });
}

function newSlide({ tag, title, subtitle, dark = false }) {
  slideNum += 1;
  if (slideNum > 1) doc.addPage({ size: [W, H], margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  drawGridBg(dark);

  if (!dark && tag) {
    drawDimensionTag(ML, 24, tag, false);
    doc
      .font('Bold')
      .fontSize(21)
      .fillColor(C.ink)
      .text(title, ML, 40, { width: CW, lineBreak: false });
    if (subtitle) {
      doc
        .font('Regular')
        .fontSize(10.2)
        .fillColor(C.muted)
        .text(subtitle, ML, 67, { width: CW, lineBreak: false });
    }
    doc.save().lineWidth(0.7).strokeColor(C.line);
    doc.moveTo(ML, 87).lineTo(W - MR, 87).stroke();
    doc.restore();
  }
  drawFooter(slideNum, dark);
}

function drawCard(x, y, w, h, opts = {}) {
  const {
    fill = C.white,
    stroke = C.line,
    radius = 6,
    accentTop = null,
    accentLeft = null,
    lineWidth = 0.75,
  } = opts;
  doc.save();
  doc.roundedRect(x, y, w, h, radius).fill(fill);
  if (stroke) {
    doc.lineWidth(lineWidth).strokeColor(stroke).roundedRect(x, y, w, h, radius).stroke();
  }
  if (accentTop) {
    doc.rect(x + 1, y, w - 2, 3.5).fill(accentTop);
  }
  if (accentLeft) {
    doc.rect(x, y + 1, 4, h - 2).fill(accentLeft);
  }
  doc.restore();
}

function drawBadge(x, y, text, bg = C.brandTint, fg = C.brand) {
  doc.font('SemiBold').fontSize(7.8);
  const tw = doc.widthOfString(text);
  const pw = tw + 14;
  doc.save();
  doc.roundedRect(x, y, pw, 16, 3).fill(bg);
  doc.fillColor(fg).text(text, x + 7, y + 3.2, { lineBreak: false });
  doc.restore();
  return pw;
}

function drawBulletList(x, y, w, items, opts = {}) {
  const {
    fontSize = 9.3,
    color = C.ink2,
    dotColor = C.gold,
    gap = 6,
    lineGap = 1.6,
  } = opts;
  let cy = y;
  for (const item of items) {
    doc.save().circle(x + 3.5, cy + fontSize * 0.55, 2.2).fill(dotColor).restore();
    if (typeof item === 'string') {
      doc.font('Regular').fontSize(fontSize).fillColor(color);
      doc.text(item, x + 12, cy, { width: w - 12, lineGap });
      cy = doc.y + gap;
    } else {
      doc.font('SemiBold').fontSize(fontSize).fillColor(C.ink);
      doc.text(item.lead + ' ', x + 12, cy, { width: w - 12, continued: true, lineGap });
      doc.font('Regular').fillColor(color).text(item.text, { width: w - 12, lineGap });
      cy = doc.y + gap;
    }
  }
  return cy;
}

function drawClippedImage(imgPath, x, y, w, h, radius = 6) {
  if (!fs.existsSync(imgPath)) return;
  doc.save();
  doc.roundedRect(x, y, w, h, radius).clip();
  doc.image(imgPath, x, y, { cover: [w, h], align: 'center', valign: 'center' });
  doc.restore();
}

// ============================================================================
// SLIDE 1 — COVER
// ============================================================================
newSlide({ dark: true });

// Left column content
drawDimensionTag(ML, 48, 'СТРАТЕГИЯ ПРОДВИЖЕНИЯ  ·  ДЕКАБРЬ 2026', true);

doc
  .font('Bold')
  .fontSize(34)
  .fillColor(C.white)
  .text('Avito Ads', ML, 82, { lineBreak: false });

doc
  .font('Bold')
  .fontSize(26)
  .fillColor(C.gold)
  .text('для «Каркас Комфорт»', ML, 123, { lineBreak: false });

doc
  .font('Regular')
  .fontSize(12)
  .fillColor('#C5CDD5')
  .text(
    'Перформанс-система привлечения заявок на каркасные дома ПМЖ под ключ в Твери, Тверской и Московской областях через рекламный кабинет Авито Реклама (ads.avito.ru).',
    ML,
    170,
    { width: 470, lineGap: 3.5 }
  );

// Real house photo card on right
const heroImg = path.join(PHOTOS_DIR, 'hero-house-800.jpg');
drawCard(548, 44, 368, 310, { fill: C.darkCard, stroke: '#343D46', radius: 8 });
drawClippedImage(heroImg, 558, 54, 348, 232, 6);
doc
  .font('SemiBold')
  .fontSize(9.5)
  .fillColor(C.white)
  .text('каркаскомфорт.рф  ·  Реальные дома ПМЖ под ключ', 562, 298, { lineBreak: false });
doc
  .font('Regular')
  .fontSize(8.5)
  .fillColor('#9AA5B1')
  .text('8 проектов в каталоге · 11 построенных объектов · 8 гео-страниц /geo/*', 562, 315, {
    lineBreak: false,
  });

// Key offer badges left middle
drawCard(ML, 260, 470, 94, { fill: C.darkCard, stroke: '#2F3842', accentLeft: C.gold, radius: 6 });
doc
  .font('SemiBold')
  .fontSize(10.2)
  .fillColor(C.gold)
  .text('ГЛАВНАЯ ЦЕЛЬ СТРАТЕГИИ', ML + 18, 274, { lineBreak: false });
doc
  .font('Regular')
  .fontSize(10)
  .fillColor('#DCE2E8')
  .text(
    'Получать квалифицированные заявки на капитальные дома ПМЖ (чек 3,84–12,1\u00A0млн\u00A0₽), отсекая нецелевой эконом-спрос за счёт First-Party Data Авито, смежного перехвата владельцев участков и точечных гео-страниц.',
    ML + 18,
    294,
    { width: 438, lineGap: 2.5 }
  );

// Bottom 4 KPI cards
const coverKpis = [
  { val: '3,84–12,1 млн ₽', lbl: 'Реальный чек каталога\n56–152 м² (8 проектов)' },
  { val: '60–90 тыс. ₽', lbl: 'Тестовый бюджет на 30 дней\n(без НДС, 4 слоя кампаний)' },
  { val: '8 городов /geo/*', lbl: 'Конаково, Клин, Дмитров,\nСолнечногорск, Дубна и др.' },
  { val: 'ID 5460529', lbl: 'Avito Pixel уже на сайте\n+ доработка 5 JS-событий' },
];
const kpiW = (CW - 36) / 4;
coverKpis.forEach((k, i) => {
  const kx = ML + i * (kpiW + 12);
  drawCard(kx, 384, kpiW, 102, { fill: C.darkCard, stroke: '#2F3842', accentTop: i === 3 ? C.gold : C.brand, radius: 6 });
  doc
    .font('Bold')
    .fontSize(17)
    .fillColor(i === 3 ? C.gold : C.white)
    .text(k.val, kx + 14, 404, { width: kpiW - 28, lineBreak: false });
  doc
    .font('Regular')
    .fontSize(8.8)
    .fillColor('#9AA5B1')
    .text(k.lbl, kx + 14, 434, { width: kpiW - 28, lineGap: 2.5 });
});

// ============================================================================
// SLIDE 2 — AVITO ADS VS AVITO PRO & WHY IT WORKS FOR IZHS
// ============================================================================
newSlide({
  tag: '02 · ПОЗИЦИОНИРОВАНИЕ КАНАЛА',
  title: 'Почему Avito Ads — отдельный канал роста, а не Avito Pro',
  subtitle: 'Разводим классифайд-полку и аукционный перформанс-кабинет на First-Party Data (70+ млн MAU)',
});

// Left: Comparison table card
drawCard(ML, 104, 534, 316, { accentTop: C.brand });
doc.font('Bold').fontSize(12).fillColor(C.ink).text('Ключевые отличия двух инструментов Авито', ML + 18, 120);

const cmpRows = [
  ['Параметр', 'Avito Pro (классифайд)', 'Avito Ads (Авито Реклама)'],
  ['Механика', 'Поднятие объявлений в поиске', 'Аукцион CPC / CPM по аудиториям'],
  ['Куда трафик', 'Только карточка / чат Авито', 'Click-out на каркаскомфорт.рф и квиз'],
  ['С чем работает', 'Только прямой поиск полки', 'Ключи + смежные + Life Stages + доход + CRM'],
  ['Фильтр чека', 'Слабый — много «бытовок»', 'Уровень дохода + якорь цены в нативке'],
  ['Ретаргетинг', 'Ограничен внутри Авито', 'По Счётчику _apxl, сайту, CRM и «Избранному»'],
  ['Маркировка ОРД', 'Внутри классифайда', 'Автомаркировка erid внутри кабинета'],
];

const colX = [ML + 18, ML + 126, ML + 314];
const colW = [102, 180, 204];
let ry = 148;
cmpRows.forEach((row, idx) => {
  const isHdr = idx === 0;
  const rowH = isHdr ? 26 : 36;
  doc.save();
  if (isHdr) {
    doc.rect(ML + 12, ry, 510, rowH).fill(C.brand);
  } else if (idx % 2 === 0) {
    doc.rect(ML + 12, ry, 510, rowH).fill('#F2F5F2');
  }
  doc.restore();

  row.forEach((cell, ci) => {
    doc
      .font(isHdr ? 'Bold' : ci === 0 ? 'SemiBold' : ci === 2 ? 'Medium' : 'Regular')
      .fontSize(isHdr ? 8.8 : 8.6)
      .fillColor(isHdr ? C.white : ci === 2 ? C.brandDeep : C.ink2)
      .text(cell, colX[ci], ry + (isHdr ? 7 : 8), { width: colW[ci], lineGap: 1.5 });
  });
  ry += rowH;
});

// Right: Why IZHS wins
drawCard(ML + 550, 104, 322, 316, { accentTop: C.gold });
doc.font('Bold').fontSize(12).fillColor(C.ink).text('4 причины, почему ИЖС заходит в Ads', ML + 568, 120);

drawBulletList(
  ML + 568,
  148,
  286,
  [
    {
      lead: 'Реальный коммерческий интент.',
      text: 'Люди на Авито уже выбирают землю, дома, септики и бригады — это не развлекательная лента соцсетей.',
    },
    {
      lead: 'Неперегретый аукцион.',
      text: 'В Твери и севере МО конкуренция в Avito Ads заметно ниже Яндекс.Директа — дешевле клик и лид.',
    },
    {
      lead: 'Перехват владельцев участков.',
      text: 'Ключи 2026 года позволяют ловить тех, кто ищет участок ИЖС, забор или скважину — за 2–8 недель до стройки.',
    },
    {
      lead: 'Готовая база на сайте.',
      text: 'У нас уже есть квиз, калькулятор цены/м², 11 объектов и 8 региональных /geo/* страниц под Тверь и МО.',
    },
  ],
  { fontSize: 9.2, gap: 11 }
);

// Bottom alert strip
drawCard(ML, 434, CW, 56, { fill: C.goldTint, stroke: C.gold, accentLeft: C.gold });
doc
  .font('Bold')
  .fontSize(10)
  .fillColor(C.goldDeep)
  .text('ЖЕЛЕЗНОЕ ПРАВИЛО АНАЛИТИКИ', ML + 18, 444, { lineBreak: false });
doc
  .font('Regular')
  .fontSize(9.4)
  .fillColor(C.ink)
  .text(
    'Никогда не смешиваем бюджеты, лиды и CPL из Avito Pro и Avito Ads в одном отчёте. В CRM и Метрике весь трафик рекламного кабинета идёт строго с меткой utm_source=avito_ads.',
    ML + 18,
    460,
    { width: CW - 36 }
  );

// ============================================================================
// SLIDE 3 — TECHNICAL READINESS & PIXEL P0
// ============================================================================
newSlide({
  tag: '03 · ТЕХНИЧЕСКАЯ ГОТОВНОСТЬ И P0-БЛОКЕР',
  title: 'Аудит сайта перед запуском: 1 критическая доработка за 15 минут',
  subtitle: 'Счётчик Авито ID 5460529 уже стоит в <head>, но события конверсий для обучения ML ещё не передаются',
});

// Left: Already ready (green)
drawCard(ML, 104, 424, 240, { accentTop: C.brand });
drawBadge(ML + 18, 118, 'УЖЕ ГОТОВО НА КАРКАСКОМФОРТ.РФ', C.brandTint, C.brand);
drawBulletList(
  ML + 18,
  146,
  388,
  [
    { lead: 'Счётчик Авито (ID 5460529):', text: 'подключён через ac.avito.ru/tag.js в <head> всех 78 страниц и стартует с 1-го визита (не ждёт клика по cookie).' },
    { lead: 'Яндекс.Метрика (113852042):', text: 'работает параллельно + в админке есть экспорт офлайн-конверсий CSV и сохранение UTM / yclid / ym_uid.' },
    { lead: 'Конверсионная посадочная:', text: 'быстрая статика (LCP < 2 с), квиз на 5 шагов, фильтры проектов, 11 построенных объектов и 8 страниц /geo/*.' },
    { lead: 'Приём заявок без потерь:', text: 'заявки с UTM сразу уходят в CRM server/admin/, Telegram, MAX-бот и на почту.' },
  ],
  { fontSize: 9.1, gap: 9, dotColor: C.brand }
);

// Right: P0 Blocker (red)
drawCard(ML + 448, 104, 424, 240, { fill: C.white, stroke: C.danger, accentTop: C.danger });
drawBadge(ML + 466, 118, 'P0 · ОБЯЗАТЕЛЬНО ДО ЗАПУСКА (15 МИН)', C.dangerTint, C.danger);
doc
  .font('Regular')
  .fontSize(9.2)
  .fillColor(C.ink2)
  .text(
    'Сейчас assets/js/main.js шлёт цели только в Метрику (reachGoal), но не вызывает window._apxl.sendEvent(...). Без событий стратегия «Максимум конверсий» в Avito Ads не обучится.',
    ML + 466,
    144,
    { width: 388, lineGap: 2 }
  );

// 5 events table inside right card
const events = [
  ['lead', 'Макроцель', 'Отправка любой формы или квиза'],
  ['quiz_start', 'Микроцель ML', 'Старт / шаг 2 квиза (главное топливо на старте!)'],
  ['phone_click', 'Микроцель', 'Клик по номеру телефона tel:'],
  ['max_click', 'Микроцель', 'Переход в мессенджер MAX'],
  ['project_view', 'Ретаргетинг', 'Просмотр /proekty/* или /obekty/*'],
];
let ey = 196;
events.forEach((ev, i) => {
  doc.save();
  if (i % 2 === 0) doc.rect(ML + 462, ey, 396, 24).fill('#FAF6F6');
  doc.restore();
  doc.font('Bold').fontSize(8.6).fillColor(i === 0 ? C.danger : C.brand).text(ev[0], ML + 468, ey + 6, { width: 82 });
  doc.font('SemiBold').fontSize(8.2).fillColor(C.goldDeep).text(ev[1], ML + 552, ey + 6, { width: 82 });
  doc.font('Regular').fontSize(8.3).fillColor(C.ink2).text(ev[2], ML + 636, ey + 6, { width: 218 });
  ey += 26;
});

// Bottom Flow Diagram: Attribution Pipeline
drawCard(ML, 360, CW, 130, { fill: C.white, stroke: C.line, accentLeft: C.brand });
doc.font('Bold').fontSize(10.5).fillColor(C.ink).text('Сквозная связка данных: от клика на Авито до договора в CRM', ML + 18, 372);

const stepsFlow = [
  { t: '1. Клик в Avito Ads', d: 'Автоподстановка\n{campaign_id}\n{adgroup_id} {ad_id}', bg: C.brandTint, fg: C.brand },
  { t: '2. Визит на сайт', d: 'Сразу грузится\nПиксель 5460529\n+ UTM в storage', bg: C.blueTint, fg: C.blue },
  { t: '3. Микро-/Макроцель', d: '_apxl.sendEvent\nquiz_start / lead\n→ обучение ML', bg: C.goldTint, fg: C.goldDeep },
  { t: '4. Заявка в CRM', d: 'server/admin/\nвидит источник,\nгруппу и креатив', bg: C.brandTint, fg: C.brand },
  { t: '5. Квалификация', d: 'Отдел продаж:\nучасток + чек\n→ реальный CPL', bg: '#EAECEE', fg: C.ink },
];
const stW = 152;
const stGap = 19;
stepsFlow.forEach((s, i) => {
  const sx = ML + 18 + i * (stW + stGap);
  drawCard(sx, 396, stW, 78, { fill: s.bg, stroke: C.lineSoft, radius: 5 });
  doc.font('Bold').fontSize(8.7).fillColor(s.fg).text(s.t, sx + 10, 405, { width: stW - 20 });
  doc.font('Regular').fontSize(8).fillColor(C.ink2).text(s.d, sx + 10, 424, { width: stW - 20, lineGap: 1.6 });
  if (i < stepsFlow.length - 1) {
    const ax = sx + stW + 3;
    const ay = 435;
    doc.save().lineWidth(1.4).strokeColor(C.gold);
    doc.moveTo(ax, ay).lineTo(ax + 12, ay).stroke();
    doc.moveTo(ax + 8, ay - 3.5).lineTo(ax + 12, ay).lineTo(ax + 8, ay + 3.5).stroke();
    doc.restore();
  }
});

// ============================================================================
// SLIDE 4 — 4-LAYER CAMPAIGN ARCHITECTURE & BUDGET SPLIT
// ============================================================================
newSlide({
  tag: '04 · АРХИТЕКТУРА КАБИНЕТА И БЮДЖЕТ',
  title: '4 слоя рекламных кампаний и распределение тестового бюджета',
  subtitle: 'Чёткое разделение по модели оплаты (CPC и CPM не смешиваем) и уровню готовности клиента к стройке',
});

// Stacked budget bar
doc.font('SemiBold').fontSize(9.5).fillColor(C.ink).text('Распределение тестового бюджета 60 000 – 90 000 ₽ / мес (без НДС)', ML, 100);
const barY = 118;
const barH = 34;
const segs = [
  { pct: 0.35, lbl: 'К1 · Горячий спрос  35%', sub: '21–31,5 тыс. ₽', col: C.brand },
  { pct: 0.25, lbl: 'К2 · Участки  25%', sub: '15–22,5 тыс. ₽', col: C.gold },
  { pct: 0.20, lbl: 'К3 · Гео /geo/*  20%', sub: '12–18 тыс. ₽', col: C.blue },
  { pct: 0.20, lbl: 'К4 · Ретаргет  20%', sub: '12–18 тыс. ₽', col: '#3A434C' },
];
let bx = ML;
segs.forEach((s) => {
  const sw = CW * s.pct;
  doc.rect(bx, barY, sw - 2, barH).fill(s.col);
  doc.font('Bold').fontSize(8.8).fillColor(C.white).text(s.lbl, bx + 8, barY + 5, { width: sw - 16, lineBreak: false });
  doc.font('Regular').fontSize(7.8).fillColor('#E8ECEA').text(s.sub, bx + 8, barY + 19, { width: sw - 16, lineBreak: false });
  bx += sw;
});

// 4 Layer Cards (2x2 grid)
const layers = [
  {
    code: 'К1 · 35% БЮДЖЕТА',
    name: 'KK_CPC_Hot_KW_Tver_MO',
    badge: 'CPC · Нативный баннер',
    accent: C.brand,
    points: [
      { lead: 'Кого ловим:', text: 'Прямые поисковые запросы строительства каркасных домов ПМЖ в Твери и севере МО.' },
      { lead: 'Стратегия:', text: '«Максимум конверсий» на quiz_start → после 15+ лидов/нед перевод на lead.' },
      { lead: 'Посадочная:', text: 'Каталог /proekty/ и квиз расчёта стоимости на главной.' },
    ],
  },
  {
    code: 'К2 · 25% БЮДЖЕТА',
    name: 'KK_CPC_Adjacent_Uchastki',
    badge: 'CPC · Нативный баннер · ФИШКА ТОПОВ',
    accent: C.gold,
    points: [
      { lead: 'Кого ловим:', text: 'Смежный перехват: ищут участок ИЖС, септик, скважину, забор, геологию, сваи.' },
      { lead: 'Почему выгодно:', text: 'Конкуренция в аукционе в 2–3× ниже, клиент за 2–8 недель до выбора подрядчика.' },
      { lead: 'Посадочная:', text: 'Квиз расчёта сметы + проекты с ценой за м².' },
    ],
  },
  {
    code: 'К3 · 20% БЮДЖЕТА',
    name: 'KK_CPC_Geo_Clusters',
    badge: 'CPC · Нативный баннер · 8 ГОРОДОВ',
    accent: C.blue,
    points: [
      { lead: 'Кого ловим:', text: '2 подгруппы (Север МО и Тверская обл.) по Life Stages + загородная недвижимость.' },
      { lead: 'Персонализация:', text: 'Заголовок с городом клиента → переход строго на его страницу /geo/<город>/.' },
      { lead: 'Стратегия:', text: 'Старт «Максимум кликов» (100–150 кликов) → отсев слабых городов → контроль CPC.' },
    ],
  },
  {
    code: 'К4 · 20% БЮДЖЕТА',
    name: 'KK_Retarget_Site_CRM_Fav',
    badge: 'CPC (Нативка) + CPM («Избранное»)',
    accent: '#3A434C',
    points: [
      { lead: 'Контур 1 (CPC):', text: 'Были на каркаскомфорт.рф (/proekty/*, /obekty/*), не оставили lead (1–30 дней).' },
      { lead: 'Контур 2 (CPM):', text: 'Баннер в разделе «Избранное» (без конкурентов в блоке, лимит 4 показа/нед).' },
      { lead: 'Контур 3 (LAL):', text: 'Look-alike по CRM-базе подписавших договор и целевых сметчиков.' },
    ],
  },
];

const cW = (CW - 16) / 2;
const cH = 152;
layers.forEach((l, i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const cx = ML + col * (cW + 16);
  const cy = 168 + row * (cH + 14);
  drawCard(cx, cy, cW, cH, { accentLeft: l.accent });
  doc.font('Bold').fontSize(8.2).fillColor(l.accent).text(l.code, cx + 16, cy + 12, { lineBreak: false });
  doc.font('Bold').fontSize(12).fillColor(C.ink).text(l.name, cx + 16, cy + 25, { lineBreak: false });
  drawBadge(cx + 16, cy + 44, l.badge, '#F0F3F0', C.ink2);
  drawBulletList(cx + 16, cy + 68, cW - 30, l.points, { fontSize: 8.6, gap: 4.5, dotColor: l.accent });
});

// ============================================================================
// SLIDE 5 — AUDIENCE CONSTRUCTOR MATRIX
// ============================================================================
newSlide({
  tag: '05 · КОНСТРУКТОР АУДИТОРИЙ И СЕГМЕНТЫ',
  title: 'Точные настройки аудиторий в Конструкторе (логика И / ИЛИ / НЕ)',
  subtitle: 'Комбинируем First-Party Data Авито, ключевые слова, 11 жизненных сценариев и фильтр платёжеспособности',
});

const audRows = [
  {
    g: 'Г1 · Прямой\nгорячий спрос',
    inc: 'Ключи: каркасный дом, дом под ключ, построить дом, каркасник ПМЖ, проект дома, ипотека ИЖС',
    geo: 'Тверь, Тверская обл., Север и СЗ МО (Клин, Дмитров, Солнечногорск, Дубна, Истра, Химки, Зеленоград)',
    filt: 'Доход: Средний+ / Высокий / Премиум\nВозраст: 27–60 лет',
    exc: 'НЕ: событие lead (30 дн.)\nНЕ: CRM-клиенты\nОтсечка «бытовок» текстом',
    col: C.brand,
  },
  {
    g: 'Г2 · Перехват\n«Участки»',
    inc: 'Ключи: купить участок ИЖС, участок СНТ, участок у воды, септик, скважина, забор под ключ, сваи, геология',
    geo: 'Тверь, Тверская обл., Север и СЗ МО (+ радиус 30 км вокруг ключевых городов)',
    filt: 'Доход: Средний+ / Высокий / Премиум\nОкно поиска: 7–30 дней',
    exc: 'НЕ: событие lead (30 дн.)\nНЕ: CRM-клиенты\nРазведён с Г1 по офферу',
    col: C.gold,
  },
  {
    g: 'Г3 · Гео-кластеры\n+ Life Stages',
    inc: 'Life Stage: Покупка недвижимости / Переезд / Ремонт И Интерес: Загородная недвижимость',
    geo: '2 группы: Север МО (4 города) и Тверская обл. (4 города) → трафик на /geo/<город>/',
    filt: 'Доход: Выше среднего / Премиум\nШирокий охват без пережатия',
    exc: 'НЕ: событие lead (30 дн.)\nНЕ: пересечение с Г1/Г2\n(по приоритету ставок)',
    col: C.blue,
  },
  {
    g: 'Г4 · Ретаргетинг\n«Избранное» + LAL',
    inc: '1) Визиты сайта _apxl (1–30 дн.)\n2) Баннер в «Избранном» (загородка)\n3) Look-alike по базе договоров CRM',
    geo: 'Весь целевой регион (Тверь + МО), для сайта — без жёсткого гео-ограничения',
    filt: 'Частота (CPM): 3–4 показа / нед\nОкно возврата: 1–30 дней',
    exc: 'НЕ: событие lead (30 дн.)\nНЕ: уже купившие (CRM)\nНЕ: нецелевой мусор CRM',
    col: '#3A434C',
  },
];

// Header row
const aCols = [
  { x: ML, w: 122, t: 'ГРУППА' },
  { x: ML + 124, w: 236, t: 'ВКЛЮЧАЕМ (И / ИЛИ)' },
  { x: ML + 362, w: 196, t: 'ГЕОГРАФИЯ' },
  { x: ML + 560, w: 158, t: 'ДОХОД И ПАРАМЕТРЫ' },
  { x: ML + 720, w: 152, t: 'ИСКЛЮЧЕНИЯ (НЕ)' },
];

doc.rect(ML, 102, CW, 26).fill(C.brand);
aCols.forEach((c) => {
  doc.font('Bold').fontSize(8.2).fillColor(C.white).text(c.t, c.x + 8, 111, { width: c.w - 16, lineBreak: false });
});

let ay = 132;
audRows.forEach((r, idx) => {
  const rh = 78;
  drawCard(ML, ay, CW, rh, { fill: idx % 2 === 0 ? C.white : '#F9FAF8', stroke: C.line, radius: 4, accentLeft: r.col });
  doc.font('Bold').fontSize(9.2).fillColor(r.col).text(r.g, aCols[0].x + 12, ay + 14, { width: aCols[0].w - 16, lineGap: 2 });
  doc.font('Regular').fontSize(8.4).fillColor(C.ink).text(r.inc, aCols[1].x + 8, ay + 10, { width: aCols[1].w - 14, lineGap: 1.7 });
  doc.font('Regular').fontSize(8.3).fillColor(C.ink2).text(r.geo, aCols[2].x + 8, ay + 10, { width: aCols[2].w - 14, lineGap: 1.7 });
  doc.font('Medium').fontSize(8.3).fillColor(C.brandDeep).text(r.filt, aCols[3].x + 8, ay + 10, { width: aCols[3].w - 14, lineGap: 1.8 });
  doc.font('Regular').fontSize(8.2).fillColor(C.danger).text(r.exc, aCols[4].x + 8, ay + 10, { width: aCols[4].w - 14, lineGap: 1.8 });
  ay += rh + 8;
});

// Bottom tip
drawCard(ML, 474, CW, 24, { fill: C.brandTint, stroke: null, radius: 4 });
doc
  .font('SemiBold')
  .fontSize(8.6)
  .fillColor(C.brandDeep)
  .text(
    'Секрет масштаба: никогда не накладывайте 5 узких фильтров сразу — держите параллельно узкие ключи (Г1/Г2) и широкий доходный сегмент (Г3).',
    ML + 12,
    481,
    { width: CW - 24, lineBreak: false }
  );

// ============================================================================
// SLIDE 6 — NATIVE CREATIVES "ANTI-GLOSS" WITH REAL PHOTOS
// ============================================================================
newSlide({
  tag: '06 · КРЕАТИВЫ «АНТИ-ГЛЯНЕЦ» И МОДЕРАЦИЯ',
  title: 'Нативные объявления на реальных фото «Каркас Комфорт»',
  subtitle: 'Живые фото построенных домов мимикрируют под ленту Авито и дают CTR в 1,5–2,5× выше студийных баннеров',
});

const mockups = [
  {
    tag: 'К1 · ФИЛЬТР ЧЕКА ПМЖ',
    img: path.join(PHOTOS_DIR, 'proekt-1-foto-01-800.jpg'),
    title: 'Каркасные дома ПМЖ от 3,84 млн',
    tLen: '30/30 зн.',
    desc: 'Под ключ в Твери и МО. Фиксированная смета',
    dLen: '42/45 зн.',
    why: 'Якорь «от 3,84 млн» сразу отсекает бытовки и дачки за 500 тыс. ₽.',
  },
  {
    tag: 'К2 · ПЕРЕХВАТ «УЧАСТОК»',
    img: path.join(PHOTOS_DIR, 'proekt-2-foto-20-800.jpg'),
    title: 'Купили участок? Построим дом',
    tLen: '28/30 зн.',
    desc: 'Каркасные дома под ключ с договором и сметой',
    dLen: '44/45 зн.',
    why: 'Попадает точно в момент после покупки земли — до конкурентов.',
  },
  {
    tag: 'К4 · РЕТАРГЕТИНГ ОБЪЕКТЫ',
    img: path.join(PHOTOS_DIR, 'proekt-3-foto-03-800.jpg'),
    title: 'Посмотрите построенные дома',
    tLen: '27/30 зн.',
    desc: 'Реальные фото и видео строек в Твери и МО',
    dLen: '41/45 зн.',
    why: 'Возвращает сомневающихся через доказательство — 11 готовых домов.',
  },
];

const mW = (CW - 32) / 3;
mockups.forEach((m, i) => {
  const mx = ML + i * (mW + 16);
  drawCard(mx, 102, mW, 306, { fill: C.white, stroke: C.line, radius: 7 });
  drawBadge(mx + 12, 114, m.tag, i === 1 ? C.goldTint : C.brandTint, i === 1 ? C.goldDeep : C.brand);

  // Native ad phone-card preview
  drawClippedImage(m.img, mx + 12, 138, mW - 24, 144, 5);
  // Subtle "Реклама" pill mimic
  doc.save().roundedRect(mx + mW - 64, 145, 46, 14, 3).fillOpacity(0.75).fill(C.dark).restore();
  doc.font('Medium').fontSize(7).fillColor(C.white).text('Реклама', mx + mW - 58, 148, { lineBreak: false });

  doc.font('Bold').fontSize(10.6).fillColor(C.ink).text(m.title, mx + 12, 290, { width: mW - 24 });
  doc.font('Regular').fontSize(8.8).fillColor(C.ink2).text(m.desc, mx + 12, 307, { width: mW - 24 });

  // Char counter pills
  doc.font('SemiBold').fontSize(7.5).fillColor(C.brand).text(`Заголовок: ${m.tLen}   ·   Описание: ${m.dLen}`, mx + 12, 336);

  // Divider + rationale
  doc.save().lineWidth(0.5).strokeColor(C.lineSoft).moveTo(mx + 12, 353).lineTo(mx + mW - 12, 353).stroke().restore();
  doc.font('Regular').fontSize(8.2).fillColor(C.muted).text(m.why, mx + 12, 361, { width: mW - 24, lineGap: 1.6 });
});

// Bottom tech specs bar
drawCard(ML, 422, CW, 76, { fill: C.dark, stroke: null, radius: 6 });
doc.font('Bold').fontSize(9.4).fillColor(C.gold).text('ТЕХНИЧЕСКИЕ ТРЕБОВАНИЯ И МОДЕРАЦИЯ AVITO ADS (ФЗ-38 / ОРД)', ML + 18, 433);
const specs = [
  'Пропорции: 4:5 (600×750), 4:3 (720×540), 1:1 (472×472) · до 2 МБ',
  'Текст + лого на картинке ≤ 20% площади · лого 50×50 px',
  'ЗАПРЕЩЕНО на фото: телефоны, URL, QR-коды, фейковые кнопки',
  'Автомаркировка erid в кабинете · для ипотеки — дисклеймер ≤ 800 зн.',
];
specs.forEach((sp, i) => {
  const sx = ML + 18 + (i % 2) * 428;
  const sy = 452 + Math.floor(i / 2) * 18;
  doc.save().circle(sx + 3, sy + 5, 2).fill(C.gold).restore();
  doc.font('Regular').fontSize(8.5).fillColor('#DCE2E8').text(sp, sx + 11, sy, { width: 410, lineBreak: false });
});

// ============================================================================
// SLIDE 7 — FULL AD COPY MATRIX & 8 /GEO/* LANDINGS
// ============================================================================
newSlide({
  tag: '07 · БОЕВАЯ МАТРИЦА ОБЪЯВЛЕНИЙ И ГЕО-ПОСАДОЧНЫХ',
  title: '6 готовых связок «объявление → посадочная» + 8 страниц /geo/*',
  subtitle: 'Все тексты проверены по лимитам (≤30 / ≤45 зн.), без выдуманных акций и с динамическими UTM-макросами',
});

const ads = [
  ['К1 · Чек ПМЖ', 'Каркасные дома ПМЖ от 3,84 млн (30)', 'Под ключ в Твери и МО. Фиксированная смета (42)', '/proekty/'],
  ['К1 · Квиз', 'Смета каркасного дома за 1 мин (30)', '5 вопросов — цена в 3 комплектациях и сроки (43)', '/#quiz'],
  ['К2 · Участок', 'Купили участок? Построим дом (28)', 'Каркасные дома под ключ с договором и сметой (44)', '/proekty/'],
  ['К3 · Север МО', 'Строим дома в Клину и МО (24)', 'Каркасные дома ПМЖ под ключ. Реальные объекты (45)', '/geo/klin/'],
  ['К3 · Тверь обл.', 'Каркасные дома в Конаково (25)', 'Строим под ключ по договору. Фото готовых (41)', '/geo/konakovo/'],
  ['К4 · Дожим', 'Посмотрите построенные дома (27)', 'Реальные фото и видео строек в Твери и МО (41)', '/obekty/'],
];

const adCols = [
  { x: ML, w: 112, t: 'СВЯЗКА' },
  { x: ML + 114, w: 238, t: 'ЗАГОЛОВОК (≤ 30 ЗН.)' },
  { x: ML + 354, w: 304, t: 'ОПИСАНИЕ (≤ 45 ЗН.)' },
  { x: ML + 660, w: 212, t: 'ПОСАДОЧНАЯ + UTM' },
];
doc.rect(ML, 102, CW, 24).fill(C.brand);
adCols.forEach((c) => {
  doc.font('Bold').fontSize(8).fillColor(C.white).text(c.t, c.x + 8, 110, { width: c.w - 16, lineBreak: false });
});

let ty = 128;
ads.forEach((r, idx) => {
  const rh = 31;
  doc.save();
  doc.rect(ML, ty, CW, rh).fill(idx % 2 === 0 ? C.white : '#F2F5F2');
  doc.lineWidth(0.4).strokeColor(C.lineSoft).moveTo(ML, ty + rh).lineTo(ML + CW, ty + rh).stroke();
  doc.restore();
  doc.font('SemiBold').fontSize(8.4).fillColor(C.brand).text(r[0], adCols[0].x + 8, ty + 9, { width: adCols[0].w - 12 });
  doc.font('SemiBold').fontSize(8.5).fillColor(C.ink).text(r[1], adCols[1].x + 8, ty + 9, { width: adCols[1].w - 12 });
  doc.font('Regular').fontSize(8.4).fillColor(C.ink2).text(r[2], adCols[2].x + 8, ty + 9, { width: adCols[2].w - 12 });
  doc.font('Medium').fontSize(8.1).fillColor(C.blue).text(`каркаскомфорт.рф${r[3]}`, adCols[3].x + 8, ty + 9, { width: adCols[3].w - 12 });
  ty += rh;
});

// Geo clusters mapping (bottom 2 cards)
drawCard(ML, 330, 428, 108, { accentLeft: C.blue });
doc.font('Bold').fontSize(10).fillColor(C.blue).text('Кластер МО Север (4 готовые страницы /geo/*)', ML + 16, 342);
doc.font('Regular').fontSize(8.8).fillColor(C.ink2).text(
  '• /geo/klin/  —  Клин и Клинский округ\n• /geo/dmitrov/  —  Дмитров и Дмитровский округ\n• /geo/solnechnogorsk/  —  Солнечногорск и Пятницкое ш.\n• /geo/dubna-kimry/  —  Дубна и Кимры',
  ML + 16,
  362,
  { width: 396, lineGap: 2.5 }
);

drawCard(ML + 444, 330, 428, 108, { accentLeft: C.brand });
doc.font('Bold').fontSize(10).fillColor(C.brand).text('Кластер Тверская область (4 готовые страницы /geo/*)', ML + 460, 342);
doc.font('Regular').fontSize(8.8).fillColor(C.ink2).text(
  '• /geo/konakovo/  —  Конаково, Завидово и Иваньковское вдхр.\n• /geo/torzhok/  —  Торжок и Торжокский округ\n• /geo/rzhev/  —  Ржев и запад Тверской области\n• /geo/udomlya/  —  Удомля и Удомельский округ',
  ML + 460,
  362,
  { width: 396, lineGap: 2.5 }
);

// UTM template strip
drawCard(ML, 450, CW, 46, { fill: C.goldTint, stroke: C.gold, radius: 5 });
doc.font('Bold').fontSize(8.4).fillColor(C.goldDeep).text('ОБЯЗАТЕЛЬНЫЙ ШАБЛОН UTM-МАКРОСОВ ДЛЯ ВСЕХ ССЫЛОК:', ML + 14, 458);
doc
  .font('SemiBold')
  .fontSize(8.6)
  .fillColor(C.ink)
  .text(
    '?utm_source=avito_ads&utm_medium=cpc&utm_campaign={campaign_id}&utm_term={adgroup_id}&utm_content={ad_id}',
    ML + 14,
    474,
    { width: CW - 28, lineBreak: false }
  );

// ============================================================================
// SLIDE 8 — TOP AGENCY PLAYBOOK & BIDDING RULES
// ============================================================================
newSlide({
  tag: '08 · ПРАКТИКИ ТОПОВ РЫНКА',
  title: '6 правил управления аукционом, которые экономят до 35% бюджета',
  subtitle: 'Как лидеры рынка (Realweb, MGCom, eLama, крупные застройщики ИЖС) ведут кампании в Avito Ads',
});

const rules = [
  {
    num: '01',
    t: 'Обучение ML — 14 дней, первые 72 ч без правок',
    d: 'Стратегии «Максимум конверсий» нужно 10–20+ событий/нед. Пока финальных заявок < 10/нед, обучаем ML на микроцели quiz_start. Резкие правки в первые 3 дня сбрасывают обучение.',
    col: C.brand,
  },
  {
    num: '02',
    t: 'Гибрид ставок для гео и тестов',
    d: 'На первые 5–7 дней (100–150 кликов) запускаем автостратегию для сбора данных по сегментам и креативам → отключаем слабые → победителей переводим на контроль ставок (−20–30% к CPL).',
    col: C.gold,
  },
  {
    num: '03',
    t: 'Круглосуточные показы 24/7 (не резать ночь!)',
    d: 'В отличие от B2B-Директа, в ИЖС главный пик изучения проектов и смет приходится на 20:30–00:00 и выходные. Отключение ночи срезает до 25–30% самых дешёвых конверсий.',
    col: C.blue,
  },
  {
    num: '04',
    t: 'Двойной фильтр «не тех» лидов',
    d: 'Отсекаем тех, кто ищет дачный вагончик за 400 тыс. ₽, на двух уровнях сразу: фильтр дохода в Конструкторе аудиторий + прямой якорь цены («от 3,84 млн ₽») в заголовке нативки.',
    col: C.danger,
  },
  {
    num: '05',
    t: 'Ротация креативов каждые 10–14 дней',
    d: 'В каждой группе держим 3–4 разных угла (смета, квиз, участок, готовый дом). При падении CTR в 2× ниже среднего меняем фото и заголовок, не трогая обученную группу.',
    col: C.brand,
  },
  {
    num: '06',
    t: 'Учёт Post-view эффекта в цикле сделки',
    d: 'Дом ПМЖ выбирают 1–4 месяца. До 30–40% клиентов видят баннер на Авито, а оставляют заявку через 7–21 день через брендовый поиск Яндекса — замеряем рост брендовых запросов.',
    col: '#3A434C',
  },
];

const rW = (CW - 32) / 3;
const rH = 184;
rules.forEach((r, i) => {
  const col = i % 3;
  const row = Math.floor(i / 3);
  const rx = ML + col * (rW + 16);
  const ry = 104 + row * (rH + 16);
  drawCard(rx, ry, rW, rH, { accentTop: r.col });
  doc.font('Bold').fontSize(22).fillColor(r.col).text(r.num, rx + 16, ry + 16, { lineBreak: false });
  doc.font('Bold').fontSize(10.5).fillColor(C.ink).text(r.t, rx + 16, ry + 48, { width: rW - 32, lineGap: 1.5 });
  doc.font('Regular').fontSize(8.9).fillColor(C.ink2).text(r.d, rx + 16, ry + 84, { width: rW - 32, lineGap: 2 });
});

// ============================================================================
// SLIDE 9 — UNIT ECONOMICS & TEST KPI
// ============================================================================
newSlide({
  tag: '09 · ЮНИТ-ЭКОНОМИКА И KPI ТЕСТА',
  title: 'Прогнозная экономика 30-дневного теста и пороги окупаемости',
  subtitle: 'Расчётные гипотезы для проверки в 1-й месяц (реальные цифры фиксируем после первых 14 дней статистики)',
});

// 2 scenario cards side by side
const scenarios = [
  {
    badge: 'СЦЕНАРИЙ 1 · ОСТОРОЖНЫЙ СТАРТ',
    budget: '60 000 ₽ / мес',
    sub: '~2 000 ₽ / день · без НДС',
    accent: C.brand,
    rows: [
      ['Прогноз CPC (нативка Тверь + МО)', '22 – 28 ₽'],
      ['Целевые переходы на сайт / квиз', '2 100 – 2 700'],
      ['Конверсия сайта / квиза (CR)', '1,5 %'],
      ['Всего заявок за 30 дней', '32 – 40 лидов'],
      ['Ориентир цены лида (CPL)', '1 500 – 1 850 ₽'],
      ['Квалифицированные лиды (участок + чек)', '8 – 12 кваллидов'],
    ],
  },
  {
    badge: 'СЦЕНАРИЙ 2 · РАБОЧИЙ МАСШТАБ (МЕСЯЦ 2)',
    budget: '90 000 ₽ / мес',
    sub: '~3 000 ₽ / день · после чистки и обучения ML',
    accent: C.gold,
    rows: [
      ['Прогноз CPC (обученный алгоритм)', '14 – 20 ₽'],
      ['Целевые переходы на сайт / квиз', '4 500 – 6 400'],
      ['Конверсия сайта / квиза (CR)', '2,2 – 2,8 %'],
      ['Всего заявок за 30 дней', '100 – 160 лидов'],
      ['Ориентир цены лида (CPL)', '560 – 900 ₽'],
      ['Квалифицированные лиды (участок + чек)', '25 – 40 кваллидов'],
    ],
  },
];

const scW = (CW - 18) / 2;
scenarios.forEach((sc, i) => {
  const sx = ML + i * (scW + 18);
  drawCard(sx, 102, scW, 270, { accentTop: sc.accent });
  drawBadge(sx + 16, 116, sc.badge, i === 0 ? C.brandTint : C.goldTint, i === 0 ? C.brand : C.goldDeep);
  doc.font('Bold').fontSize(22).fillColor(C.ink).text(sc.budget, sx + 16, 140, { lineBreak: false });
  doc.font('Regular').fontSize(8.8).fillColor(C.muted).text(sc.sub, sx + 16, 168, { lineBreak: false });

  let sy = 192;
  sc.rows.forEach((r, ri) => {
    doc.save();
    if (ri % 2 === 0) doc.rect(sx + 12, sy, scW - 24, 26).fill('#F5F7F5');
    doc.restore();
    doc.font('Regular').fontSize(8.8).fillColor(C.ink2).text(r[0], sx + 18, sy + 7, { width: 255 });
    doc.font('Bold').fontSize(9.2).fillColor(ri >= 4 ? sc.accent : C.ink).text(r[1], sx + scW - 146, sy + 7, {
      width: 128,
      align: 'right',
    });
    sy += 27;
  });
});

// Bottom payback + red flags
drawCard(ML, 386, 514, 110, { fill: C.brandDeep, stroke: null, radius: 6 });
doc.font('Bold').fontSize(10).fillColor(C.gold).text('ОКУПАЕМОСТЬ НА РЕАЛЬНОМ ЧЕКЕ «КАРКАС КОМФОРТ»', ML + 18, 400);
doc
  .font('Regular')
  .fontSize(9.6)
  .fillColor(C.white)
  .text(
    'Основной каталог 77–117 м² (Ходакова, Павлинов, Колесниково, Заволжский, Гришкино) стоит 6,5–8,2 млн ₽. Даже 1 подписанный договор с тестового бюджета 60–90 тыс. ₽ даёт долю рекламных расходов (ДРР) всего 0,8 – 1,4 %.',
    ML + 18,
    420,
    { width: 478, lineGap: 2.5 }
  );

drawCard(ML + 530, 386, 342, 110, { fill: C.dangerTint, stroke: C.danger, radius: 6 });
doc.font('Bold').fontSize(9.6).fillColor(C.danger).text('СТОП-КРИТЕРИИ (КОГДА ВЫКЛЮЧАЕМ СВЯЗКУ)', ML + 546, 398);
drawBulletList(
  ML + 546,
  418,
  310,
  [
    'Креатив: CTR < 0,4 % после 1 500 показов → замена фото.',
    'Группа: отказы > 65 % и 0 quiz_start на 100 кликах → стоп.',
    'Сегмент: расход > 2× целевого CPL без кваллидов → отключение.',
  ],
  { fontSize: 8.5, gap: 4.5, dotColor: C.danger }
);

// ============================================================================
// SLIDE 10 — 30-DAY ROADMAP & NEXT STEPS
// ============================================================================
newSlide({
  tag: '10 · ДОРОЖНАЯ КАРТА ЗАПУСКА НА 30 ДНЕЙ',
  title: 'Пошаговый план запуска и ритм оптимизации',
  subtitle: 'От технической подготовки пикселя и живых фото до масштабирования победителей',
});

const stages = [
  {
    step: 'ДНИ −2…0',
    title: 'Подготовка',
    col: C.danger,
    items: [
      'Прокинуть 5 событий _apxl.sendEvent в assets/js/main.js.',
      'Нарезать 12 живых фото домов (4:5, 4:3, 1:1).',
      'Заполнить реквизиты ОРД в ads.avito.ru.',
      'Собрать 4 кампании и проверить UTM в CRM.',
    ],
  },
  {
    step: 'ДНИ 1–3',
    title: 'Старт и тишина ML',
    col: C.brand,
    items: [
      'Запуск К1 (горячие), К2 (участки) и К4 (ретаргет).',
      'Техконтроль: клики, UTM в Метрике и CRM.',
      'Проверка срабатывания quiz_start и lead в _apxl.',
      'Бюджет и ставки НЕ трогаем 72 часа!',
    ],
  },
  {
    step: 'ДНИ 4–14',
    title: 'Чистка и К3 Гео',
    col: C.gold,
    items: [
      'Отключаем креативы с CTR в 2× ниже среднего.',
      'Сверяем качество лидов с отделом продаж.',
      'Подключаем К3 (8 гео-страниц МО и Тверской обл.).',
      'Добавляем новые 2–3 живых фото в ротацию.',
    ],
  },
  {
    step: 'ДНИ 15–30',
    title: 'Масштаб и CRM LAL',
    col: C.blue,
    items: [
      'Поднимаем бюджет победителей (+20–30% / 4 дня).',
      'Загружаем CRM-базу и запускаем Look-alike.',
      'Включаем баннер в «Избранном» (CPM, cap 4/нед).',
      'Итоговый отчёт: кваллиды, ДРР, Post-view.',
    ],
  },
];

const stCardW = (CW - 36) / 4;
stages.forEach((st, i) => {
  const sx = ML + i * (stCardW + 12);
  drawCard(sx, 106, stCardW, 246, { accentTop: st.col });
  drawBadge(sx + 14, 120, st.step, '#F2F4F2', st.col);
  doc.font('Bold').fontSize(12.5).fillColor(C.ink).text(st.title, sx + 14, 144, { lineBreak: false });
  drawBulletList(sx + 14, 170, stCardW - 26, st.items, { fontSize: 8.6, gap: 8, dotColor: st.col });
});

// Bottom Dark Action CTA Card
drawCard(ML, 370, CW, 126, { fill: C.dark, stroke: '#2F3842', accentLeft: C.gold, radius: 7 });
doc.font('Bold').fontSize(11.5).fillColor(C.gold).text('СЛЕДУЮЩИЕ 3 ДЕЙСТВИЯ, ЧТОБЫ ЗАПУСТИТЬСЯ ЗА 48 ЧАСОВ', ML + 20, 386);

const actions = [
  { n: '1', t: 'Доработать _apxl на сайте (15 мин)', d: 'Добавить отправку lead, quiz_start, phone_click, max_click и project_view в assets/js/main.js и выложить в прод.' },
  { n: '2', t: 'Собрать пакет креативов (1–2 часа)', d: 'Подготовить 9–12 живых фото построенных объектов «Каркас Комфорт» в 3 пропорциях (4:5, 4:3, 1:1) под К1–К4.' },
  { n: '3', t: 'Залить кабинет ads.avito.ru', d: 'Создать 5 целей на счётчике 5460529, завести 4 кампании с UTM-макросами и внести тест 60\u00A0000\u00A0₽.' },
];
const acW = (CW - 64) / 3;
actions.forEach((a, i) => {
  const ax = ML + 20 + i * (acW + 16);
  doc.save().circle(ax + 10, 422, 10).fill(C.brand).restore();
  doc.font('Bold').fontSize(9.5).fillColor(C.white).text(a.n, ax + 6.8, 416.5, { lineBreak: false });
  doc.font('Bold').fontSize(9.6).fillColor(C.white).text(a.t, ax + 26, 416, { width: acW - 28 });
  doc.font('Regular').fontSize(8.4).fillColor('#B6C0CA').text(a.d, ax + 26, 434, { width: acW - 28, lineGap: 1.8 });
});

doc.end();

outStream.on('finish', () => {
  const stat = fs.statSync(OUT_PDF);
  console.log(`PDF created: ${OUT_PDF} (${Math.round(stat.size / 1024)} KB, ${slideNum} slides)`);
});
