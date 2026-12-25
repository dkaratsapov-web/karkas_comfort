#!/usr/bin/env node
/**
 * Генератор брендированной PDF-презентации (16:9, 10 слайдов)
 * «Конкурентный анализ ИЖС: Тверь, Тверская область и север МО»
 * Дизайн-система: «Чертёж» (чертёжная бумага, графит, хвойный, золото размерных линий, Onest).
 *
 * Запуск:
 *   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
 *   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
 *   node tools/gen-competitor-report-pdf.mjs [--sheet /tmp/competitors-pdf-qa.jpg]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PDF = path.join(ROOT, 'docs', 'competitors', 'competitor-analysis-tver-2026-12.pdf');
const FONT_WOFF2 = path.join(ROOT, 'assets', 'fonts', 'onest-wght.woff2');
const FAVICON_SVG = path.join(ROOT, 'assets', 'img', 'favicon.svg');

const fontB64 = fs.readFileSync(FONT_WOFF2).toString('base64');
const logoB64 = fs.existsSync(FAVICON_SVG) ? fs.readFileSync(FAVICON_SVG).toString('base64') : '';

const sheetIdx = process.argv.indexOf('--sheet');
const sheetOut = sheetIdx !== -1 ? process.argv[sheetIdx + 1] : '';

const TOTAL = 10;

function slideHeader(num, tag, title, dark = false) {
  return `
  <div class="sh ${dark ? 'sh--dark' : ''}">
    <div class="sh-top">
      <div class="dim ${dark ? 'dim--dark' : ''}"><span>${tag}</span></div>
      <div class="sh-meta">${String(num).padStart(2, '0')} / ${String(TOTAL).padStart(2, '0')} · КАРКАС КОМФОРТ</div>
    </div>
    <h2 class="sh-title">${title}</h2>
  </div>`;
}

function slideFooter(left = 'ООО «Каркас Комфорт» · каркаскомфорт.рф · Анализ рынка Твери и севера МО', dark = false) {
  return `
  <div class="sf ${dark ? 'sf--dark' : ''}">
    <span>${left}</span>
    <span>Декабрь 2026 · План Q1–Q2 2027</span>
  </div>`;
}

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Конкурентный анализ ИЖС Тверь и область — Каркас Комфорт</title>
<style>
  @font-face {
    font-family: 'Onest';
    src: url('data:font/woff2;base64,${fontB64}') format('woff2');
    font-weight: 300 800;
    font-style: normal;
  }
  @page { size: 1280px 720px; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --brand: #1E4A35;
    --brand-deep: #133123;
    --brand-tint: #E5EEE8;
    --gold: #C78A2B;
    --gold-light: #E2AB46;
    --gold-tint: #FBF4E5;
    --dark: #151916;
    --dark-card: #1E2420;
    --dark-line: rgba(255,255,255,.12);
    --paper: #F5F6F2;
    --white: #FFFFFF;
    --ink: #161A18;
    --ink2: #3A423D;
    --muted: #626B64;
    --line: #CFD6CE;
    --line-soft: #E3E7E1;
    --danger: #A62B2B;
    --danger-tint: #FBECEC;
    --ok: #1E6B42;
    --ok-tint: #E6F4EC;
    --warn: #9A6412;
    --warn-tint: #FDF3DF;
  }
  body {
    font-family: 'Onest', -apple-system, BlinkMacSystemFont, sans-serif;
    background: #0f1210;
    color: var(--ink);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .slide {
    width: 1280px;
    height: 720px;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background-color: var(--paper);
    background-image:
      linear-gradient(to right, rgba(22,26,24,.045) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(22,26,24,.045) 1px, transparent 1px);
    background-size: 40px 40px;
    padding: 32px 44px 42px;
    display: flex;
    flex-direction: column;
  }
  .slide--dark {
    background-color: var(--dark);
    color: #F4F5F0;
    background-image:
      linear-gradient(to right, rgba(255,255,255,.04) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255,255,255,.04) 1px, transparent 1px);
    background-size: 40px 40px;
  }
  .corner { position: absolute; width: 16px; height: 16px; border-color: var(--gold); border-style: solid; opacity: .75; }
  .c-tl { top: 14px; left: 14px; border-width: 1.5px 0 0 1.5px; }
  .c-tr { top: 14px; right: 14px; border-width: 1.5px 1.5px 0 0; }
  .c-bl { bottom: 14px; left: 14px; border-width: 0 0 1.5px 1.5px; }
  .c-br { bottom: 14px; right: 14px; border-width: 0 1.5px 1.5px 0; }

  .sh { margin-bottom: 16px; }
  .sh-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 6px; }
  .dim { display: flex; align-items: center; gap: 10px; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--brand); flex: 1; }
  .dim::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--gold); flex-shrink: 0; }
  .dim::after { content: ''; height: 1px; flex: 1; background: var(--line); }
  .dim--dark { color: var(--gold-light); }
  .dim--dark::after { background: var(--dark-line); }
  .sh-meta { font-size: 11px; font-weight: 600; color: var(--muted); letter-spacing: .05em; white-space: nowrap; }
  .sh--dark .sh-meta { color: #95A096; }
  .sh-title { font-size: 27px; font-weight: 800; line-height: 1.15; letter-spacing: -.02em; color: var(--ink); }
  .sh--dark .sh-title { color: #F5F6F2; }

  .sf {
    position: absolute; left: 44px; right: 44px; bottom: 16px;
    display: flex; justify-content: space-between; font-size: 11px; color: var(--muted);
    border-top: 1px solid var(--line-soft); padding-top: 7px;
  }
  .sf--dark { color: #8A948B; border-top-color: var(--dark-line); }

  .body { flex: 1; display: flex; flex-direction: column; min-height: 0; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; }
  .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .card {
    background: var(--white); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px;
    box-shadow: 0 2px 8px rgba(22,26,24,.035);
  }
  .card--dark { background: var(--dark-card); border-color: var(--dark-line); color: #EEF1EC; }
  .card--brand { background: var(--brand); border-color: var(--brand-deep); color: #F5F7F4; }
  .card--gold { background: var(--gold-tint); border-color: #E5C890; }
  .card--danger { background: var(--danger-tint); border-color: #E7BABA; }
  .card--ok { background: var(--ok-tint); border-color: #B4DBC4; }

  .kicker { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--gold); margin-bottom: 5px; }
  .card--brand .kicker { color: var(--gold-light); }
  .card h3 { font-size: 15.5px; font-weight: 700; line-height: 1.25; margin-bottom: 6px; }
  .card p, .card li { font-size: 12.8px; line-height: 1.4; color: var(--ink2); }
  .card--dark p, .card--dark li, .card--brand p, .card--brand li { color: #D7DDD7; }
  .card ul { padding-left: 16px; display: grid; gap: 4px; }
  .card li strong { color: var(--ink); }
  .card--dark li strong, .card--brand li strong { color: #FFFFFF; }

  .badge {
    display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: 700; line-height: 1.3;
  }
  .b-ok { background: var(--ok-tint); color: var(--ok); }
  .b-no { background: var(--danger-tint); color: var(--danger); }
  .b-warn { background: var(--warn-tint); color: var(--warn); }
  .b-gold { background: var(--gold); color: #141714; }
  .b-brand { background: var(--brand); color: #fff; }
  .b-muted { background: #EAEDE9; color: var(--muted); }

  table { width: 100%; border-collapse: collapse; background: var(--white); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; font-size: 11.6px; }
  th { background: var(--dark); color: #F5F6F2; text-align: left; padding: 7px 9px; font-weight: 700; font-size: 11px; letter-spacing: .02em; }
  td { padding: 6px 9px; border-top: 1px solid var(--line-soft); vertical-align: middle; line-height: 1.3; }
  tr.row-me td { background: #EAF3EC; font-weight: 600; }
  tr.row-hw td { background: #FDF6E7; }

  .num-big { font-size: 32px; font-weight: 800; line-height: 1.05; letter-spacing: -.03em; color: var(--gold-light); }
  .num-lbl { font-size: 12px; color: #BCC5BC; margin-top: 4px; line-height: 1.3; }
</style>
</head>
<body>

<!-- ==================== СЛАЙД 1: ТИТУЛЬНЫЙ ==================== -->
<section class="slide slide--dark" style="justify-content:space-between;padding:42px 54px 48px;">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>

  <div style="display:flex;align-items:center;justify-content:space-between;">
    <div style="display:flex;align-items:center;gap:12px;">
      ${logoB64 ? `<img src="data:image/svg+xml;base64,${logoB64}" style="width:36px;height:36px;border-radius:8px;background:#fff;padding:4px;">` : ''}
      <div>
        <div style="font-size:15px;font-weight:800;letter-spacing:.04em;color:#fff;">КАРКАС КОМФОРТ</div>
        <div style="font-size:11.5px;color:#9BA59C;">каркаскомфорт.рф · ООО «Каркас Комфорт» · Тверь, ТО и Север МО</div>
      </div>
    </div>
    <div class="badge b-gold" style="font-size:12px;padding:5px 12px;">СТРАТЕГИЧЕСКИЙ РАЗБОР · 2026–2027</div>
  </div>

  <div style="max-width:980px;">
    <div class="dim dim--dark" style="margin-bottom:16px;max-width:680px;"><span>Глубокое исследование конкурентов, каналов и рынка ИЖС</span></div>
    <h1 style="font-size:48px;font-weight:800;line-height:1.08;letter-spacing:-.025em;color:#fff;margin-bottom:18px;">
      Конкурентный анализ рынка каркасных домов: <span style="color:var(--gold-light);">Тверь, область и север МО</span>
    </h1>
    <p style="font-size:17px;line-height:1.48;color:#C4CCC4;max-width:860px;">
      Детальный разбор 18 живых сайтов конкурентов (включая обязательный аудит <strong style="color:#fff;">hartwood.ru</strong>),
      соцсетей, платного трафика, SEO/GEO и геосервисов. Честное сравнение цен, наше текущее место на рынке
      и пошаговая дорожная карта выхода в ТОП-3 региона в Q1–Q2 2027.
    </p>
  </div>

  <div class="grid-4">
    <div class="card card--dark" style="padding:16px 18px;">
      <div class="num-big">18</div>
      <div class="num-lbl">живых конкурентов просканировано (Тверь, ТО, Север МО и федералы)</div>
    </div>
    <div class="card card--dark" style="padding:16px 18px;">
      <div class="num-big">46 URL</div>
      <div class="num-lbl">полный разбор <strong>hartwood.ru</strong>: цены, конструктив, деревни и SEO-дыры</div>
    </div>
    <div class="card card--dark" style="padding:16px 18px;">
      <div class="num-big">1 из 18</div>
      <div class="num-lbl">у нас монополия на <strong>Avito Pixel</strong> и нативное <strong>MAX Mini App</strong></div>
    </div>
    <div class="card card--dark" style="padding:16px 18px;">
      <div class="num-big">ID 4155</div>
      <div class="num-lbl">мы уже в <strong>строим.дом.рф</strong> с эскроу ДОМ.РФ — но скрываем это на сайте</div>
    </div>
  </div>
</section>

<!-- ==================== СЛАЙД 2: EXECUTIVE SUMMARY ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(2, 'Executive Summary', '6 главных открытий: где мы сильнее рынка, а где теряем клиентов')}
  <div class="body" style="justify-content:space-between;">
    <div class="grid-3" style="flex:1;align-content:stretch;">
      <div class="card card--gold">
        <div class="kicker">01 · Конкурент №1 лоб-в-лоб</div>
        <h3>Hartwood строит в тех же деревнях</h3>
        <p>ИП Журавлёв О.С. (ул. Левитана 74Б) строит в <strong>Неготино, Колесниково, Олбово, Заволжском</strong>. Силён витриной (4 серии, эскроу, аэродверь, Карты 4.7, ВК 3,3k), но уязвим: слабая Tilda (46 стр., 0 H1 на проектах), нет MAX и пикселей, офис закрыт в сб–вс.</p>
      </div>
      <div class="card card--danger">
        <div class="kicker" style="color:var(--danger);">02 · Спрятанный козырь 2026 года</div>
        <h3>У нас уже есть эскроу ДОМ.РФ!</h3>
        <p>ООО «Каркас Комфорт» с июля 2024 г. зарегистрировано на <strong>строим.дом.рф (ID 4155)</strong> с эскроу в Банке ДОМ.РФ (0 нарушений) + есть аккредитация <strong>Домклик</strong>. Но на <code>каркаскомфорт.рф</code> об этом <strong>ни слова</strong> — молча теряем до 50 % ипотечных заявок.</p>
      </div>
      <div class="card card--danger">
        <div class="kicker" style="color:var(--danger);">03 · Критичная SEO-утечка</div>
        <h3>Старый сайт + конфликт адреса</h3>
        <p>Старый домен <code>karkascomfort.ru</code> до сих пор отдаёт <strong>HTTP 200</strong> без 301-редиректа и забирает траст и цитирование ИИ. Плюс конфликт NAP: на сайте <strong>офис 31</strong>, а на <code>строим.дом.рф</code> и в справочниках — <strong>офис 37</strong>.</p>
      </div>
      <div class="card card--ok">
        <div class="kicker" style="color:var(--ok);">04 · Ценовая иллюзия Hartwood</div>
        <h3>«Под ключ» у нас выгоднее и крепче</h3>
        <p>У Hartwood <code>Barn 103 м² от 6,29 млн</code> — коробка без сетей, стяжки и ремонта (фанера 12 мм, REHAU 60 мм → <strong>8,5–9,5 млн</strong> до заезда). У нас за <strong>7,83 млн</strong> (105 м²) уже включены скважина, СБО, фанера 20 мм, стяжка 70 мм, тёплый пол и ремонт.</p>
      </div>
      <div class="card card--brand">
        <div class="kicker">05 · 4 монопольных преимущества</div>
        <h3>Технологически мы уже в ТОП-2</h3>
        <ul>
          <li><strong>Avito Pixel 5460529</strong> — 1 из 18 сайтов;</li>
          <li><strong>MAX Mini App + /go-max/</strong> — 1 из 18;</li>
          <li><strong>YML/CSV автофиды</strong> + 40 статей + 8 гео;</li>
          <li><strong>ООО с 2020 г.</strong> + график <strong>08:00–20:00 ежедневно</strong>.</li>
        </ul>
      </div>
      <div class="card">
        <div class="kicker">06 · 4 дыры доверия к закрытию</div>
        <h3>Что держит нас во 2-м эшелоне</h3>
        <ul>
          <li>Яндекс Карты <strong>4.3</strong> (~30) vs <strong>4.7–5.0</strong> у лидеров;</li>
          <li><strong>0 отзывов</strong> на сайте (vs 10 из 13 конкурентов);</li>
          <li><strong>8 одноэтажных проектов</strong> без линеек и без полки «Дома с участком»;</li>
          <li>Нет <strong>VK Pixel</strong>, <strong>коллтрекинга</strong> и <strong>аэродвери</strong>.</li>
        </ul>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 3: КАРТА РЫНКА И ЭШЕЛОНЫ ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(3, 'Позиционирование на рынке', 'Наше место на карте рынка ИЖС Твери и севера МО (18 игроков)')}
  <div class="body">
    <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:18px;flex:1;min-height:0;">
      <!-- SVG Квадрант 2x2 -->
      <div class="card" style="padding:14px;display:flex;flex-direction:column;">
        <div class="kicker" style="margin-bottom:4px;">Матрица позиционирования: MarTech и продукт vs Витрина доверия и медийка</div>
        <svg viewBox="0 0 640 465" style="width:100%;flex:1;">
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#C78A2B"/>
            </marker>
          </defs>
          <!-- Quadrant backgrounds -->
          <rect x="64" y="18" width="272" height="202" fill="#FBF8F0" stroke="#E2E6DF"/>
          <rect x="336" y="18" width="286" height="202" fill="#E9F3EC" stroke="#C7DEC9"/>
          <rect x="64" y="220" width="272" height="202" fill="#F6F7F4" stroke="#E2E6DF"/>
          <rect x="336" y="220" width="286" height="202" fill="#F6F7F4" stroke="#E2E6DF"/>
          <!-- Axes -->
          <line x1="64" y1="220" x2="622" y2="220" stroke="#98A39A" stroke-width="1.2" stroke-dasharray="4 4"/>
          <line x1="336" y1="18" x2="336" y2="422" stroke="#98A39A" stroke-width="1.2" stroke-dasharray="4 4"/>
          <line x1="64" y1="422" x2="622" y2="422" stroke="#161A18" stroke-width="1.5"/>
          <line x1="64" y1="18" x2="64" y2="422" stroke="#161A18" stroke-width="1.5"/>
          <!-- Quadrant titles -->
          <text x="76" y="36" font-size="11" font-weight="700" fill="#8A6318">СИЛЬНАЯ ВИТРИНА / СЛАБЫЙ MARTECH</text>
          <text x="435" y="36" font-size="11" font-weight="700" fill="#1E4A35">ЦЕЛЕВАЯ ЗОНА · ЛИДЕРЫ РЫНКА</text>
          <text x="76" y="410" font-size="11" font-weight="600" fill="#768078">ДОГОНЯЮЩИЕ / ЛОКАЛЫ БЕЗ УПАКОВКИ</text>
          <text x="396" y="410" font-size="11" font-weight="700" fill="#1E4A35">СИЛЬНЫЙ ТЕХ-СТЕК / СЛАБАЯ ВИТРИНА</text>
          <!-- Axis labels -->
          <text x="343" y="452" text-anchor="middle" font-size="12" font-weight="700" fill="#161A18">Технологичность, SEO/GEO, MarTech (пиксели, фиды, MAX Mini App) →</text>
          <text x="20" y="220" text-anchor="middle" font-size="12" font-weight="700" fill="#161A18" transform="rotate(-90 20 220)">Витрина доверия, эскроу, Карты, соцсети →</text>

          <!-- Target arrow from Каркас Комфорт to top-right -->
          <path d="M 488 282 Q 535 190 562 96" fill="none" stroke="#C78A2B" stroke-width="3" stroke-dasharray="7 5" marker-end="url(#arr)"/>
          <text x="536" y="196" font-size="11" font-weight="800" fill="#9C6510">План Q1–Q2 2027</text>

          <!-- Competitor dots -->
          <!-- Оснотек (газобетон) -->
          <circle cx="428" cy="72" r="10" fill="#26547C"/>
          <text x="428" y="55" text-anchor="middle" font-size="11.5" font-weight="700" fill="#26547C">Оснотек (5.0 · ГБ)</text>
          <!-- ТверьСтройка -->
          <circle cx="412" cy="116" r="10" fill="#26547C"/>
          <text x="412" y="100" text-anchor="middle" font-size="11.5" font-weight="700" fill="#26547C">ТверьСтройка (4.9 · 10k ВК)</text>
          <!-- Дачный Сезон -->
          <circle cx="535" cy="126" r="9" fill="#5D6B62"/>
          <text x="535" y="148" text-anchor="middle" font-size="11" font-weight="600" fill="#3A423D">Дачный Сезон (МО)</text>
          <!-- Брусина / Домовёнок -->
          <circle cx="452" cy="158" r="8" fill="#5D6B62"/>
          <text x="452" y="177" text-anchor="middle" font-size="10.5" font-weight="600" fill="#3A423D">Брусина / Домовёнок</text>
          <!-- Hartwood (ОБЯЗАТЕЛЬНЫЙ) -->
          <circle cx="242" cy="106" r="12" fill="#C78A2B" stroke="#161A18" stroke-width="2"/>
          <text x="242" y="87" text-anchor="middle" font-size="12.5" font-weight="800" fill="#8C590C">HARTWOOD (4.7 · №1)</text>
          <!-- Гарант Строй 69 -->
          <circle cx="155" cy="148" r="8" fill="#6F7A72"/>
          <text x="155" y="168" text-anchor="middle" font-size="10.5" font-weight="600" fill="#3A423D">Гарант Строй 69 (4.9)</text>
          <!-- Манигор -->
          <circle cx="195" cy="192" r="7" fill="#6F7A72"/>
          <text x="195" y="210" text-anchor="middle" font-size="10" fill="#3A423D">Манигор</text>
          <!-- Смирнов / Глушаков -->
          <circle cx="305" cy="242" r="8" fill="#6F7A72"/>
          <text x="295" y="262" text-anchor="middle" font-size="10" fill="#3A423D">Смирнов / Глушаков</text>
          <!-- СБ-Строй -->
          <circle cx="378" cy="285" r="7" fill="#6F7A72"/>
          <text x="378" y="303" text-anchor="middle" font-size="10" fill="#3A423D">СБ-Строй (3932 URL)</text>
          <!-- Идеальный дом -->
          <circle cx="235" cy="306" r="7" fill="#6F7A72"/>
          <text x="235" y="324" text-anchor="middle" font-size="10" fill="#3A423D">Идеальный дом (4.1)</text>
          <!-- Энергия / Эдем / ТДД -->
          <circle cx="145" cy="340" r="7" fill="#929C94"/>
          <text x="145" y="358" text-anchor="middle" font-size="10" fill="#626B64">Энергия · Эдем · ТДД</text>

          <!-- Каркас Комфорт (МЫ сейчас) -->
          <circle cx="480" cy="292" r="14" fill="#1E4A35" stroke="#E2AB46" stroke-width="3"/>
          <text x="480" y="322" text-anchor="middle" font-size="12.5" font-weight="800" fill="#1E4A35">КАРКАС КОМФОРТ (сейчас)</text>
          <!-- Каркас Комфорт (Цель) -->
          <circle cx="566" cy="76" r="10" fill="none" stroke="#1E4A35" stroke-width="2.5" stroke-dasharray="3 2"/>
          <text x="562" y="58" text-anchor="middle" font-size="11" font-weight="800" fill="#1E4A35">ЦЕЛЬ (ТОП-1)</text>
        </svg>
      </div>

      <!-- 3 эшелона рынка -->
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card card--gold">
          <div class="kicker">Эшелон A · Прямые каркасные СК Твери</div>
          <h3>Главная битва за каркасный спрос</h3>
          <ul>
            <li><strong>Hartwood</strong> (<code>hartwood.ru</code>) — прямой №1, те же деревни, 21 проект, аэродверь, эскроу.</li>
            <li><strong>Идеальный дом</strong> (<code>id69.ru</code>) — каркас + модули + барн, 621 URL, слабый рейтинг (4.1).</li>
            <li><strong>Гарант Строй 69</strong> — высокий рейтинг 4.9, ~80 тыс./м², но нет sitemap и эскроу.</li>
            <li><strong>Смирнов / Глушаков / Манигор</strong> — потоковые поддомены и брус/бани, 794–917 URL.</li>
          </ul>
        </div>
        <div class="card">
          <div class="kicker" style="color:var(--blue);">Эшелон B · Сильные смежники Твери (камень/ГБ)</div>
          <h3>Эталоны маркетинга за тот же бюджет 6–12 млн</h3>
          <ul>
            <li><strong>Оснотек</strong> (5.0 Карты) — эталон доверия: эскроу, аэродверь, экскурсии, VK Pixel + GTM, MAX.</li>
            <li><strong>ТверьСтройка</strong> (4.9 Карты, 10k+ ВК) — личный бренд, Open Village, Calltouch.</li>
            <li><strong>СБ-Строй</strong> (3 932 URL) — программное SEO, MAX/TG боты, все технологии.</li>
          </ul>
        </div>
        <div class="card">
          <div class="kicker" style="color:var(--muted);">Эшелон C · Федералы МО / СЗФО</div>
          <h3>Пылесосят спрос на севере МО и в Завидово</h3>
          <ul>
            <li><strong>Дачный Сезон</strong> — CoMagic + Bitrix24, выставка Мытищи, полный стек YT+Rutube+Дзен.</li>
            <li><strong>Брусина / Домовёнок</strong> — 4–9 sitemaps, MAX-канал (Брусина), но «приманочные» базовые цены.</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 4: СВОДНАЯ МАТРИЦА САЙТОВ ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(4, 'Сравнительный аудит сайтов', 'Техническая, SEO и MarTech матрица (12 ключевых игроков)')}
  <div class="body" style="justify-content:space-between;">
    <table>
      <thead>
        <tr>
          <th style="width:18%;">Компания</th>
          <th style="width:11%;">CMS / Ответ</th>
          <th style="width:9%;">Sitemap</th>
          <th style="width:8%;">H1</th>
          <th style="width:17%;">Пиксели / Коллтрекинг</th>
          <th style="width:13%;">Эскроу / Банки</th>
          <th style="width:11%;">Триггеры</th>
          <th style="width:7%;">Отзывы</th>
          <th style="width:6%;">Карты</th>
        </tr>
      </thead>
      <tbody>
        <tr class="row-me">
          <td><strong>Каркас Комфорт (МЫ)</strong></td>
          <td>Static · 1,28 с</td>
          <td>78 (40 ст.+8 гео)</td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM · <span class="badge b-brand">AvitoPixel</span> · нет VK</td>
          <td><span class="badge b-warn">ID 4155 скрыт</span></td>
          <td>MAX Mini App</td>
          <td><span class="badge b-no">0</span></td>
          <td><strong>4.3</strong></td>
        </tr>
        <tr class="row-hw">
          <td><strong>Hartwood (№1)</strong></td>
          <td>Tilda · 2,63 с</td>
          <td>46 (дубли)</td>
          <td><span class="badge b-no">2 / 0</span></td>
          <td>2× YM · нет VK/Avito</td>
          <td><span class="badge b-ok">ДОМ.РФ + Сбер</span></td>
          <td>Аэродверь · Цех</td>
          <td><span class="badge b-no">Нет</span></td>
          <td><strong>4.7</strong></td>
        </tr>
        <tr>
          <td><strong>Оснотек</strong> (ГБ)</td>
          <td>Static · 1,96 с</td>
          <td>309</td>
          <td><span class="badge b-no">0</span></td>
          <td>YM · <span class="badge b-ok">VK Pixel</span> · GTM</td>
          <td><span class="badge b-ok">ДОМ.РФ + Сбер</span></td>
          <td>Аэродверь · Экск.</td>
          <td><span class="badge b-ok">Да+вид</span></td>
          <td><strong>5.0</strong></td>
        </tr>
        <tr>
          <td><strong>ТверьСтройка</strong> (ГБ)</td>
          <td>Static · 1,84 с</td>
          <td>148</td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM · <span class="badge b-ok">Calltouch</span></td>
          <td><span class="badge b-ok">ДОМ.РФ + Сбер</span></td>
          <td>Open Village</td>
          <td><span class="badge b-no">Нет</span></td>
          <td><strong>4.9</strong></td>
        </tr>
        <tr>
          <td><strong>Гарант Строй 69</strong></td>
          <td>Bitrix · 2,94 с</td>
          <td><span class="badge b-no">Нет</span></td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM · Jivo</td>
          <td><span class="badge b-muted">Ипотека</span></td>
          <td>Экскурсии</td>
          <td><span class="badge b-ok">Да+вид</span></td>
          <td><strong>4.9</strong></td>
        </tr>
        <tr>
          <td><strong>Идеальный дом</strong></td>
          <td>MODX · 1,24 с</td>
          <td>621</td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM</td>
          <td><span class="badge b-muted">Домклик</span></td>
          <td>Барн / Модули</td>
          <td><span class="badge b-no">Нет</span></td>
          <td>4.1</td>
        </tr>
        <tr>
          <td><strong>СБ-Строй Тверь</strong></td>
          <td>Static · 1,67 с</td>
          <td><strong>3 932</strong></td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM</td>
          <td><span class="badge b-ok">Эскроу</span></td>
          <td>MAX/TG боты</td>
          <td><span class="badge b-no">Нет</span></td>
          <td>—</td>
        </tr>
        <tr>
          <td><strong>СК Смирнов (Тверь)</strong></td>
          <td>Static · 1,77 с</td>
          <td>917</td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM · Jivo</td>
          <td><span class="badge b-ok">Эскроу ВТБ</span></td>
          <td>Офис CUBE</td>
          <td><span class="badge b-ok">Да</span></td>
          <td>—</td>
        </tr>
        <tr>
          <td><strong>СК Глушаков (Тверь)</strong></td>
          <td>Static · 1,56 с</td>
          <td>875</td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM · <span class="badge b-ok">VK Pixel</span> · Jivo</td>
          <td><span class="badge b-ok">ДОМ.РФ</span></td>
          <td>Вход от 370к</td>
          <td><span class="badge b-ok">Да+вид</span></td>
          <td>—</td>
        </tr>
        <tr>
          <td><strong>Манигор Строй</strong></td>
          <td>Static · 5,21 с</td>
          <td>794</td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM · Jivo</td>
          <td><span class="badge b-ok">Эскроу</span></td>
          <td>Экскурсии</td>
          <td><span class="badge b-ok">Да+вид</span></td>
          <td>4.7</td>
        </tr>
        <tr>
          <td><strong>Брусина / Домовёнок</strong></td>
          <td>Bitrix · 1,7–2,7 с</td>
          <td>4–9 sitemaps</td>
          <td><span class="badge b-ok">1 OK</span></td>
          <td>YM · <span class="badge b-ok">VK (Брусина)</span></td>
          <td><span class="badge b-ok">Эскроу + Банки</span></td>
          <td>MAX-канал / Готов.</td>
          <td><span class="badge b-ok">Да</span></td>
          <td>4.8</td>
        </tr>
        <tr>
          <td><strong>Дачный Сезон (МО)</strong></td>
          <td>Bitrix · 1,63 с</td>
          <td>9 sitemaps</td>
          <td><span class="badge b-no">0</span></td>
          <td>YM · <span class="badge b-ok">CoMagic</span> · B24</td>
          <td><span class="badge b-muted">Ипотека</span></td>
          <td>Выставка Мытищи</td>
          <td><span class="badge b-ok">Да</span></td>
          <td>—</td>
        </tr>
      </tbody>
    </table>

    <div class="grid-3" style="margin-top:10px;">
      <div class="card" style="padding:10px 14px;">
        <p><strong>89 % рынка «слепые» по звонкам:</strong> коллтрекинг стоит только у ТверьСтройки (Calltouch) и Дачного Сезона (CoMagic).</p>
      </div>
      <div class="card" style="padding:10px 14px;">
        <p><strong>Avito Pixel — 100 % наша монополия (1 из 18):</strong> никто не умеет делать ретаргетинг сайта в Авито и ML-оптимизацию Click-out.</p>
      </div>
      <div class="card" style="padding:10px 14px;">
        <p><strong>Эскроу — новый стандарт:</strong> у 9 из 12 лидеров эскроу на первом экране. У нас ID 4155 есть, но на сайте не показан.</p>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 5: ГЛУБОКИЙ РАЗБОР HARTWOOD ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(5, 'Обязательный разбор · Конкурент №1', 'Hartwood (hartwood.ru): полный рентген бизнеса, сайта и уязвимостей')}
  <div class="body" style="gap:12px;">
    <div class="card card--dark" style="padding:12px 16px;display:grid;grid-template-columns:1.3fr 1.2fr 1.1fr 1fr;gap:14px;">
      <div>
        <div class="kicker">Юрлицо и офис</div>
        <p><strong style="color:#fff;">ИП Журавлёв О.С.</strong> (ИНН 693002206503, ОГРНИП 323... от <strong>2023 г.</strong>) · ул. Левитана 74Б · <strong>пн–пт 10–18</strong></p>
      </div>
      <div>
        <div class="kicker">Линейки (21 проект)</div>
        <p><code>Floors</code> (52–127 м², 3,99–8,29 млн) · <code>Barn</code> (74–103 м², 4,79–6,69 млн) · <code>ART</code> (10–16 млн) · <code>/pokraska</code></p>
      </div>
      <div>
        <div class="kicker">География (100 % наша!)</div>
        <p>д. <strong>Неготино, Колесниково, Олбово, Башмаково, Мотавино</strong>, Заволжский, Завидово</p>
      </div>
      <div>
        <div class="kicker">Площадки и репутация</div>
        <p>Карты <strong>4.7</strong> (~39) · ВК <strong>3,3k+</strong> · ЕИСЖС ID 7713 · Авито (14–17 млн) · <strong>Нет MAX</strong></p>
      </div>
    </div>

    <div class="grid-2" style="flex:1;min-height:0;">
      <div class="card card--gold" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker">Чем Hartwood выигрывает сегодня (что закрыть)</div>
          <h3>Упаковка доверия и инженерные артефакты</h3>
          <ul style="margin-top:8px;gap:7px;">
            <li><strong>Финансовая безопасность на 1-м экране:</strong> эскроу + собственная кредитная линия ДОМ.РФ + аккредитация Сбера/Домклик + <strong>штатный ипотечный брокер</strong> + помощь с налоговым вычетом.</li>
            <li><strong>Проверка аэродверью и тепловизором</strong> каждого дома на этапе тёплого контура — мгновенно снимает главный страх каркасника.</li>
            <li><strong>Собственный покрасочный цех (<code>/pokraska</code>, масло RENNER):</strong> доп. трафик с Авито на покрашенную доску + сильный аргумент качества фасада.</li>
            <li><strong>Понятная матрица из 4 серий (21 проект)</strong> и 14 страниц фотоотчётов с названиями реальных деревень Тверского района.</li>
            <li><strong>Сильные Карты (4.7) и ВК (3 300+ подписчиков)</strong> с регулярными VK Клипами и живыми фотоотчётами.</li>
          </ul>
        </div>
        <div style="margin-top:10px;padding-top:8px;border-top:1px solid #DFC289;font-size:12px;color:#6E470A;">
          <strong>Их квиз:</strong> 3 шага (срок → участок → метраж), но в финале требуют сразу 3 поля (ФИО + Email + Тел) → потеря 20–30 % мобильных лидов.
        </div>
      </div>

      <div class="card card--ok" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker" style="color:var(--ok);">Где Hartwood уязвим (наши 6 точек атаки)</div>
          <h3>Технические, продуктовые и организационные дыры</h3>
          <ul style="margin-top:8px;gap:7px;">
            <li><strong>Слабый Tilda-сайт (46 URL, 2,63 с):</strong> 2 H1 на главной, <strong>0 H1 на всех карточках проектов</strong>, 0 JSON-LD, дубли в sitemap (<code>/floors90</code> vs <code>/floors_90</code>, <code>/thanks</code>), <strong>0 статей и 0 гео-страниц</strong>.</li>
            <li><strong>Слепой MarTech:</strong> 2 конфликтующие Метрики, <strong>нет коллтрекинга, нет Avito Pixel, нет VK Pixel</strong>, нет YML-фида Директа.</li>
            <li><strong>Нет MAX (ни канала, ни бота, ни Mini App)</strong>, нет Rutube, Дзена и YouTube — теряют аудиторию РФ на фоне ограничений WA/YT.</li>
            <li><strong>Офис закрыт в субботу и воскресенье</strong> (пн–пт 10–18), тогда как мы работаем <strong>ежедневно 08:00–20:00</strong>.</li>
            <li><strong>Непрозрачная базовая цена + ИП 2023 г.:</strong> на <code>/floors40</code> две разные цены на экране; на главной «>15 лет», а на <code>/pokraska</code> «с 2016 г.»; «семейная ипотека 6%» без условий банка — риск ФЗ-38.</li>
          </ul>
        </div>
        <div style="margin-top:10px;padding-top:8px;border-top:1px solid #B0D8BF;font-size:12px;color:var(--brand-deep);">
          <strong>Главный вывод:</strong> Hartwood берёт «красивой витриной», но вчистую проигрывает нам по технологичности сайта, реальной цене «до заезда» и MarTech.
        </div>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 6: СРАВНЕНИЕ ЯБЛОКИ К ЯБЛОКАМ ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(6, 'Продуктово-ценовой разбор', 'Честное сравнение «яблоки к яблокам»: Hartwood Barn 103 м² vs Каркас Комфорт')}
  <div class="body" style="justify-content:space-between;">
    <table>
      <thead>
        <tr>
          <th style="width:20%;">Параметр конструктива и сметы</th>
          <th style="width:27%;">Hartwood · <code>Barn 103 м²</code> (терраса 22,3 м²)</th>
          <th style="width:24%;">Каркас Комфорт · Тёплый контур (~103 м²)</th>
          <th style="width:29%;">Каркас Комфорт · <code>Павлинов 105 м²</code> (терраса 15 м²)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Цена на витрине сайта</strong></td>
          <td style="background:#FDF6E7;"><strong>от 6 290 000 ₽</strong> (~61 068 ₽/м²)</td>
          <td><strong>~5 871 000 ₽</strong> (57 000 ₽/м²; Авито 104 м² — 4,89 млн)</td>
          <td style="background:#EAF3EC;"><strong>7 830 000 ₽</strong> (~74 571 ₽/м²)</td>
        </tr>
        <tr>
          <td><strong>Силовой каркас (камерная сушка)</strong></td>
          <td>Стены 45×140 мм, лаги/стропила 45×190 мм</td>
          <td><strong>Стены 45×145 мм, лаги/стропила 45×195 мм</strong> (≤18 %)</td>
          <td style="background:#EAF3EC;"><strong>Стены 45×145 мм, лаги/стропила 45×195 мм</strong> (≤18 %)</td>
        </tr>
        <tr>
          <td><strong>Пирог пола (жёсткость и тепло)</strong></td>
          <td><span class="badge b-warn">Фанера 12 мм</span> · без стяжки и тёплого пола</td>
          <td>Черновой пол по контуру, сетка от грызунов</td>
          <td style="background:#EAF3EC;"><span class="badge b-ok">Фанера 20 мм + ЭППС + стяжка 70 мм + водяной ТП</span></td>
        </tr>
        <tr>
          <td><strong>Окна, фасад, кровля</strong></td>
          <td>REHAU <strong>60 мм</strong>, клик-фальц Grand Line, покраска маслом RENNER</td>
          <td>ПВХ-окна, фасад, металлочерепица / клик-фальц</td>
          <td style="background:#EAF3EC;">Технониколь / имитация бруса, клик-фальц / МЧ, цоколь Grand Line</td>
        </tr>
        <tr>
          <td><strong>Инженерия (свет, отопление, котельная)</strong></td>
          <td><span class="badge b-no">НЕТ в цене</span></td>
          <td><span class="badge b-muted">Опция / этап 2</span></td>
          <td style="background:#EAF3EC;"><span class="badge b-ok">ВКЛЮЧЕНО</span> электрика, котёл 9 кВт, бойлер 100 л, подготовка под газ</td>
        </tr>
        <tr>
          <td><strong>Наружные сети (вода + канализация)</strong></td>
          <td><span class="badge b-no">НЕТ в цене</span></td>
          <td><span class="badge b-muted">Опция / этап 2</span></td>
          <td style="background:#EAF3EC;"><span class="badge b-ok">ВКЛЮЧЕНО</span> скважина до 40 м, насосная станция, биостанция СБО</td>
        </tr>
        <tr>
          <td><strong>Чистовая отделка «заезжай и живи»</strong></td>
          <td><span class="badge b-no">Вагонка без покраски</span> · нет с/у, дверей, полов</td>
          <td><span class="badge b-muted">Без отделки</span></td>
          <td style="background:#EAF3EC;"><span class="badge b-ok">ВКЛЮЧЕНО</span> 2×ГКЛВ/имитация, ламинат/кварцвинил, плитка с/у, двери</td>
        </tr>
        <tr>
          <td><strong>РЕАЛЬНЫЙ ИТОГ ДО ЗАЕЗДА</strong></td>
          <td style="background:#FBECEC;"><strong style="color:var(--danger);font-size:13.5px;">~8,5 – 9,5 млн ₽</strong> (+2,2–3,2 млн и 3–5 мес. доделок)</td>
          <td>Зависит от отделки своими силами</td>
          <td style="background:#1E4A35;color:#fff;"><strong style="color:var(--gold-light);font-size:13.5px;">7 830 000 ₽</strong> (фиксировано в договоре ООО)</td>
        </tr>
      </tbody>
    </table>

    <div class="grid-2" style="margin-top:12px;">
      <div class="card card--danger" style="padding:12px 15px;">
        <div class="kicker" style="color:var(--danger);">Почему мы сейчас проигрываем на первом взгляде</div>
        <p>На нашем сайте конфликт: в <code>pricing.json</code>/FAQ написано, что скважина и СБО не входят в «Под ключ», а в <code>projects.json</code> они уже в цене. Клиент видит <strong>6,29 млн</strong> у Hartwood vs <strong>7,83 млн</strong> у нас — и уходит, не поняв, что разница в <strong>2,5 млн ₽ сетей и ремонта</strong>!</p>
      </div>
      <div class="card card--ok" style="padding:12px 15px;">
        <div class="kicker" style="color:var(--ok);">Как развернуть это в наш главный продающий козырь</div>
        <p>На каждой карточке показывать <strong>две честные цены</strong> («Тёплый контур от 57 тыс./м²» и «Заезжай и живи с сетями и ремонтом») + запустить PDF-лид-магнит <strong>«12 скрытых доплат в сметах на 2,3 млн ₽»</strong> и полку <strong>«Готовые дома с участком»</strong> из Авито.</p>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 7: СОЦСЕТИ, ВИДЕО И КОНВЕЙЕР ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(7, 'Соцсети, мессенджеры и видео', 'Где перегрев, где «голубые океаны» и как догнать лидеров за 6 месяцев')}
  <div class="body" style="gap:12px;">
    <div class="grid-2">
      <div class="card">
        <div class="kicker">Раскладка в медиаполе Твери</div>
        <table style="font-size:11px;margin-top:4px;">
          <thead><tr><th>Площадка</th><th>Лидеры Твери / ЦФО</th><th>Мы сейчас</th><th>Потенциал</th></tr></thead>
          <tbody>
            <tr><td><strong>ВКонтакте</strong></td><td>ТверьСтройка 10k+ · Hartwood 3,3k+</td><td>~1,4k подп.</td><td><span class="badge b-warn">Клипы + VK Ads</span></td></tr>
            <tr><td><strong>MAX</strong></td><td>Брусина (канал); 9 СК — личка; Hartwood — 0</td><td><strong>Mini App</strong> (нет канала)</td><td><span class="badge b-ok">Голубой океан</span></td></tr>
            <tr><td><strong>Дзен + Rutube</strong></td><td>Только Дачный Сезон (МО) · Тверь пуста</td><td>Нет</td><td><span class="badge b-ok">Голубой океан</span></td></tr>
            <tr><td><strong>YouTube</strong></td><td>ТверьСтройка · Оснотек · Глушаков</td><td>Нет</td><td><span class="badge b-muted">Зеркало Shorts</span></td></tr>
            <tr><td><strong>Карты Сторис</strong></td><td>Почти никто не ведёт системно</td><td><strong>3 ветки готовы</strong></td><td><span class="badge b-ok">Быстрый отрыв</span></td></tr>
          </tbody>
        </table>
      </div>

      <div class="card card--brand">
        <div class="kicker">6 форматов, продающих доверие в ИЖС 2026–2027</div>
        <ul style="margin-top:4px;gap:5px;">
          <li><strong>Инструментальный контроль в кадре:</strong> влагомер доски + тепловизор/аэродверь — снимает страх щелей за 40 сек.</li>
          <li><strong>Скрытые работы до зашивки:</strong> пароизоляция, стяжка 70 мм, контуры ТП, котельные (у нас уже есть фото в <code>cases.json</code>!).</li>
          <li><strong>Честный рум-тур со сметой с сетями:</strong> без «цены в личку».</li>
          <li><strong>Лицо прораба/руководителя в кадре:</strong> ответ ТверьСтройке.</li>
          <li><strong>Визит к жильцам после 1-й зимы</strong> с квитанциями за отопление.</li>
          <li><strong>Сериал «Дом от свай до ключей»</strong> + приглашение на показ в сб–вс.</li>
        </ul>
      </div>
    </div>

    <!-- Конвейер переупаковки 1 -> 12 -->
    <div class="card card--gold" style="padding:12px 16px;">
      <div class="kicker">Экономный продакшн-конвейер: 1 выезд на стройку в неделю (2 часа) → 12 единиц контента на 6 площадок</div>
      <div style="display:grid;grid-template-columns:1.15fr repeat(6, 1fr);gap:8px;margin-top:8px;align-items:stretch;">
        <div style="background:var(--dark);color:#fff;border-radius:7px;padding:9px 10px;font-size:11px;">
          <div style="color:var(--gold-light);font-weight:800;margin-bottom:4px;">СЪЁМКА (2 ч)</div>
          1 рум-тур 16:9<br>3 узла 9:16<br>15–20 фото<br>1 кружок MAX
        </div>
        <div style="background:#fff;border:1px solid var(--line);border-radius:7px;padding:8px 9px;font-size:11px;">
          <strong style="color:var(--brand);">1. VK Клипы</strong><br>3 вертикали 9:16 (900×1400) + карусель «Чертёж»
        </div>
        <div style="background:#fff;border:1px solid var(--line);border-radius:7px;padding:8px 9px;font-size:11px;">
          <strong style="color:var(--brand);">2. MAX-канал</strong><br>Кружок со стройки + 2 разбора → кнопка <strong>/max-app/</strong>
        </div>
        <div style="background:#fff;border:1px solid var(--line);border-radius:7px;padding:8px 9px;font-size:11px;">
          <strong style="color:var(--brand);">3. Дзен</strong><br>1 SEO-статья 3,5k зн. с фото + 3 ролика (UTM)
        </div>
        <div style="background:#fff;border:1px solid var(--line);border-radius:7px;padding:8px 9px;font-size:11px;">
          <strong style="color:var(--brand);">4. Rutube</strong><br>1 рум-тур 6 мин под поиск Яндекса + 3 Shorts
        </div>
        <div style="background:#fff;border:1px solid var(--line);border-radius:7px;padding:8px 9px;font-size:11px;">
          <strong style="color:var(--brand);">5. YouTube</strong><br>Зеркало рум-тура + 3 Shorts (траст для МО/AI)
        </div>
        <div style="background:#fff;border:1px solid var(--line);border-radius:7px;padding:8px 9px;font-size:11px;">
          <strong style="color:var(--brand);">6. Карты Сторис</strong><br>1 ветка (5–6 сл.) через <code>gen-story.sh</code>
        </div>
      </div>
    </div>

    <div class="grid-3">
      <div class="card" style="padding:10px 14px;">
        <p><strong>Быстрый старт за 0 ₽ (неделя 1):</strong> перемонтировать 5 готовых вертикалей из <code>videos.json</code> + выложить ещё 4 ветки Сторис Карт.</p>
      </div>
      <div class="card" style="padding:10px 14px;">
        <p><strong>Обход Hartwood в ВК за 6 мес.:</strong> 3 клипа/нед + VK Ads (30–40 тыс. ₽/мес на подписчиков Hartwood/Оснотека/КП) → <strong>3 500–4 200 подп.</strong></p>
      </div>
      <div class="card" style="padding:10px 14px;">
        <p><strong>Гео-перехват в посёлках:</strong> клипы с геотегами Неготино, Колесниково, Олбово, Гришкино, Поддубья бьют прямо в соседей Hartwood.</p>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 8: SEO, КАРТЫ И GEO / ИИ-ПОИСК ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(8, 'Органический поиск, Карты и ИИ', 'SEO, выход на 4.8+ в Яндекс Картах и захват GEO / ИИ-поиска Твери')}
  <div class="body" style="gap:14px;">
    <div class="grid-3" style="flex:1;">
      <div class="card">
        <div class="kicker">1 · Техническое и коммерческое SEO</div>
        <h3>Обходим Tilda Hartwood и догоняем каталоги</h3>
        <ul style="margin-top:6px;gap:6px;">
          <li><strong>301-редирект <code>karkascomfort.ru → каркаскомфорт.рф</code></strong> — закрываем раздвоение бренда.</li>
          <li><strong>Единый NAP:</strong> зафиксировать офис (31 или 37), тел. и почту на всех площадках.</li>
          <li><strong>7 статических SEO-хабов каталога</strong> (<code>/odnoetazhnye/</code>, <code>/barnhaus/</code>, <code>/s-terrasoj/</code>, <code>/do-100-m2/</code>, <code>/100-150-m2/</code>, <code>/dlya-pmzh/</code>, <code>/pod-ipoteku-eskrou/</code>).</li>
          <li><strong>Расширить каталог с 8 до 16–20 проектов</strong> (добавить компакт 45–60 м², барны, 1,5/2 этажа).</li>
          <li><strong>Гео-кластер №2:</strong> <strong>Калининский округ</strong> (деревни битвы с Hartwood!), <strong>Завидово</strong>, В. Волочёк, Талдом/Истра.</li>
          <li>Подключить <strong>GSC</strong> и <strong>Bing Webmaster</strong> (индекс для ChatGPT).</li>
        </ul>
      </div>

      <div class="card card--gold">
        <div class="kicker">2 · Яндекс Карты (4.3 → 4.7–4.8+) и Агрегаторы</div>
        <h3>Математика «Хорошего места»</h3>
        <p style="margin-bottom:8px;">Сейчас ~30 оценок и <strong>4.3</strong> (3–4 старых негатива обвалили средний балл). Для <strong>4.7+</strong> и попадания в топ-3 гео-колдунщика нужно <strong>35–40 свежих реальных «пятёрок»</strong> за 3–5 мес. (плавно, 2–3/нед).</p>
        <ul style="gap:5px;">
          <li><strong>2 точки сбора:</strong> после сдачи коробки (пик эмоций) + QR на папке договора при сдаче ключей + мягкий обзвон сданных 2023–2026 гг.</li>
          <li><strong>Упаковка Яндекс Бизнеса:</strong> загрузить 8 проектов в «Товары», публиковать 2 Сторис/мес., сменить URL на <code>каркаскомфорт.рф</code>.</li>
          <li><strong>ЕИСЖС <code>строим.дом.рф</code> (ID 4155):</strong> обновить проекты, доподключить эскроу <strong>Сбера</strong> (как у Hartwood).</li>
          <li><strong>Пустая ниша:</strong> занять каталог <strong>Лесстрой</strong> в Твери (0 лидеров из нашей выборки!).</li>
        </ul>
      </div>

      <div class="card card--ok">
        <div class="kicker" style="color:var(--ok);">3 · GEO / ИИ-поиск (Окно свободно!)</div>
        <h3>Стать #1 в Яндекс Нейро, ChatGPT и Perplexity</h3>
        <p style="margin-bottom:8px;">Тест ИИ-ответов показал: <strong>ни мы, ни Hartwood ещё не закрепились в шорт-листе ИИ по Твери</strong>. Первыми заберём статус эталона:</p>
        <ul style="gap:5px;">
          <li><strong>Машиночитаемый слой (0 конкурентов!):</strong> выложить <code>/llms.txt</code> (паспорт ООО, ИНН, ID 4155, цены, гео) и <code>/pricing.md</code>.</li>
          <li><strong>Entity Graph:</strong> расширить <code>GeneralContractor.sameAs</code> (Карты, 2ГИС, ЕИСЖС, Домклик, ВК, MAX, Zoon) + <code>taxID</code>.</li>
          <li><strong>Обновить топ-15 из 40 статей:</strong> прямой ответ 40–60 слов вверху, таблицы смет, ссылки на СП 31-105 / ФЗ-186, живой автор-инженер (<code>Person</code>).</li>
          <li><strong>Внешний консенсус (6,5× к рекомендациям):</strong> Карты ≥ 4.7 + статьи в Дзене и VC.ru + 2–3 комментария в СМИ Твери (<code>tverigrad.ru</code>, <code>afanasy.biz</code>).</li>
        </ul>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 9: ПЛАТНЫЙ ТРАФИК И ЭКОНОМИКА ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(9, 'Перформанс-маркетинг и MarTech', 'Экономика каналов, перехват трафика у Hartwood и апгрейд стека')}
  <div class="body" style="gap:12px;">
    <table>
      <thead>
        <tr>
          <th style="width:27%;">Канал / Связка</th>
          <th style="width:11%;">CPC</th>
          <th style="width:10%;">CR в лид</th>
          <th style="width:13%;">CPL (все)</th>
          <th style="width:13%;">CPQL (квал.)</th>
          <th style="width:26%;">Главный удар по конкурентам</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Директ Поиск — Тверь и ТО</strong></td>
          <td>65–140 ₽</td>
          <td>2,5–3,8 %</td>
          <td>2 200–4 500 ₽</td>
          <td>4 000–7 500 ₽</td>
          <td>Ведём на 8 <code>/geo/*</code> и проекты (у Hartwood 0 гео)</td>
        </tr>
        <tr>
          <td><strong>Директ Поиск — Север МО</strong></td>
          <td>130–280 ₽</td>
          <td>2,2–3,2 %</td>
          <td>4 500–8 500 ₽</td>
          <td>8 500–15 000 ₽</td>
          <td>Отдельная РК на Клин/Дмитров/Дубну (чек 8–12 млн)</td>
        </tr>
        <tr class="row-me">
          <td><strong>Директ Товарная РК (YML-фид 14 офферов)</strong></td>
          <td>22–55 ₽</td>
          <td>1,8–3,0 %</td>
          <td><strong>1 500–2 800 ₽</strong></td>
          <td>3 800–6 500 ₽</td>
          <td>Готовый фид с чистыми фото — 0 аналогов в Твери</td>
        </tr>
        <tr class="row-me">
          <td><strong>Директ (MAX + РСЯ) → /go-max/ и /max-app/</strong></td>
          <td>18–45 ₽</td>
          <td>3,0–5,5 %</td>
          <td><strong>1 100–2 200 ₽</strong></td>
          <td>2 800–5 200 ₽</td>
          <td>24/7 расчёт + автоответ в чат MAX + 0 % потерь</td>
        </tr>
        <tr class="row-me">
          <td><strong>Avito Ads (even, cap 3–4, перехват + ретаргет)</strong></td>
          <td>15–35 ₽</td>
          <td>1,8–4,0 %</td>
          <td><strong>1 200–2 400 ₽</strong></td>
          <td>3 000–5 800 ₽</td>
          <td>Факт 1 376 ₽! Монополия пикселя 5460529 + «Избранное»</td>
        </tr>
        <tr>
          <td><strong>Авито Про (витрина 18–24 карточек)</strong></td>
          <td>—</td>
          <td>—</td>
          <td>600–1 500 ₽</td>
          <td>2 200–5 500 ₽</td>
          <td>Шаблон «Чертёж» + автоответчик 15 сек + CRM</td>
        </tr>
        <tr>
          <td><strong>VK Реклама (ретаргет + ключи + полигоны КП)</strong></td>
          <td>15–35 ₽</td>
          <td>2,5–4,5 %</td>
          <td>900–1 900 ₽</td>
          <td>3 200–6 000 ₽</td>
          <td>Подписчики Hartwood/Оснотека/ТверьСтройки</td>
        </tr>
      </tbody>
    </table>

    <div class="grid-3" style="flex:1;">
      <div class="card card--dark">
        <div class="kicker">Целевая юнит-экономика (чек ~6,8 млн ₽)</div>
        <p style="font-size:13px;line-height:1.5;margin-top:4px;">
          <strong>28–33 лида</strong> → 14–16 MQL (50 %) → 4–5 выездов (28 %) → <strong style="color:var(--gold-light);">1 договор (25 %)</strong>.<br><br>
          Целевой <strong>CAC: 90 000 – 130 000 ₽</strong><br>
          <strong>ДРР: 1,3 – 2,0 %</strong> (при норме ИЖС до 3 %).
        </p>
      </div>

      <div class="card card--gold">
        <div class="kicker">Окно сезонности: Январь–Февраль 2027</div>
        <ul style="margin-top:4px;">
          <li><strong>2–10 янв:</strong> ставки РСЯ/Авито/VK ниже на 25–35 % — собираем дешёвые базы ретаргетинга и расчёты в MAX Mini App.</li>
          <li><strong>15 янв – 28 фев:</strong> офферы <em>«Фиксация цены на весну 2027»</em> и <em>«Зимняя сборка по промёрзшему подъезду»</em> (до весеннего +50 % CPC).</li>
        </ul>
      </div>

      <div class="card">
        <div class="kicker">MarTech-апгрейд (приоритет внедрения)</div>
        <ul style="margin-top:4px;">
          <li><strong>P0 (1 час, 0 ₽):</strong> установить <strong>VK Pixel</strong> (Top.Mail.Ru) + подключить <code>maxBot</code>.</li>
          <li><strong>P0 (3 часа, 0 ₽):</strong> добавить в квиз 2 вопроса квалификации (Участок + Оплата/Эскроу) без Email!</li>
          <li><strong>P1 (5–7 тыс./мес):</strong> <strong>Коллтрекинг</strong> (Callibri/UIS/Calltouch) с <code>call_qualified</code> в Метрику.</li>
          <li><strong>P1:</strong> чаты Авито Про → CRM + <code>?export=metrika</code>.</li>
        </ul>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

<!-- ==================== СЛАЙД 10: ДОРОЖНАЯ КАРТА + РЕШЕНИЯ ==================== -->
<section class="slide">
  <div class="corner c-tl"></div><div class="corner c-tr"></div><div class="corner c-bl"></div><div class="corner c-br"></div>
  ${slideHeader(10, 'План действий Q1–Q2 2027', 'Мастер-дорожная карта выхода в ТОП-3 Твери и севера МО')}
  <div class="body" style="justify-content:space-between;gap:12px;">
    <div class="grid-3" style="flex:1;">
      <div class="card card--ok" style="display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="badge b-brand">ЭТАП 1 · НЕДЕЛИ 1–2</span>
          <span style="font-size:11px;font-weight:700;color:var(--ok);">Quick Wins</span>
        </div>
        <h3>Закрываем утечки и включаем козыри</h3>
        <ul style="margin-top:6px;gap:5px;">
          <li><strong>301-редирект</strong> <code>karkascomfort.ru → каркаскомфорт.рф</code> + единый NAP (офис 31/37).</li>
          <li>Вынести на сайт <strong>Эскроу ДОМ.РФ (ID 4155) + Домклик + ООО</strong> (по ФЗ-38).</li>
          <li>Починить цены: <strong>2 честные цены</strong> («Контур» vs «С сетями и ремонтом») на каждой карточке.</li>
          <li>Вернуть <strong>8–12 реальных отзывов</strong> на сайт + запустить сбор на Картах и выложить 3 Сторис.</li>
          <li>Установить <strong>VK Pixel</strong>, <code>/llms.txt</code>, <code>/pricing.md</code>, GSC, <code>maxBot</code> + открыть <strong>MAX-канал</strong>.</li>
          <li>Перемонтировать 5 роликов <code>videos.json</code> в 8–10 клипов.</li>
        </ul>
      </div>

      <div class="card card--gold" style="display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="badge b-gold">ЭТАП 2 · МЕСЯЦЫ 1–2</span>
          <span style="font-size:11px;font-weight:700;color:var(--warn);">Обходим Hartwood</span>
        </div>
        <h3>Трафик, продукт и 6-площадочный конвейер</h3>
        <ul style="margin-top:6px;gap:5px;">
          <li><strong>Яндекс Директ:</strong> Поиск ТО/МО (на 8 <code>/geo/*</code>) + Товарная РК (YML-фид) + MAX/РСЯ → <code>/go-max/</code>.</li>
          <li><strong>Avito Ads (even, cap 3–4):</strong> Click-in на подряд + перехват участков + <strong>ретаргет 5460529 и «Избранное»</strong>.</li>
          <li><strong>VK Ads</strong> (30–40 тыс./мес) на ретаргет и базы конкурентов + <strong>Коллтрекинг</strong>.</li>
          <li>Полка <strong>«Готовые дома с участком»</strong> + <strong>«Открытая стройка в сб–вс»</strong> + PDF-лид-магнит.</li>
          <li><strong>7 SEO-хабов каталога</strong> + 4 гео (<strong>Калининский округ, Завидово</strong>) + Лесстрой + Сбер эскроу.</li>
          <li>Внедрить <strong>тепловизор/аэродверь</strong> + 3 видеоотзыва жильцов + конвейер 1 выезд/нед.</li>
        </ul>
      </div>

      <div class="card" style="display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="badge" style="background:var(--dark);color:#fff;">ЭТАП 3 · МЕСЯЦЫ 3–6</span>
          <span style="font-size:11px;font-weight:700;color:var(--muted);">Лидерство 2027</span>
        </div>
        <h3>Системное доминирование в регионе</h3>
        <ul style="margin-top:6px;gap:5px;">
          <li><strong>16–20 проектов в 4 линейках</strong> (<code>Компакт</code>, <code>Комфорт</code>, <code>Барн</code>, <code>Простор</code> — уход от фамилий).</li>
          <li>Каталог <strong>«Участок + Дом под ключ»</strong> с брокерами Калининского и Конаковского р-нов.</li>
          <li>Опция <strong>«Заводская окраска фасада в цеху»</strong> (закрываем последний козырь Hartwood).</li>
          <li><strong>Яндекс Карты 4.7–4.8+</strong> (65–80 оценок, «Хорошее место») + <strong>GEO #1</strong> (Дзен, VC, СМИ Твери).</li>
          <li>Серия <strong>«Дом после 1–2 зим с квитанциями»</strong> (Rutube, VK, YT).</li>
          <li><strong>Цель к лету 2027:</strong> ВК 3,5–4,2k+, MAX 1,2k+, <strong>40–70 квал. лидов/мес</strong>, ДРР ≤ 2 %.</li>
        </ul>
      </div>
    </div>

    <div class="card card--dark" style="padding:11px 16px;">
      <div style="display:flex;align-items:center;gap:14px;">
        <span class="badge b-gold" style="white-space:nowrap;">5 РЕШЕНИЙ СОБСТВЕННИКА ДЛЯ СТАРТА</span>
        <p style="font-size:11.8px;color:#DCE2DC;line-height:1.38;">
          <strong>1)</strong> Подтвердить вывод <strong>эскроу ДОМ.РФ (ID 4155) + Домклик</strong> на сайт;
          <strong>2)</strong> Уточнить офис (<strong>31</strong> или <strong>37</strong>) и доступ к <code>karkascomfort.ru</code> (301);
          <strong>3)</strong> Утвердить 2 цены на карточках + полку «Дома с участком»;
          <strong>4)</strong> Согласовать тепловизор/аэродверь и перенос реальных отзывов;
          <strong>5)</strong> Передать <code>@username</code> бота MAX для <code>site.json</code>.
        </p>
      </div>
    </div>
  </div>
  ${slideFooter()}
</section>

</body>
</html>`;

(async () => {
  fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: 'networkidle' });

  // Check for overflow on every slide
  const audit = await page.evaluate(() => {
    return [...document.querySelectorAll('.slide')].map((el, i) => ({
      slide: i + 1,
      scrollH: el.scrollHeight,
      clientH: el.clientHeight,
      overflowY: el.scrollHeight > el.clientHeight + 2,
      overflowX: el.scrollWidth > el.clientWidth + 2,
    }));
  });

  await page.pdf({
    path: OUT_PDF,
    width: '1280px',
    height: '720px',
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });

  if (sheetOut) {
    const slides = await page.locator('.slide').all();
    const shots = [];
    for (const s of slides) {
      shots.push((await s.screenshot({ type: 'jpeg', quality: 86 })).toString('base64'));
    }
    const sp = await browser.newPage({ viewport: { width: 1320, height: 1920 } });
    await sp.setContent(`<!doctype html><html><body style="margin:0;background:#111;padding:14px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${shots.map((b, i) => `<img src="data:image/jpeg;base64,${b}" style="width:100%;display:block;border:1px solid #333;border-radius:6px;">`).join('')}
      </div></body></html>`);
    await sp.screenshot({ path: sheetOut, type: 'jpeg', quality: 86, fullPage: true });
  }

  await browser.close();
  const sz = (fs.statSync(OUT_PDF).size / 1024).toFixed(1);
  console.log(JSON.stringify({ pdf: OUT_PDF, sizeKB: sz, sheet: sheetOut || null, audit }, null, 2));
})();
