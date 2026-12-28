#!/usr/bin/env node
/**
 * Генератор лёгкой горизонтальной презентации v2.0 (16:9, 14 слайдов) для показа на компьютере
 * «Анализ конкурентов v2 (28 компаний): каркасные, модульные и загородные дома в Твери и области»
 * Принцип: 1 слайд = 1 мысль, крупные шрифты (15–44 px), много воздуха, наглядные графики, простой язык.
 *
 * Запуск:
 *   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
 *   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
 *   node tools/gen-competitor-report-pdf-v2.mjs [--sheet /tmp/competitors-v2-slides-qa.jpg]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PDF = path.join(ROOT, 'docs', 'competitors', 'competitor-analysis-tver-2026-12-v2.pdf');
const FONT_WOFF2 = path.join(ROOT, 'assets', 'fonts', 'onest-wght.woff2');
const FAVICON_SVG = path.join(ROOT, 'assets', 'img', 'favicon.svg');

const fontB64 = fs.readFileSync(FONT_WOFF2).toString('base64');
const logoB64 = fs.existsSync(FAVICON_SVG) ? fs.readFileSync(FAVICON_SVG).toString('base64') : '';

const sheetIdx = process.argv.indexOf('--sheet');
const sheetOut = sheetIdx !== -1 ? process.argv[sheetIdx + 1] : '';

const TOTAL = 14;

function topbar(num, label, title, dark = false) {
  return `
  <div class="tb ${dark ? 'tb--dark' : ''}">
    <div class="tb-row">
      <div class="tb-tag"><span>${label}</span></div>
      <div class="tb-num">${String(num).padStart(2, '0')} / ${TOTAL}</div>
    </div>
    <h2>${title}</h2>
  </div>`;
}

function bottombar(dark = false) {
  return `
  <div class="bb ${dark ? 'bb--dark' : ''}">
    <span>Каркас Комфорт · Анализ рынка v2.0 (28 компаний)</span>
    <span>Декабрь 2026</span>
  </div>`;
}

const okDot = '<span class="dot dot--ok">✓</span>';
const noDot = '<span class="dot dot--no">–</span>';
const warnDot = '<span class="dot dot--warn">!</span>';

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Анализ конкурентов v2 (28 компаний) — Каркас Комфорт</title>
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
    --brand-soft: #E9F3EC;
    --gold: #C78A2B;
    --gold-light: #E7B557;
    --gold-soft: #FBF4E5;
    --dark: #151916;
    --dark-card: #1F2521;
    --paper: #F6F7F4;
    --white: #FFFFFF;
    --ink: #161A17;
    --ink2: #3A433D;
    --muted: #68726A;
    --line: #D5DCD4;
    --line-soft: #E8ECE7;
    --ok: #1D6E42;
    --ok-soft: #E6F5EC;
    --bad: #B83333;
    --bad-soft: #FCEEEE;
    --warn: #A36811;
    --warn-soft: #FEF3DD;
    --blue: #2B5D7C;
    --blue-soft: #EBF2F7;
  }
  body {
    font-family: 'Onest', -apple-system, BlinkMacSystemFont, sans-serif;
    background: #111;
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
    background: var(--paper);
    padding: 40px 56px 54px;
    display: flex;
    flex-direction: column;
  }
  .slide--dark {
    background: var(--dark);
    color: #F5F6F2;
  }

  .tb { margin-bottom: 22px; }
  .tb-row { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-bottom: 9px; }
  .tb-tag { display: flex; align-items: center; gap: 10px; flex: 1; font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--brand); }
  .tb-tag::before { content: ''; width: 9px; height: 9px; border-radius: 50%; background: var(--gold); }
  .tb-tag::after { content: ''; height: 1px; flex: 1; background: var(--line); }
  .tb--dark .tb-tag { color: var(--gold-light); }
  .tb--dark .tb-tag::after { background: rgba(255,255,255,.14); }
  .tb-num { font-size: 13px; font-weight: 700; color: var(--muted); letter-spacing: .04em; }
  .tb--dark .tb-num { color: #95A096; }
  .tb h2 { font-size: 33px; font-weight: 800; line-height: 1.14; letter-spacing: -.022em; color: var(--ink); }
  .tb--dark h2 { color: #fff; }

  .bb {
    position: absolute; left: 56px; right: 56px; bottom: 18px;
    display: flex; justify-content: space-between; font-size: 12px; color: var(--muted);
    border-top: 1px solid var(--line-soft); padding-top: 8px;
  }
  .bb--dark { color: #8B968D; border-top-color: rgba(255,255,255,.12); }

  .main { flex: 1; display: flex; flex-direction: column; justify-content: center; min-height: 0; }
  .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .g3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 18px; }
  .g4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; }

  .card {
    background: var(--white); border: 1px solid var(--line); border-radius: 16px; padding: 22px 24px;
  }
  .card--dark { background: var(--dark-card); border-color: rgba(255,255,255,.12); color: #F2F4F0; }
  .card--brand { background: var(--brand); border-color: var(--brand-deep); color: #F5F7F4; }
  .card--gold { background: var(--gold-soft); border-color: #E7CB94; }
  .card--ok { background: var(--ok-soft); border-color: #B6DEC6; }
  .card--bad { background: var(--bad-soft); border-color: #EBBDBD; }
  .card--blue { background: var(--blue-soft); border-color: #BDD3E3; }

  .kicker { font-size: 12.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: var(--gold); margin-bottom: 9px; }
  .card h3 { font-size: 20px; font-weight: 800; line-height: 1.22; margin-bottom: 9px; color: var(--ink); }
  .card--dark h3, .card--brand h3 { color: #fff; }
  p { font-size: 15.5px; line-height: 1.46; color: var(--ink2); }
  .card--dark p, .card--brand p { color: #D7DFD8; }
  strong { color: var(--ink); }
  .card--dark strong, .card--brand strong { color: #fff; }

  ul.pts { list-style: none; display: grid; gap: 11px; }
  ul.pts li { position: relative; padding-left: 24px; font-size: 15.5px; line-height: 1.38; color: var(--ink2); }
  ul.pts li::before { content: '•'; position: absolute; left: 4px; top: 0; font-size: 17px; color: var(--gold); font-weight: 800; }
  ul.pts--ok li::before { content: '✓'; left: 0; color: var(--ok); }
  ul.pts--bad li::before { content: '✕'; left: 1px; color: var(--bad); font-size: 14px; top: 2px; }
  .card--brand ul.pts li, .card--dark ul.pts li { color: #DFE6E0; }
  .card--brand ul.pts--ok li::before { color: var(--gold-light); }

  .bars { display: grid; gap: 12px; }
  .bar-row { display: grid; grid-template-columns: 225px 1fr 68px; align-items: center; gap: 12px; font-size: 15px; }
  .bar-name { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bar-track { height: 22px; background: #EAECE7; border-radius: 7px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 7px; background: #8B988F; }
  .bar-fill--me { background: var(--brand); }
  .bar-fill--hw { background: var(--gold); }
  .bar-fill--top { background: var(--blue); }
  .bar-fill--mod { background: #6D5B97; }
  .bar-val { font-weight: 800; text-align: right; font-size: 16px; }

  table { width: 100%; border-collapse: collapse; background: var(--white); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
  th { background: var(--dark); color: #fff; font-size: 13.5px; font-weight: 700; padding: 12px 12px; text-align: center; }
  th:first-child { text-align: left; padding-left: 16px; }
  td { padding: 10px 12px; border-top: 1px solid var(--line-soft); font-size: 14.5px; text-align: center; }
  td:first-child { text-align: left; padding-left: 16px; }
  tr.tr-me td { background: var(--brand-soft); font-weight: 700; }
  tr.tr-hw td { background: var(--gold-soft); }
  tr.tr-new td { background: #F7F5FC; }

  .dot {
    display: inline-flex; align-items: center; justify-content: center;
    width: 28px; height: 28px; border-radius: 50%; font-size: 14.5px; font-weight: 800;
  }
  .dot--ok { background: var(--ok-soft); color: var(--ok); }
  .dot--no { background: var(--bad-soft); color: var(--bad); }
  .dot--warn { background: var(--warn-soft); color: var(--warn); }

  .pill { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12.5px; font-weight: 700; }
  .pill--gold { background: var(--gold); color: #151916; }
  .pill--brand { background: var(--brand); color: #fff; }
  .pill--ok { background: var(--ok-soft); color: var(--ok); }
  .pill--muted { background: #E9ECE7; color: var(--muted); }
  .pill--new { background: #EAE4F7; color: #563D8A; }

  .big-n { font-size: 40px; font-weight: 800; line-height: 1.05; letter-spacing: -.03em; color: var(--gold-light); }
  .big-l { font-size: 14.5px; color: #C5CEC6; margin-top: 6px; line-height: 1.35; }
</style>
</head>
<body>

<!-- ==================== СЛАЙД 1: ТИТУЛЬНЫЙ ==================== -->
<section class="slide slide--dark" style="justify-content:space-between;padding:50px 62px 54px;">
  <div style="display:flex;align-items:center;justify-content:space-between;">
    <div style="display:flex;align-items:center;gap:14px;">
      ${logoB64 ? `<img src="data:image/svg+xml;base64,${logoB64}" style="width:42px;height:42px;border-radius:10px;background:#fff;padding:5px;">` : ''}
      <div>
        <div style="font-size:17px;font-weight:800;letter-spacing:.04em;">КАРКАС КОМФОРТ</div>
        <div style="font-size:13px;color:#9BA59C;">каркаскомфорт.рф · Тверь, область и север МО</div>
      </div>
    </div>
    <span class="pill pill--gold" style="font-size:13.5px;padding:6px 16px;">Версия 2.0 · Декабрь 2026</span>
  </div>

  <div style="max-width:980px;">
    <h1 style="font-size:52px;font-weight:800;line-height:1.08;letter-spacing:-.028em;margin-bottom:18px;">
      Полный разбор рынка Твери:<br><span style="color:var(--gold-light);">28 конкурентов и план выхода в ТОП-3</span>
    </h1>
    <p style="font-size:20px;line-height:1.45;color:#C4CCC4;max-width:860px;">
      Обновлённая версия с учётом <strong style="color:#fff;">10 новых локальных игроков</strong>: тверские каркасные СК, кластер модульных цехов <strong style="color:#fff;">4.9–5.0</strong>, СИП-подрядчики и межрегиональные сети.
    </p>
  </div>

  <div class="g3">
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">28</div>
      <div class="big-l">компаний Твери, области и севера МО разобрано</div>
    </div>
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">2 фронта</div>
      <div class="big-l">Hartwood в ПМЖ + модульные цеха (Woodnext, SP House) в 50–90 м²</div>
    </div>
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">1 из 28</div>
      <div class="big-l">только у нас есть пиксель Авито и MAX Mini App 2.5</div>
    </div>
  </div>
</section>

<!-- ==================== СЛАЙД 2: 4 ГЛАВНЫХ ВЫВОДА ==================== -->
<section class="slide">
  ${topbar(2, 'Главное за 30 секунд', 'Четыре вывода после расширения анализа до 28 компаний')}
  <div class="main">
    <div class="g2" style="gap:20px;">
      <div class="card card--bad" style="padding:26px 28px;">
        <div class="kicker" style="color:var(--bad);">01 · Прячем главный козырь</div>
        <h3>Эскроу ДОМ.РФ есть, но скрыт</h3>
        <p>Мы с 2024 года в реестре <strong>строим.дом.рф (ID 4155)</strong> и на Домклик. На сайте об этом ни слова — ипотечных клиентов забирают Hartwood, Оснотек и Карсикко.</p>
      </div>
      <div class="card card--gold" style="padding:26px 28px;">
        <div class="kicker">02 · Обманчивая цена Hartwood</div>
        <h3>Их дом дороже нашего «до заезда»</h3>
        <p>Их <strong>6,29 млн ₽</strong> — коробка без сетей и ремонта (итог <strong>8,5–9,5 млн</strong>). Наш дом за <strong>7,83 млн ₽</strong> уже со скважиной, СБО, стяжкой 70 мм и ремонтом.</p>
      </div>
      <div class="card card--blue" style="padding:26px 28px;">
        <div class="kicker" style="color:var(--blue);">03 · Новая угроза в Твери (v2)</div>
        <h3>Выросли модульные цеха с Картами 4.9–5.0</h3>
        <p><strong>Woodnext</strong> (Заволжский), <strong>SP House</strong> и <strong>Бейсвуд</strong> бьют скоростью и рейтингом в сегменте 50–90 м². Нужна чёткая отстройка «капитальный ПМЖ vs модуль».</p>
      </div>
      <div class="card card--ok" style="padding:26px 28px;">
        <div class="kicker" style="color:var(--ok);">04 · Монопольные козыри (1 из 28)</div>
        <h3>Есть то, чего нет ни у кого из 28 СК</h3>
        <p>Только у нас стоят <strong>пиксель Авито</strong> и готовый <strong>MAX Mini App 2.5</strong> с досье домов, автоподстановкой телефона и переходом в личку MAX.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 3: КАРТА РЫНКА — 4 ГРУППЫ (28 КОМПАНИЙ) ==================== -->
<section class="slide">
  ${topbar(3, 'Картина рынка · 28 компаний', 'Четыре группы конкурентов в Твери, области и на севере МО')}
  <div class="main">
    <div class="g4" style="align-items:stretch;">
      <div class="card card--gold" style="padding:20px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker">1 · Каркас Тверь (9)</div>
          <h3 style="font-size:18px;">Прямые соперники</h3>
          <ul class="pts" style="margin-top:12px;gap:9px;">
            <li style="font-size:14px;"><strong>Hartwood</strong> — №1, те же деревни, эскроу, аэродверь.</li>
            <li style="font-size:14px;"><strong>Гарант Строй 69</strong> — Карты 4.9, экскурсии.</li>
            <li style="font-size:14px;"><strong>Идеальный дом</strong> — 621 стр., но Карты 4.1.</li>
            <li style="font-size:14px;"><strong>СК «Лидер»</strong>, <strong>Тверские Дома</strong>, <strong>Строим Тверь</strong>, <strong>ТГВ-Строй</strong> <span class="pill pill--new" style="padding:1px 6px;font-size:10.5px;">v2</span></li>
            <li style="font-size:14px;"><strong>Смирнов / Глушаков</strong> — поток.</li>
          </ul>
        </div>
      </div>

      <div class="card card--blue" style="padding:20px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker" style="color:var(--blue);">2 · Модули Тверь (4)</div>
          <h3 style="font-size:18px;">Новый кластер 50–90 м²</h3>
          <ul class="pts" style="margin-top:12px;gap:9px;">
            <li style="font-size:14px;"><strong>Woodnext</strong> (Заволжский) — Карты <strong>4.9–5.0</strong>, Домклик, Авито.</li>
            <li style="font-size:14px;"><strong>SP House</strong> (Индустриальная) — Карты <strong>4.9</strong>, цех.</li>
            <li style="font-size:14px;"><strong>Бейсвуд</strong> (Старицкое ш.) — Карты <strong>4.9</strong>.</li>
            <li style="font-size:14px;"><strong>ИзиМодуль</strong> — заводская готовность.</li>
          </ul>
        </div>
        <p style="font-size:13px;color:var(--blue);padding-top:10px;border-top:1px solid #BDD3E3;">Минус: габарит фуры 2,5 м, нет стяжки и эскроу ДОМ.РФ.</p>
      </div>

      <div class="card" style="padding:20px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker" style="color:var(--ink2);">3 · Камень и СИП (5)</div>
          <h3 style="font-size:18px;">Тот же чек 6–12 млн</h3>
          <ul class="pts" style="margin-top:12px;gap:9px;">
            <li style="font-size:14px;"><strong>Оснотек (5.0)</strong> — эталон доверия, эскроу, видео.</li>
            <li style="font-size:14px;"><strong>ТверьСтройка (4.9)</strong> — 10 000+ ВК, Calltouch.</li>
            <li style="font-size:14px;"><strong>СБ-Строй</strong> — 3 932 стр., MAX-бот.</li>
            <li style="font-size:14px;"><strong>Экопан-Тверь</strong> и <strong>СИП-Лидер</strong> <span class="pill pill--new" style="padding:1px 6px;font-size:10.5px;">v2</span> — СИП + аэродверь.</li>
          </ul>
        </div>
        <p style="font-size:13px;color:var(--muted);padding-top:10px;border-top:1px solid var(--line-soft);">Камень строится долго (6–12 мес.) и дороже.</p>
      </div>

      <div class="card" style="padding:20px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker" style="color:var(--muted);">4 · Москва / РФ (6+)</div>
          <h3 style="font-size:18px;">Конаково и Север МО</h3>
          <ul class="pts" style="margin-top:12px;gap:9px;">
            <li style="font-size:14px;"><strong>Дачный Сезон</strong> — Дзен, Rutube, выставка.</li>
            <li style="font-size:14px;"><strong>Брусина</strong> — MAX-канал, эскроу.</li>
            <li style="font-size:14px;"><strong>СК Домовёнок</strong> — Карты 4.8, эскроу.</li>
            <li style="font-size:14px;"><strong>Карсикко</strong>, <strong>Сканди ЭкоДом</strong>, <strong>Экодом.рф</strong>, <strong>Зимний Дом</strong> <span class="pill pill--new" style="padding:1px 6px;font-size:10.5px;">v2</span></li>
          </ul>
        </div>
        <p style="font-size:13px;color:var(--muted);padding-top:10px;border-top:1px solid var(--line-soft);">Нет офиса в Твери, выше цены и доплаты.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 4: РЕЙТИНГ КАРТ И ВК ==================== -->
<section class="slide">
  ${topbar(4, 'Наше место на рынке', 'Витрина доверия: Яндекс Карты (с учётом новых игроков) и ВК')}
  <div class="main" style="gap:18px;">
    <div class="g2" style="flex:1;align-items:stretch;">
      <div class="card" style="display:flex;flex-direction:column;justify-content:center;">
        <div class="kicker">Рейтинг на Яндекс Картах (Тверь)</div>
        <div class="bars" style="margin-top:10px;">
          <div class="bar-row"><div class="bar-name">Оснотек (газобетон)</div><div class="bar-track"><div class="bar-fill bar-fill--top" style="width:100%;"></div></div><div class="bar-val">5.0</div></div>
          <div class="bar-row"><div class="bar-name">Woodnext · Заволжский (v2)</div><div class="bar-track"><div class="bar-fill bar-fill--mod" style="width:99%;"></div></div><div class="bar-val">4.95</div></div>
          <div class="bar-row"><div class="bar-name">ТверьСтройка / Гарант 69</div><div class="bar-track"><div class="bar-fill bar-fill--top" style="width:98%;"></div></div><div class="bar-val">4.9</div></div>
          <div class="bar-row"><div class="bar-name">SP House / Бейсвуд (v2)</div><div class="bar-track"><div class="bar-fill bar-fill--mod" style="width:98%;"></div></div><div class="bar-val">4.9</div></div>
          <div class="bar-row"><div class="bar-name" style="color:var(--warn);font-weight:800;">Hartwood · СК Лидер</div><div class="bar-track"><div class="bar-fill bar-fill--hw" style="width:94%;"></div></div><div class="bar-val" style="color:var(--warn);">4.7</div></div>
          <div class="bar-row"><div class="bar-name" style="color:var(--brand);font-weight:800;">Каркас Комфорт (МЫ)</div><div class="bar-track"><div class="bar-fill bar-fill--me" style="width:86%;"></div></div><div class="bar-val" style="color:var(--bad);">4.3</div></div>
          <div class="bar-row"><div class="bar-name">Экопан / Идеальный дом</div><div class="bar-track"><div class="bar-fill" style="width:83%;"></div></div><div class="bar-val">4.2</div></div>
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;justify-content:center;">
        <div class="kicker">Подписчики ВКонтакте и отрыв по охвату</div>
        <div style="display:grid;gap:22px;margin-top:16px;">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:16.5px;margin-bottom:7px;"><strong>ТверьСтройка (камень)</strong><strong>10 000+</strong></div>
            <div class="bar-track" style="height:28px;"><div class="bar-fill bar-fill--top" style="width:100%;"></div></div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:16.5px;margin-bottom:7px;"><strong style="color:var(--warn);">Hartwood (каркас №1)</strong><strong style="color:var(--warn);">3 300+</strong></div>
            <div class="bar-track" style="height:28px;"><div class="bar-fill bar-fill--hw" style="width:36%;"></div></div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:16.5px;margin-bottom:7px;"><strong style="color:var(--brand);">Каркас Комфорт (мы)</strong><strong style="color:var(--brand);">1 400</strong></div>
            <div class="bar-track" style="height:28px;"><div class="bar-fill bar-fill--me" style="width:16%;"></div></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card card--brand" style="padding:16px 24px;">
      <p style="font-size:16px;"><strong style="color:var(--gold-light);">Вывод v2:</strong> на Картах уже <strong>6 местных компаний с оценкой 4.9–5.0</strong> (включая модульные цеха). Подъём наших Карт с <strong>4.3 до 4.7+</strong> и возврат реальных отзывов на сайт — задача №1 для роста конверсии.</p>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 5: HARTWOOD — ОДИН К ОДНОМУ ==================== -->
<section class="slide">
  ${topbar(5, 'Фронт №1 · hartwood.ru', 'Hartwood строит в тех же деревнях: в чём они сильны и где слабее')}
  <div class="main" style="gap:16px;">
    <p style="font-size:16.5px;color:var(--muted);">
      Прямое пересечение в Калининском районе: <strong>Неготино, Колесниково, Олбово, Башмаково, Мотавино, Заволжский</strong>.
    </p>

    <div class="g2" style="flex:1;">
      <div class="card card--gold" style="padding:26px 28px;">
        <div class="kicker">Чем Hartwood берёт клиентов сегодня</div>
        <h3>Сильная витрина доверия</h3>
        <ul class="pts" style="margin-top:14px;gap:14px;">
          <li><strong>Эскроу и брокер на 1-м экране:</strong> ДОМ.РФ + Сбер (ID 7713) и свой ипотечный специалист в штате.</li>
          <li><strong>Приборный контроль тепла:</strong> каждый дом проверяют <strong>аэродверью и тепловизором</strong>.</li>
          <li><strong>Свой покрасочный цех:</strong> красят доску маслом RENNER и отдельно продают её на Авито.</li>
          <li><strong>Выбор и отзывы:</strong> 21 проект в 4 сериях, рейтинг Карт <strong>4.7</strong> и <strong>3 300+</strong> подписчиков ВК.</li>
        </ul>
      </div>

      <div class="card card--ok" style="padding:26px 28px;">
        <div class="kicker" style="color:var(--ok);">Где «Каркас Комфорт» уже сильнее</div>
        <h3>Надёжность, график и технологии</h3>
        <ul class="pts pts--ok" style="margin-top:14px;gap:14px;">
          <li><strong>Действующее ООО (с 2020 г.)</strong> против <strong>ИП 2023 года</strong> у Hartwood (хотя пишут «>15 лет»).</li>
          <li><strong>Работаем без выходных (08:00–20:00)</strong> — офис Hartwood в субботу и воскресенье закрыт.</li>
          <li><strong>Сильный сайт и SEO:</strong> 78 стр., 40 статей, 8 городов — у них Тильда (46 стр., 0 статей и городов).</li>
          <li><strong>Свободные каналы:</strong> у Hartwood <strong>нет MAX</strong>, нет пикселей Авито и ВК, нет Дзена и Rutube.</li>
        </ul>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 6: ЧЕСТНОЕ СРАВНЕНИЕ ПО ДЕНЬГАМ ==================== -->
<section class="slide">
  ${topbar(6, 'Сравнение по деньгам', 'Почему дом Hartwood кажется дешевле, а до заезда выходит дороже')}
  <div class="main" style="gap:20px;">
    <div class="card" style="padding:24px 28px;">
      <div style="display:grid;gap:20px;">
        <div>
          <div style="display:flex;justify-content:space-between;font-size:17.5px;margin-bottom:8px;">
            <strong>Hartwood · Barn 103 м²</strong>
            <strong style="color:var(--bad);">Итог до заезда: 8,5 – 9,5 млн ₽</strong>
          </div>
          <div style="display:flex;height:44px;border-radius:10px;overflow:hidden;font-size:14.5px;font-weight:700;">
            <div style="width:65%;background:var(--gold);color:#161A17;display:flex;align-items:center;padding-left:16px;">
              На сайте: 6,29 млн ₽ (коробка + некрашеная вагонка)
            </div>
            <div style="width:35%;background:#D14343;color:#fff;display:flex;align-items:center;justify-content:center;">
              +2,2–3,2 млн ₽ сети, стяжка и ремонт
            </div>
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;font-size:17.5px;margin-bottom:8px;">
            <strong style="color:var(--brand);">Каркас Комфорт · Павлинов 105 м² (с сетями и ремонтом)</strong>
            <strong style="color:var(--ok);">Итог по договору: 7,83 млн ₽</strong>
          </div>
          <div style="display:flex;height:44px;border-radius:10px;overflow:hidden;font-size:14.5px;font-weight:700;">
            <div style="width:82%;background:var(--brand);color:#fff;display:flex;align-items:center;padding-left:16px;">
              7,83 млн ₽ — всё включено: скважина, СБО, тёплый пол по стяжке 70 мм и ремонт
            </div>
            <div style="width:18%;background:var(--ok-soft);color:var(--ok);display:flex;align-items:center;justify-content:center;border:1.5px dashed var(--ok);border-left:none;border-radius:0 10px 10px 0;">
              Выгода ~1–1,5 млн
            </div>
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;font-size:16.5px;margin-bottom:8px;">
            <strong>Каркас Комфорт · Тёплый контур 103 м² (коробка к коробке)</strong>
            <strong>~5,87 млн ₽ (Авито 104 м² — 4,89 млн)</strong>
          </div>
          <div style="display:flex;height:34px;border-radius:10px;overflow:hidden;font-size:14px;font-weight:700;">
            <div style="width:62%;background:#4E6B5A;color:#fff;display:flex;align-items:center;padding-left:16px;">
              От 57 000 ₽/м² — честная коробка без скрытых доплат
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="g3">
      <div class="card card--ok" style="padding:16px 20px;">
        <div class="kicker" style="color:var(--ok);">Пол и каркас крепче</div>
        <p style="font-size:14.5px;">У них: <strong>фанера 12 мм</strong> без стяжки и доска 45×140.<br>У нас: <strong>фанера 20 мм + стяжка 70 мм + тёплый пол</strong> и доска 45×145.</p>
      </div>
      <div class="card card--ok" style="padding:16px 20px;">
        <div class="kicker" style="color:var(--ok);">Все сети уже в смете</div>
        <p style="font-size:14.5px;">У них: воды, септика, котла и электрики в базе нет.<br>У нас: <strong>скважина, СБО, котёл 9 кВт, бойлер и электрика</strong> включены.</p>
      </div>
      <div class="card card--gold" style="padding:16px 20px;">
        <div class="kicker">Что поменять на сайте</div>
        <p style="font-size:14.5px;">Показать на каждой карточке <strong>сразу 2 цены рядом</strong>: «Тёплый контур» и «Заезжай и живи с сетями», чтобы выгода читалась за 3 секунды.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 7 (НОВЫЙ v2): МОДУЛЬНЫЕ ЦЕХА ТВЕРИ ==================== -->
<section class="slide">
  ${topbar(7, 'Фронт №2 · Новое в v2', 'Модульные цеха Твери (Woodnext, SP House, Бейсвуд): как мы их бьём')}
  <div class="main" style="gap:18px;">
    <div class="g2" style="flex:1;">
      <div class="card card--blue" style="padding:26px 28px;">
        <div class="kicker" style="color:var(--blue);">Чем модульные цеха берут клиентов (50–90 м²)</div>
        <h3>Скорость, цех и Карты 4.9–5.0</h3>
        <ul class="pts" style="margin-top:14px;gap:14px;">
          <li><strong>Woodnext (пос. Заволжский):</strong> рейтинг <strong>4.9–5.0</strong>, фото и видео сборки из тёплого цеха, сильная витрина на Авито и Домклик.</li>
          <li><strong>SP House и Бейсвуд:</strong> рейтинг <strong>4.9</strong>, аргумент «привезём готовый дом и соберём на участке за 2 дня».</li>
          <li><strong>ИзиМодуль:</strong> готовые решения для дач, глэмпингов и небольших семей.</li>
          <li><strong>Риск для нас:</strong> забирают клиентов с бюджетом 3,5–6 млн ₽, которые боятся «долгой стройки под дождём».</li>
        </ul>
      </div>

      <div class="card card--ok" style="padding:26px 28px;">
        <div class="kicker" style="color:var(--ok);">Почему наш каркасник ПМЖ выигрывает</div>
        <h3>Капитальный дом без габарита фуры</h3>
        <ul class="pts pts--ok" style="margin-top:14px;gap:14px;">
          <li><strong>Свободная планировка и второй свет:</strong> гостиные 23–33 м² — без жёсткой ширины модуля 2,5 м и межмодульных швов.</li>
          <li><strong>Монолитный комфорт пола:</strong> фанера 20 мм + <strong>стяжка 70 мм с водяным тёплым полом</strong> (нет «барабанного» шага и электроконвекторов).</li>
          <li><strong>Официальный эскроу ДОМ.РФ (ID 4155):</strong> у локальных модульных цехов его нет, а банки оценивают каркасник ИЖС выше.</li>
          <li><strong>Полноразмерные дома 85–152 м²:</strong> 3–4 спальни, гардеробные, отдельные котельные и широкие террасы под общей кровлей.</li>
        </ul>
      </div>
    </div>

    <div class="card card--dark" style="padding:16px 24px;">
      <p style="font-size:15.5px;"><strong style="color:var(--gold-light);">Действие:</strong> добавить на сайт, в Дзен и ВК Клипы спокойный инженерный разбор <strong>«Модульный дом vs Каркасный дом ПМЖ»</strong> + настроить ретаргет ВК на подписчиков Woodnext и SP House.</p>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 8: СВЕТОФОРНАЯ МАТРИЦА (28 КОМПАНИЙ) ==================== -->
<section class="slide">
  ${topbar(8, 'Сайты и инструменты · срез из 28 компаний', 'Сравнение ключевых игроков: наши монопольные преимущества')}
  <div class="main" style="gap:14px;">
    <table>
      <thead>
        <tr>
          <th style="width:28%;">Компания</th>
          <th>Эскроу на сайте</th>
          <th>Отзывы на сайте</th>
          <th>Аэродверь / тепло</th>
          <th>Статьи и гео</th>
          <th>Пиксель Авито</th>
          <th>Коллтрекинг</th>
          <th>MAX</th>
        </tr>
      </thead>
      <tbody>
        <tr class="tr-me">
          <td>Каркас Комфорт (МЫ)</td>
          <td>${warnDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td><span class="pill pill--brand">Mini App 2.5</span></td>
        </tr>
        <tr class="tr-hw">
          <td><strong>Hartwood (№1)</strong></td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
        </tr>
        <tr class="tr-new">
          <td><strong>Woodnext / SP House</strong> (модули, v2)</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
        </tr>
        <tr class="tr-new">
          <td><strong>СК «Лидер» / СИП-Лидер</strong> (v2)</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${warnDot}</td>
          <td>${warnDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td><span class="pill pill--muted">Личка</span></td>
        </tr>
        <tr>
          <td><strong>Оснотек</strong> (газобетон)</td>
          <td>${okDot}</td>
          <td>${okDot}</td>
          <td>${okDot}</td>
          <td>${warnDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td><span class="pill pill--muted">Личка</span></td>
        </tr>
        <tr>
          <td><strong>ТверьСтройка</strong> (камень)</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${warnDot}</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td><span class="pill pill--muted">Личка</span></td>
        </tr>
        <tr class="tr-new">
          <td><strong>Карсикко / Брусина</strong> (РФ)</td>
          <td>${okDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${warnDot}</td>
          <td><span class="pill pill--ok">Канал</span></td>
        </tr>
      </tbody>
    </table>

    <div style="display:flex;align-items:center;justify-content:space-between;background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 20px;font-size:14.5px;">
      <div style="display:flex;align-items:center;gap:16px;">
        <span>${okDot} &nbsp;Есть</span>
        <span>${warnDot} &nbsp;Скрыто / частично</span>
        <span>${noDot} &nbsp;Нет</span>
      </div>
      <div style="color:var(--brand);font-weight:700;">Пиксель Авито и MAX Mini App — только у нас из всех 28 компаний</div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 9: 3 ПОЛОМКИ НА НАШЕЙ СТОРОНЕ ==================== -->
<section class="slide">
  ${topbar(9, 'Быстрые правки (3 дня)', 'Три поломки, из-за которых мы прямо сейчас теряем заявки')}
  <div class="main">
    <div class="g3" style="align-items:stretch;">
      <div class="card card--bad" style="display:flex;flex-direction:column;justify-content:space-between;padding:26px;">
        <div>
          <div style="font-size:38px;font-weight:800;color:var(--bad);line-height:1;margin-bottom:12px;">01</div>
          <h3>Старый сайт работает параллельно</h3>
          <p style="margin-top:8px;">Домен <code>karkascomfort.ru</code> открывается отдельно. Яндекс и ИИ-поиск (Нейро, ChatGPT) ссылаются на старый сайт вместо нового.</p>
        </div>
        <div style="margin-top:18px;padding-top:12px;border-top:1px solid #E5B4B4;font-size:14.5px;color:var(--ink);">
          <strong>Решение:</strong> поставить 301-редирект на <code>каркаскомфорт.рф</code>.
        </div>
      </div>

      <div class="card card--bad" style="display:flex;flex-direction:column;justify-content:space-between;padding:26px;">
        <div>
          <div style="font-size:38px;font-weight:800;color:var(--bad);line-height:1;margin-bottom:12px;">02</div>
          <h3>Два разных номера офиса в сети</h3>
          <p style="margin-top:8px;">На сайте указана ул. Серебряная, 12, <strong>офис 31</strong>. А в госреестре <code>строим.дом.рф</code> и справочниках — <strong>офис 37</strong>.</p>
        </div>
        <div style="margin-top:18px;padding-top:12px;border-top:1px solid #E5B4B4;font-size:14.5px;color:var(--ink);">
          <strong>Решение:</strong> выбрать один верный номер и синхронизировать везде за 1 день.
        </div>
      </div>

      <div class="card card--gold" style="display:flex;flex-direction:column;justify-content:space-between;padding:26px;">
        <div>
          <div style="font-size:38px;font-weight:800;color:var(--warn);line-height:1;margin-bottom:12px;">03</div>
          <h3>Спрятан эскроу и путаница в ценах</h3>
          <p style="margin-top:8px;">Статус в ДОМ.РФ (<strong>ID 4155</strong>) не виден на сайте. В калькуляторе сети не входят в цену, а в проектах — уже внутри.</p>
        </div>
        <div style="margin-top:18px;padding-top:12px;border-top:1px solid #DFC28A;font-size:14.5px;color:var(--ink);">
          <strong>Решение:</strong> вынести эскроу на 1-й экран и показывать 2 честные цены.
        </div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 10: СОЦСЕТИ И СВОБОДНЫЕ ПЛОЩАДКИ ==================== -->
<section class="slide">
  ${topbar(10, 'Соцсети и видео', 'Где среди 28 компаний пусто и как вести 6 площадок за 1 выезд')}
  <div class="main" style="gap:18px;">
    <div class="g3">
      <div class="card card--ok" style="padding:20px 22px;">
        <div class="kicker" style="color:var(--ok);">Свободно #1</div>
        <h3>MAX-канал + Mini App 2.5</h3>
        <p>Ни у Hartwood, ни у модульных цехов нет MAX. Открываем канал и ведём из постов прямо в наш калькулятор <code>/max-app/</code>.</p>
      </div>
      <div class="card card--ok" style="padding:20px 22px;">
        <div class="kicker" style="color:var(--ok);">Свободно #2</div>
        <h3>Яндекс Дзен и Rutube</h3>
        <p>Из 28 компаний их системно ведёт лишь 1 московская. Статьи и видео попадают прямо в поиск Яндекса по Твери.</p>
      </div>
      <div class="card card--ok" style="padding:20px 22px;">
        <div class="kicker" style="color:var(--ok);">Свободно #3</div>
        <h3>Истории на Яндекс Картах</h3>
        <p>Почти никто не оформляет. У нас уже готовы 3 объекта (Олбово, Гришкино, Поддубье) — доведём до всех 11 объектов.</p>
      </div>
    </div>

    <div class="card card--dark" style="padding:22px 26px;">
      <div class="kicker" style="color:var(--gold-light);">Конвейер контента: 1 поездка на стройку в неделю (2 часа) → 6 площадок</div>
      <div style="display:grid;grid-template-columns:1.25fr repeat(6,1fr);gap:10px;margin-top:12px;align-items:stretch;">
        <div style="background:var(--gold);color:#151916;border-radius:10px;padding:12px 14px;font-size:13px;font-weight:700;line-height:1.4;">
          СЪЁМКА (2 ч)<br>1 обход дома<br>3 узла 9:16<br>15 фото + кружок
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:11px;font-size:12.8px;line-height:1.38;">
          <strong style="color:var(--gold-light);">1. ВК</strong><br>3 клипа + фотопост
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:11px;font-size:12.8px;line-height:1.38;">
          <strong style="color:var(--gold-light);">2. MAX</strong><br>Кружок + 2 поста в Mini App
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:11px;font-size:12.8px;line-height:1.38;">
          <strong style="color:var(--gold-light);">3. Дзен</strong><br>1 статья с фото + 3 видео
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:11px;font-size:12.8px;line-height:1.38;">
          <strong style="color:var(--gold-light);">4. Rutube</strong><br>Обзор 6 мин + 3 Shorts
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:11px;font-size:12.8px;line-height:1.38;">
          <strong style="color:var(--gold-light);">5. YouTube</strong><br>Зеркало видео для МО
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:11px;font-size:12.8px;line-height:1.38;">
          <strong style="color:var(--gold-light);">6. Карты</strong><br>1 новая Сторис дома
        </div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 11: ЯНДЕКС КАРТЫ 4.3 -> 4.7+ ==================== -->
<section class="slide">
  ${topbar(11, 'Доверие и репутация', 'Как поднять Яндекс Карты с 4.3 до 4.7+ и обойти модульные цеха')}
  <div class="main" style="gap:22px;">
    <div class="card card--brand" style="padding:28px 34px;display:grid;grid-template-columns:1fr 1.3fr 1fr;align-items:center;gap:22px;">
      <div>
        <div style="font-size:13.5px;color:var(--gold-light);font-weight:700;text-transform:uppercase;">Сейчас</div>
        <div style="font-size:54px;font-weight:800;line-height:1.05;color:#fff;">4.3</div>
        <p style="font-size:14.5px;">~30 оценок (3–4 старых негатива тянут вниз, хотя на Zoon и Домклик 4.9)</p>
      </div>
      <div style="text-align:center;border-left:1px solid rgba(255,255,255,.18);border-right:1px solid rgba(255,255,255,.18);padding:0 18px;">
        <div style="font-size:30px;font-weight:800;color:var(--gold-light);">+35–40 отзывов</div>
        <p style="font-size:15.5px;margin-top:6px;">реальных клиентов с фото<br>за <strong>3–5 месяцев</strong> (по 2–3 в неделю, без накрутки)</p>
      </div>
      <div style="text-align:right;">
        <div style="font-size:13.5px;color:var(--gold-light);font-weight:700;text-transform:uppercase;">Цель</div>
        <div style="font-size:54px;font-weight:800;line-height:1.05;color:var(--gold-light);">4.7+</div>
        <p style="font-size:14.5px;">Значок «Хорошее место», топ-3 Карт и рекомендации Яндекс Нейро</p>
      </div>
    </div>

    <div class="g3">
      <div class="card" style="padding:20px 22px;">
        <div class="kicker">Точка сбора №1</div>
        <h3>Сразу после сборки коробки</h3>
        <p>Пик радости клиента — дом вырос за 2 недели. Прораб присылает ссылку на отзыв в MAX.</p>
      </div>
      <div class="card" style="padding:20px 22px;">
        <div class="kicker">Точка сбора №2</div>
        <h3>QR в папке и база 2023–2026</h3>
        <p>QR-код при подписании акта сдачи + спокойный обзвон довольных клиентов прошлых лет.</p>
      </div>
      <div class="card" style="padding:20px 22px;">
        <div class="kicker">Упаковка карточки</div>
        <h3>Сторис + Товары + Отзывы</h3>
        <p>Выложить 3 готовые Сторис, 8 проектов в «Товары», обновить ссылку и перенести 10 отзывов на сайт.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 12: РЕКЛАМА И ЦЕНА ЗАЯВКИ ==================== -->
<section class="slide">
  ${topbar(12, 'Реклама в 2027 году', 'Сколько стоит одна заявка по каналам и экономика 1 договора')}
  <div class="main">
    <div style="display:grid;grid-template-columns:1.5fr 1fr;gap:22px;align-items:stretch;">
      <div class="card" style="padding:24px 26px;display:flex;flex-direction:column;justify-content:center;">
        <div class="kicker">Ориентировочная цена 1 заявки</div>
        <div class="bars" style="margin-top:12px;gap:12px;">
          <div class="bar-row" style="grid-template-columns:235px 1fr 120px;font-size:14.5px;">
            <div class="bar-name">Авито Про (18–24 шт.)</div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--me" style="width:18%;"></div></div>
            <div class="bar-val" style="font-size:14.5px;">600–1 500 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:235px 1fr 120px;font-size:14.5px;">
            <div class="bar-name">ВК Реклама (на базы конкурентов)</div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--me" style="width:23%;"></div></div>
            <div class="bar-val" style="font-size:14.5px;">900–1 900 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:235px 1fr 120px;font-size:14.5px;">
            <div class="bar-name" style="color:var(--brand);font-weight:800;">Директ → MAX Mini App 2.5</div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--me" style="width:27%;"></div></div>
            <div class="bar-val" style="font-size:14.5px;color:var(--ok);">1 100–2 200 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:235px 1fr 120px;font-size:14.5px;">
            <div class="bar-name" style="color:var(--brand);font-weight:800;">Авито Реклама (факт 1 376 ₽)</div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--me" style="width:30%;"></div></div>
            <div class="bar-val" style="font-size:14.5px;color:var(--ok);">1 200–2 400 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:235px 1fr 120px;font-size:14.5px;">
            <div class="bar-name">Товарная Директа (фид 14 шт.)</div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--hw" style="width:35%;"></div></div>
            <div class="bar-val" style="font-size:14.5px;">1 500–2 800 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:235px 1fr 120px;font-size:14.5px;">
            <div class="bar-name">Директ Поиск — Тверь</div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--top" style="width:54%;"></div></div>
            <div class="bar-val" style="font-size:14.5px;">2 200–4 500 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:235px 1fr 120px;font-size:14.5px;">
            <div class="bar-name">Директ Поиск — Север МО</div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill" style="width:100%;"></div></div>
            <div class="bar-val" style="font-size:14.5px;">4 500–8 500 ₽</div>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="card card--dark" style="flex:1;padding:22px 24px;">
          <div class="kicker" style="color:var(--gold-light);">Экономика 1 договора</div>
          <div style="font-size:32px;font-weight:800;color:#fff;margin:6px 0;">90 – 130 тыс. ₽</div>
          <p style="font-size:14.5px;">Меньше <strong>2 %</strong> от среднего чека 6,8 млн ₽ (~30 заявок → 4–5 выездов → 1 договор).</p>
        </div>
        <div class="card card--gold" style="flex:1;padding:22px 24px;">
          <div class="kicker">Фокус на январь–февраль</div>
          <ul class="pts" style="gap:8px;margin-top:6px;">
            <li style="font-size:14px;">В январе ставки ниже на 25–35 % — запускаем трафик на <strong>MAX Mini App 2.5</strong>.</li>
            <li style="font-size:14px;">Таргет ВК на подписчиков <strong>Hartwood, Woodnext, SP House, Оснотека</strong> + коллтрекинг.</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 13: ДОРОЖНАЯ КАРТА НА ПОЛГОДА ==================== -->
<section class="slide">
  ${topbar(13, 'Дорожная карта', 'План на 6 месяцев (с учётом уже готового в декабре 2026)')}
  <div class="main" style="gap:14px;">
    <div class="card card--ok" style="padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px;">
      <span class="pill pill--brand">Уже готово в декабре 2026</span>
      <p style="font-size:14.5px;color:var(--ink);"><strong>MAX Mini App 2.5</strong> (досье, автоподстановка телефона, личка MAX) · <strong>Товарный фид Директа</strong> (14 офферов) · <strong>3 Сторис Карт</strong> · Единые названия <strong>11 объектов</strong></p>
    </div>

    <div class="g3" style="flex:1;align-items:stretch;">
      <div class="card" style="padding:22px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <span class="pill pill--brand">Шаг 1 · 2 недели</span>
          <h3 style="margin-top:12px;">Быстрые правки</h3>
          <ul class="pts pts--ok" style="margin-top:12px;gap:10px;">
            <li style="font-size:14.5px;">301-редирект со старого сайта + единый номер офиса.</li>
            <li style="font-size:14.5px;">Показать <strong>эскроу ДОМ.РФ (ID 4155)</strong> и <strong>2 честные цены</strong>.</li>
            <li style="font-size:14.5px;">Перенести 10 отзывов на сайт, поставить <strong>пиксель ВК</strong>, открыть <strong>MAX-канал</strong>.</li>
          </ul>
        </div>
        <div style="font-size:13px;font-weight:700;color:var(--ok);padding-top:12px;border-top:1px solid var(--line-soft);">Почти без бюджета</div>
      </div>

      <div class="card card--gold" style="padding:22px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <span class="pill pill--gold">Шаг 2 · Месяцы 1–2</span>
          <h3 style="margin-top:12px;">Обходим оба фронта</h3>
          <ul class="pts" style="margin-top:12px;gap:10px;">
            <li style="font-size:14.5px;">3 кампании Директа + Авито Реклама + ВК Ads на базы конкурентов.</li>
            <li style="font-size:14.5px;">Полка <strong>«Дома с участком»</strong>, просмотры в сб–вс и разбор <strong>«ПМЖ vs Модуль»</strong>.</li>
            <li style="font-size:14.5px;">Тепловизор/аэродверь + коллтрекинг + 1 съёмка в неделю на 6 площадок.</li>
          </ul>
        </div>
        <div style="font-size:13px;font-weight:700;color:var(--warn);padding-top:12px;border-top:1px solid #DFC289;">Рост потока заявок</div>
      </div>

      <div class="card" style="padding:22px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <span class="pill pill--muted">Шаг 3 · Месяцы 3–6</span>
          <h3 style="margin-top:12px;">ТОП-3 Твери и МО</h3>
          <ul class="pts" style="margin-top:12px;gap:10px;">
            <li style="font-size:14.5px;">Каталог <strong>16–20 проектов в 4 сериях</strong> (уйти от фамилий).</li>
            <li style="font-size:14.5px;">Заводская покраска фасада через цех в Твери + эскроу Сбера.</li>
            <li style="font-size:14.5px;"><strong>Карты 4.7+</strong>, <strong>ВК 3 500+</strong> и <strong>40–70 целевых заявок/мес</strong>.</li>
          </ul>
        </div>
        <div style="font-size:13px;font-weight:700;color:var(--brand);padding-top:12px;border-top:1px solid var(--line-soft);">К лету 2027 года</div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 14: 5 РЕШЕНИЙ ДЛЯ СТАРТА ==================== -->
<section class="slide slide--dark">
  ${topbar(14, 'С чего начинаем', 'Пять решений для запуска Шага 1', true)}
  <div class="main">
    <div style="display:grid;gap:13px;">
      <div class="card card--dark" style="padding:17px 24px;display:flex;align-items:center;gap:18px;">
        <div style="font-size:26px;font-weight:800;color:var(--gold-light);width:36px;">01</div>
        <p style="font-size:17.5px;color:#fff;">Выводим на сайт блок <strong>«Эскроу Банк ДОМ.РФ (ID 4155) + Домклик»</strong>?</p>
      </div>
      <div class="card card--dark" style="padding:17px 24px;display:flex;align-items:center;gap:18px;">
        <div style="font-size:26px;font-weight:800;color:var(--gold-light);width:36px;">02</div>
        <p style="font-size:17.5px;color:#fff;">Какой номер офиса верный — <strong>31</strong> или <strong>37</strong>? Есть ли доступ к <code>karkascomfort.ru</code> для 301-редиректа?</p>
      </div>
      <div class="card card--dark" style="padding:17px 24px;display:flex;align-items:center;gap:18px;">
        <div style="font-size:26px;font-weight:800;color:var(--gold-light);width:36px;">03</div>
        <p style="font-size:17.5px;color:#fff;">Показываем <strong>2 цены</strong> («Контур» и «С сетями»), полку <strong>«Дома с участками»</strong> и блок <strong>«ПМЖ vs Модуль»</strong>?</p>
      </div>
      <div class="card card--dark" style="padding:17px 24px;display:flex;align-items:center;gap:18px;">
        <div style="font-size:26px;font-weight:800;color:var(--gold-light);width:36px;">04</div>
        <p style="font-size:17.5px;color:#fff;">Переносим <strong>8–12 реальных отзывов</strong> на сайт и запускаем проверку <strong>тепловизором / аэродверью</strong>?</p>
      </div>
      <div class="card card--dark" style="padding:17px 24px;display:flex;align-items:center;gap:18px;">
        <div style="font-size:26px;font-weight:800;color:var(--gold-light);width:36px;">05</div>
        <p style="font-size:17.5px;color:#fff;">Запускаем <strong>Яндекс Директ на MAX Mini App 2.5</strong> и подключаем <strong>коллтрекинг + пиксель ВК</strong> в январе?</p>
      </div>
    </div>
  </div>
  ${bottombar(true)}
</section>

</body>
</html>`;

(async () => {
  fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: 'networkidle' });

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
    const sp = await browser.newPage({ viewport: { width: 1320, height: 2400 } });
    await sp.setContent(`<!doctype html><html><body style="margin:0;background:#111;padding:14px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${shots.map((b) => `<img src="data:image/jpeg;base64,${b}" style="width:100%;display:block;border:1px solid #333;border-radius:6px;">`).join('')}
      </div></body></html>`);
    await sp.screenshot({ path: sheetOut, type: 'jpeg', quality: 86, fullPage: true });
  }

  await browser.close();
  const sz = (fs.statSync(OUT_PDF).size / 1024).toFixed(1);
  console.log(JSON.stringify({ pdf: OUT_PDF, sizeKB: sz, sheet: sheetOut || null, audit }, null, 2));
})();
