#!/usr/bin/env node
/**
 * Генератор лёгкой горизонтальной презентации (16:9, 13 слайдов) для показа на компьютере
 * «Анализ конкурентов: каркасные дома в Твери и области»
 * Принцип: 1 слайд = 1 мысль, крупные шрифты (16–44 px), много воздуха, наглядные графики, простой язык.
 *
 * Запуск:
 *   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
 *   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
 *   node tools/gen-competitor-report-pdf.mjs [--sheet /tmp/competitors-slides-qa.jpg]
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

const TOTAL = 13;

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
    <span>Каркас Комфорт · Тверь и область</span>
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
<title>Анализ конкурентов в Твери и области — Каркас Комфорт</title>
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
    padding: 42px 58px 56px;
    display: flex;
    flex-direction: column;
  }
  .slide--dark {
    background: var(--dark);
    color: #F5F6F2;
  }

  /* Header & Footer */
  .tb { margin-bottom: 26px; }
  .tb-row { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-bottom: 10px; }
  .tb-tag { display: flex; align-items: center; gap: 10px; flex: 1; font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--brand); }
  .tb-tag::before { content: ''; width: 9px; height: 9px; border-radius: 50%; background: var(--gold); }
  .tb-tag::after { content: ''; height: 1px; flex: 1; background: var(--line); }
  .tb--dark .tb-tag { color: var(--gold-light); }
  .tb--dark .tb-tag::after { background: rgba(255,255,255,.14); }
  .tb-num { font-size: 13px; font-weight: 700; color: var(--muted); letter-spacing: .04em; }
  .tb--dark .tb-num { color: #95A096; }
  .tb h2 { font-size: 34px; font-weight: 800; line-height: 1.14; letter-spacing: -.022em; color: var(--ink); }
  .tb--dark h2 { color: #fff; }

  .bb {
    position: absolute; left: 58px; right: 58px; bottom: 20px;
    display: flex; justify-content: space-between; font-size: 12px; color: var(--muted);
    border-top: 1px solid var(--line-soft); padding-top: 9px;
  }
  .bb--dark { color: #8B968D; border-top-color: rgba(255,255,255,.12); }

  /* Layout helpers */
  .main { flex: 1; display: flex; flex-direction: column; justify-content: center; min-height: 0; }
  .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
  .g3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; }
  .g4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }

  /* Cards */
  .card {
    background: var(--white); border: 1px solid var(--line); border-radius: 16px; padding: 24px 26px;
  }
  .card--dark { background: var(--dark-card); border-color: rgba(255,255,255,.12); color: #F2F4F0; }
  .card--brand { background: var(--brand); border-color: var(--brand-deep); color: #F5F7F4; }
  .card--gold { background: var(--gold-soft); border-color: #E7CB94; }
  .card--ok { background: var(--ok-soft); border-color: #B6DEC6; }
  .card--bad { background: var(--bad-soft); border-color: #EBBDBD; }

  .kicker { font-size: 13px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: var(--gold); margin-bottom: 10px; }
  .card h3 { font-size: 21px; font-weight: 800; line-height: 1.24; margin-bottom: 10px; color: var(--ink); }
  .card--dark h3, .card--brand h3 { color: #fff; }
  p { font-size: 16px; line-height: 1.48; color: var(--ink2); }
  .card--dark p, .card--brand p { color: #D7DFD8; }
  strong { color: var(--ink); }
  .card--dark strong, .card--brand strong { color: #fff; }

  ul.pts { list-style: none; display: grid; gap: 13px; }
  ul.pts li { position: relative; padding-left: 26px; font-size: 16.5px; line-height: 1.4; color: var(--ink2); }
  ul.pts li::before { content: '•'; position: absolute; left: 4px; top: 0; font-size: 18px; color: var(--gold); font-weight: 800; }
  ul.pts--ok li::before { content: '✓'; left: 0; color: var(--ok); }
  ul.pts--bad li::before { content: '✕'; left: 1px; color: var(--bad); font-size: 15px; top: 2px; }
  .card--brand ul.pts li, .card--dark ul.pts li { color: #DFE6E0; }
  .card--brand ul.pts--ok li::before { color: var(--gold-light); }

  /* Bar charts */
  .bars { display: grid; gap: 15px; }
  .bar-row { display: grid; grid-template-columns: 205px 1fr 78px; align-items: center; gap: 14px; font-size: 16px; }
  .bar-name { font-weight: 600; color: var(--ink); }
  .bar-track { height: 26px; background: #EAECE7; border-radius: 8px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 8px; background: #8B988F; }
  .bar-fill--me { background: var(--brand); }
  .bar-fill--hw { background: var(--gold); }
  .bar-fill--top { background: var(--blue); }
  .bar-val { font-weight: 800; text-align: right; font-size: 17px; }

  /* Simple table */
  table { width: 100%; border-collapse: collapse; background: var(--white); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
  th { background: var(--dark); color: #fff; font-size: 14.5px; font-weight: 700; padding: 14px 16px; text-align: center; }
  th:first-child { text-align: left; }
  td { padding: 13px 16px; border-top: 1px solid var(--line-soft); font-size: 15.5px; text-align: center; }
  td:first-child { text-align: left; }
  tr.tr-me td { background: var(--brand-soft); font-weight: 700; }
  tr.tr-hw td { background: var(--gold-soft); }

  .dot {
    display: inline-flex; align-items: center; justify-content: center;
    width: 32px; height: 32px; border-radius: 50%; font-size: 16px; font-weight: 800;
  }
  .dot--ok { background: var(--ok-soft); color: var(--ok); }
  .dot--no { background: var(--bad-soft); color: var(--bad); }
  .dot--warn { background: var(--warn-soft); color: var(--warn); }

  .pill { display: inline-block; padding: 5px 13px; border-radius: 20px; font-size: 13px; font-weight: 700; }
  .pill--gold { background: var(--gold); color: #151916; }
  .pill--brand { background: var(--brand); color: #fff; }
  .pill--ok { background: var(--ok-soft); color: var(--ok); }
  .pill--muted { background: #E9ECE7; color: var(--muted); }

  .big-n { font-size: 42px; font-weight: 800; line-height: 1.05; letter-spacing: -.03em; color: var(--gold-light); }
  .big-l { font-size: 15px; color: #C5CEC6; margin-top: 6px; line-height: 1.35; }
</style>
</head>
<body>

<!-- ==================== СЛАЙД 1: ТИТУЛЬНЫЙ ==================== -->
<section class="slide slide--dark" style="justify-content:space-between;padding:52px 64px 56px;">
  <div style="display:flex;align-items:center;justify-content:space-between;">
    <div style="display:flex;align-items:center;gap:14px;">
      ${logoB64 ? `<img src="data:image/svg+xml;base64,${logoB64}" style="width:42px;height:42px;border-radius:10px;background:#fff;padding:5px;">` : ''}
      <div>
        <div style="font-size:17px;font-weight:800;letter-spacing:.04em;">КАРКАС КОМФОРТ</div>
        <div style="font-size:13px;color:#9BA59C;">каркаскомфорт.рф · Тверь, область и север МО</div>
      </div>
    </div>
    <span class="pill pill--gold" style="font-size:13.5px;padding:6px 16px;">Декабрь 2026</span>
  </div>

  <div style="max-width:960px;">
    <h1 style="font-size:56px;font-weight:800;line-height:1.08;letter-spacing:-.028em;margin-bottom:20px;">
      Конкуренты в Твери:<br><span style="color:var(--gold-light);">где мы сейчас и как обойти лидеров</span>
    </h1>
    <p style="font-size:21px;line-height:1.45;color:#C4CCC4;max-width:820px;">
      Разбор рынка каркасных домов, сравнение с главным соперником <strong style="color:#fff;">Hartwood</strong> и понятный план на полгода.
    </p>
  </div>

  <div class="g3">
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">18</div>
      <div class="big-l">компаний Твери, области и МО разобрано</div>
    </div>
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">Hartwood</div>
      <div class="big-l">главный прямой конкурент — проверили все 46 страниц</div>
    </div>
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">6 месяцев</div>
      <div class="big-l">срок выхода в тройку лидеров по Твери</div>
    </div>
  </div>
</section>

<!-- ==================== СЛАЙД 2: 4 ГЛАВНЫХ ВЫВОДА ==================== -->
<section class="slide">
  ${topbar(2, 'Главное за 30 секунд', 'Четыре вывода, которые объясняют всю картину')}
  <div class="main">
    <div class="g2" style="gap:22px;">
      <div class="card card--bad" style="padding:28px 30px;">
        <div class="kicker" style="color:var(--bad);">01 · Прячем главный козырь</div>
        <h3>У нас уже есть эскроу ДОМ.РФ</h3>
        <p>Мы с 2024 года в реестре <strong>строим.дом.рф (ID 4155)</strong> и на Домклик. Но на сайте об этом ни слова — ипотечные клиенты уходят.</p>
      </div>
      <div class="card card--gold" style="padding:28px 30px;">
        <div class="kicker">02 · Обманчивая цена Hartwood</div>
        <h3>Их дом дороже нашего «до заезда»</h3>
        <p>Их <strong>6,29 млн ₽</strong> — это коробка без сетей и ремонта (итог <strong>8,5–9,5 млн</strong>). Наш дом за <strong>7,83 млн ₽</strong> — уже со скважиной, септиком и ремонтом.</p>
      </div>
      <div class="card card--bad" style="padding:28px 30px;">
        <div class="kicker" style="color:var(--bad);">03 · Поломки на нашей стороне</div>
        <h3>Старый сайт и два адреса крадут поиск</h3>
        <p>Старый <code>karkascomfort.ru</code> работает параллельно с новым, а в разных местах указан то <strong>офис 31</strong>, то <strong>офис 37</strong>.</p>
      </div>
      <div class="card card--ok" style="padding:28px 30px;">
        <div class="kicker" style="color:var(--ok);">04 · Монопольные козыри</div>
        <h3>Есть то, чего нет ни у кого в Твери</h3>
        <p>Только у нас стоит <strong>пиксель Авито</strong> и готово <strong>мини-приложение в MAX</strong> с калькулятором. Плюс 40 статей, 8 городов и офис без выходных.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 3: КТО ЗАБИРАЕТ КЛИЕНТОВ ==================== -->
<section class="slide">
  ${topbar(3, 'Картина рынка', 'Кто забирает наших клиентов в Твери и области')}
  <div class="main">
    <div class="g3" style="align-items:stretch;">
      <div class="card card--gold" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker">Группа 1 · Каркасные в Твери</div>
          <h3>Прямые соперники</h3>
          <ul class="pts" style="margin-top:16px;">
            <li><strong>Hartwood</strong> — главный конкурент №1. Те же деревни, 21 проект, аэродверь, эскроу.</li>
            <li><strong>Гарант Строй 69</strong> — рейтинг 4.9, живые экскурсии, но слабый сайт.</li>
            <li><strong>Идеальный дом</strong> — каркас, барны и модули, но рейтинг 4.1 и нет эскроу.</li>
            <li><strong>Смирнов / Глушаков</strong> — огромные каталоги, но летние коробки и споры по бригадам.</li>
          </ul>
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker" style="color:var(--blue);">Группа 2 · Камень в Твери</div>
          <h3>Бьются за тот же бюджет</h3>
          <ul class="pts" style="margin-top:16px;">
            <li><strong>Оснотек (5.0 Карты)</strong> — образец доверия в Твери: эскроу, аэродверь, экскурсии, видео.</li>
            <li><strong>ТверьСтройка (4.9 Карты)</strong> — 10 000+ в ВК, личный блог директора, Open Village.</li>
            <li><strong>СБ-Строй</strong> — почти 4 000 страниц на сайте, строят из всего подряд, есть бот MAX.</li>
          </ul>
        </div>
        <p style="font-size:14.5px;color:var(--muted);padding-top:14px;border-top:1px solid var(--line-soft);">Их слабость — каменный дом строится долго (6–12 мес.) и дороже.</p>
      </div>

      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker" style="color:var(--muted);">Группа 3 · Из Москвы</div>
          <h3>Забирают Завидово и МО</h3>
          <ul class="pts" style="margin-top:16px;">
            <li><strong>Дачный Сезон</strong> — выставка в Мытищах, сильный YouTube, Rutube и Дзен.</li>
            <li><strong>Брусина</strong> — свой канал в MAX, эскроу, много проектов.</li>
            <li><strong>СК Домовёнок</strong> — готовые дома, сильные отзывы, эскроу.</li>
          </ul>
        </div>
        <p style="font-size:14.5px;color:var(--muted);padding-top:14px;border-top:1px solid var(--line-soft);">Их слабость — московские цены, нет офиса в Твери и доплаты к смете.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 4: НАШЕ МЕСТО — КАРТЫ И ВК ==================== -->
<section class="slide">
  ${topbar(4, 'Наше место на рынке', 'Что сразу видит покупатель: Яндекс Карты и ВКонтакте')}
  <div class="main" style="gap:22px;">
    <div class="g2" style="flex:1;align-items:stretch;">
      <div class="card" style="display:flex;flex-direction:column;justify-content:center;">
        <div class="kicker">Рейтинг на Яндекс Картах</div>
        <div class="bars" style="margin-top:12px;">
          <div class="bar-row"><div class="bar-name">Оснотек (газобетон)</div><div class="bar-track"><div class="bar-fill bar-fill--top" style="width:100%;"></div></div><div class="bar-val">5.0</div></div>
          <div class="bar-row"><div class="bar-name">ТверьСтройка</div><div class="bar-track"><div class="bar-fill bar-fill--top" style="width:98%;"></div></div><div class="bar-val">4.9</div></div>
          <div class="bar-row"><div class="bar-name">Гарант Строй 69</div><div class="bar-track"><div class="bar-fill" style="width:98%;"></div></div><div class="bar-val">4.9</div></div>
          <div class="bar-row"><div class="bar-name" style="color:var(--warn);font-weight:800;">Hartwood (№1)</div><div class="bar-track"><div class="bar-fill bar-fill--hw" style="width:94%;"></div></div><div class="bar-val" style="color:var(--warn);">4.7</div></div>
          <div class="bar-row"><div class="bar-name" style="color:var(--brand);font-weight:800;">Каркас Комфорт</div><div class="bar-track"><div class="bar-fill bar-fill--me" style="width:86%;"></div></div><div class="bar-val" style="color:var(--bad);">4.3</div></div>
          <div class="bar-row"><div class="bar-name">Идеальный дом</div><div class="bar-track"><div class="bar-fill" style="width:82%;"></div></div><div class="bar-val">4.1</div></div>
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;justify-content:center;">
        <div class="kicker">Подписчики ВКонтакте</div>
        <div style="display:grid;gap:24px;margin-top:16px;">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:17px;margin-bottom:7px;"><strong>ТверьСтройка</strong><strong>10 000+</strong></div>
            <div class="bar-track" style="height:32px;"><div class="bar-fill bar-fill--top" style="width:100%;"></div></div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:17px;margin-bottom:7px;"><strong style="color:var(--warn);">Hartwood</strong><strong style="color:var(--warn);">3 300+</strong></div>
            <div class="bar-track" style="height:32px;"><div class="bar-fill bar-fill--hw" style="width:36%;"></div></div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:17px;margin-bottom:7px;"><strong style="color:var(--brand);">Каркас Комфорт (мы)</strong><strong style="color:var(--brand);">1 400</strong></div>
            <div class="bar-track" style="height:32px;"><div class="bar-fill bar-fill--me" style="width:16%;"></div></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card card--brand" style="padding:18px 26px;">
      <p style="font-size:17px;"><strong style="color:var(--gold-light);">Вывод:</strong> по качеству сайта и рекламы мы уже в тройке лучших в Твери, но проигрываем в «витрине доверия» — Карты <strong>4.3</strong> и <strong>0 отзывов</strong> на сайте. Это чинится за 3–5 месяцев.</p>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 5: HARTWOOD — ОДИН К ОДНОМУ ==================== -->
<section class="slide">
  ${topbar(5, 'Конкурент №1 · hartwood.ru', 'Hartwood строит в тех же деревнях: в чём они сильны и где их слабости')}
  <div class="main" style="gap:18px;">
    <p style="font-size:17px;color:var(--muted);">
      Пересекаемся напрямую в Калининском районе: <strong>Неготино, Колесниково, Олбово, Башмаково, Мотавино, Заволжский</strong>.
    </p>

    <div class="g2" style="flex:1;">
      <div class="card card--gold" style="padding:28px 30px;">
        <div class="kicker">Чем Hartwood берёт клиентов сегодня</div>
        <h3>Сильная витрина доверия</h3>
        <ul class="pts" style="margin-top:16px;gap:15px;">
          <li><strong>Эскроу и брокер на 1-м экране:</strong> ДОМ.РФ + Сбер (ID 7713) и свой ипотечный специалист в штате.</li>
          <li><strong>Понятный контроль тепла:</strong> каждый дом проверяют <strong>аэродверью и тепловизором</strong>.</li>
          <li><strong>Свой покрасочный цех:</strong> красят фасадную доску маслом RENNER и продают её на Авито.</li>
          <li><strong>Выбор и отзывы:</strong> 21 проект в 4 сериях, рейтинг Карт <strong>4.7</strong> и <strong>3 300+</strong> подписчиков в ВК.</li>
        </ul>
      </div>

      <div class="card card--ok" style="padding:28px 30px;">
        <div class="kicker" style="color:var(--ok);">Где «Каркас Комфорт» уже сильнее</div>
        <h3>Надёжность, график и технологии</h3>
        <ul class="pts pts--ok" style="margin-top:16px;gap:15px;">
          <li><strong>Действующее ООО (с 2020 г.)</strong> против <strong>ИП 2023 года</strong> у Hartwood (хотя пишут «>15 лет»).</li>
          <li><strong>Работаем без выходных (08:00–20:00)</strong> — а офис Hartwood в субботу и воскресенье закрыт.</li>
          <li><strong>Сильный сайт и поиск:</strong> у нас 78 стр., 40 статей и 8 городов — у них Тильда (46 стр., 0 статей и городов).</li>
          <li><strong>Свободные каналы:</strong> у Hartwood <strong>нет MAX</strong>, нет пикселей Авито и ВК, нет Дзена и Rutube.</li>
        </ul>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 6: ЧЕСТНОЕ СРАВНЕНИЕ ПО ДЕНЬГАМ ==================== -->
<section class="slide">
  ${topbar(6, 'Главное сравнение по деньгам', 'Почему дом Hartwood кажется дешевле, а до заезда выходит дороже')}
  <div class="main" style="gap:22px;">
    <div class="card" style="padding:26px 30px;">
      <div style="display:grid;gap:22px;">
        <!-- Hartwood -->
        <div>
          <div style="display:flex;justify-content:space-between;font-size:18px;margin-bottom:8px;">
            <strong>Hartwood · Barn 103 м²</strong>
            <strong style="color:var(--bad);">Итог до заезда: 8,5 – 9,5 млн ₽</strong>
          </div>
          <div style="display:flex;height:46px;border-radius:10px;overflow:hidden;font-size:15px;font-weight:700;">
            <div style="width:65%;background:var(--gold);color:#161A17;display:flex;align-items:center;padding-left:16px;">
              На сайте: 6,29 млн ₽ (коробка + некрашеная вагонка)
            </div>
            <div style="width:35%;background:#D14343;color:#fff;display:flex;align-items:center;justify-content:center;">
              +2,2–3,2 млн ₽ сети, стяжка и ремонт
            </div>
          </div>
        </div>

        <!-- Каркас Комфорт Под ключ -->
        <div>
          <div style="display:flex;justify-content:space-between;font-size:18px;margin-bottom:8px;">
            <strong style="color:var(--brand);">Каркас Комфорт · Павлинов 105 м² (с сетями и ремонтом)</strong>
            <strong style="color:var(--ok);">Итог по договору: 7,83 млн ₽</strong>
          </div>
          <div style="display:flex;height:46px;border-radius:10px;overflow:hidden;font-size:15px;font-weight:700;">
            <div style="width:82%;background:var(--brand);color:#fff;display:flex;align-items:center;padding-left:16px;">
              7,83 млн ₽ — всё включено: скважина, СБО, тёплый пол по стяжке 70 мм и ремонт
            </div>
            <div style="width:18%;background:var(--ok-soft);color:var(--ok);display:flex;align-items:center;justify-content:center;border:1.5px dashed var(--ok);border-left:none;border-radius:0 10px 10px 0;">
              Выгода ~1–1,5 млн
            </div>
          </div>
        </div>

        <!-- Каркас Комфорт Контур -->
        <div>
          <div style="display:flex;justify-content:space-between;font-size:17px;margin-bottom:8px;">
            <strong>Каркас Комфорт · Тёплый контур 103 м² (если сравнивать коробки)</strong>
            <strong>~5,87 млн ₽ (Авито 104 м² — 4,89 млн)</strong>
          </div>
          <div style="display:flex;height:36px;border-radius:10px;overflow:hidden;font-size:14.5px;font-weight:700;">
            <div style="width:62%;background:#4E6B5A;color:#fff;display:flex;align-items:center;padding-left:16px;">
              От 57 000 ₽/м² — честная коробка без скрытых доплат
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="g3">
      <div class="card card--ok" style="padding:18px 22px;">
        <div class="kicker" style="color:var(--ok);">Пол и каркас крепче</div>
        <p>У них: <strong>фанера 12 мм</strong> без стяжки и доска 45×140.<br>У нас: <strong>фанера 20 мм + стяжка 70 мм + тёплый пол</strong> и доска 45×145.</p>
      </div>
      <div class="card card--ok" style="padding:18px 22px;">
        <div class="kicker" style="color:var(--ok);">Все сети уже в смете</div>
        <p>У них: воды, септика, котла и электрики в базе нет.<br>У нас: <strong>скважина, СБО, котёл 9 кВт, бойлер и электрика</strong> включены.</p>
      </div>
      <div class="card card--gold" style="padding:18px 22px;">
        <div class="kicker">Что нужно поменять на сайте</div>
        <p>Показать на каждой карточке <strong>сразу 2 цены рядом</strong>: «Тёплый контур» и «Заезжай и живи с сетями», чтобы клиент видел выгоду сразу.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 7: СВЕТОФОРНАЯ МАТРИЦА ==================== -->
<section class="slide">
  ${topbar(7, 'Сайты и инструменты', 'Сравнение 6 главных игроков: у кого что есть')}
  <div class="main" style="gap:20px;">
    <table>
      <thead>
        <tr>
          <th style="width:26%;">Компания</th>
          <th>Эскроу на сайте</th>
          <th>Отзывы на сайте</th>
          <th>Аэродверь / тепло</th>
          <th>Статьи и города</th>
          <th>Пиксель Авито</th>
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
          <td><span class="pill pill--brand">Mini App</span></td>
        </tr>
        <tr class="tr-hw">
          <td><strong>Hartwood (№1)</strong></td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
        </tr>
        <tr>
          <td><strong>Оснотек</strong> (газобетон)</td>
          <td>${okDot}</td>
          <td>${okDot}</td>
          <td>${okDot}</td>
          <td>${warnDot}</td>
          <td>${noDot}</td>
          <td><span class="pill pill--muted">Личка</span></td>
        </tr>
        <tr>
          <td><strong>ТверьСтройка</strong></td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${warnDot}</td>
          <td>${noDot}</td>
          <td><span class="pill pill--muted">Личка</span></td>
        </tr>
        <tr>
          <td><strong>Гарант Строй 69</strong></td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
          <td>${noDot}</td>
        </tr>
        <tr>
          <td><strong>Брусина / Домовёнок</strong></td>
          <td>${okDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td>${okDot}</td>
          <td>${noDot}</td>
          <td><span class="pill pill--ok">Канал</span></td>
        </tr>
      </tbody>
    </table>

    <div style="display:flex;align-items:center;justify-content:space-between;background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 22px;font-size:15px;">
      <div style="display:flex;align-items:center;gap:18px;">
        <span>${okDot} &nbsp;Работает</span>
        <span>${warnDot} &nbsp;Есть, но скрыто / частично</span>
        <span>${noDot} &nbsp;Нет</span>
      </div>
      <div style="color:var(--brand);font-weight:700;">Как только выведем эскроу и отзывы — закроем все 6 колонок первыми в Твери</div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 8: 3 ПОЛОМКИ НА НАШЕЙ СТОРОНЕ ==================== -->
<section class="slide">
  ${topbar(8, 'Быстрые правки (3 дня)', 'Три поломки, из-за которых мы прямо сейчас теряем заявки')}
  <div class="main">
    <div class="g3" style="align-items:stretch;">
      <div class="card card--bad" style="display:flex;flex-direction:column;justify-content:space-between;padding:28px;">
        <div>
          <div style="font-size:40px;font-weight:800;color:var(--bad);line-height:1;margin-bottom:14px;">01</div>
          <h3>Старый сайт работает параллельно</h3>
          <p style="margin-top:10px;">Домен <code>karkascomfort.ru</code> всё ещё открывается отдельно. Яндекс и ИИ-поиск (Нейро, ChatGPT) ссылаются на старый сайт вместо нового.</p>
        </div>
        <div style="margin-top:20px;padding-top:14px;border-top:1px solid #E5B4B4;font-size:15px;color:var(--ink);">
          <strong>Решение:</strong> поставить 301-переадресацию на <code>каркаскомфорт.рф</code>.
        </div>
      </div>

      <div class="card card--bad" style="display:flex;flex-direction:column;justify-content:space-between;padding:28px;">
        <div>
          <div style="font-size:40px;font-weight:800;color:var(--bad);line-height:1;margin-bottom:14px;">02</div>
          <h3>Два разных номера офиса в сети</h3>
          <p style="margin-top:10px;">На сайте указана ул. Серебряная, 12, <strong>офис 31</strong>. А в госреестре <code>строим.дом.рф</code> и в справочниках — <strong>офис 37</strong>.</p>
        </div>
        <div style="margin-top:20px;padding-top:14px;border-top:1px solid #E5B4B4;font-size:15px;color:var(--ink);">
          <strong>Решение:</strong> выбрать один верный номер и обновить везде за 1 день.
        </div>
      </div>

      <div class="card card--gold" style="display:flex;flex-direction:column;justify-content:space-between;padding:28px;">
        <div>
          <div style="font-size:40px;font-weight:800;color:var(--warn);line-height:1;margin-bottom:14px;">03</div>
          <h3>Спрятан эскроу и путаница в ценах</h3>
          <p style="margin-top:10px;">Наш статус в ДОМ.РФ (<strong>ID 4155</strong>) не показан на сайте. В калькуляторе сети не входят в цену, а в проектах — уже внутри.</p>
        </div>
        <div style="margin-top:20px;padding-top:14px;border-top:1px solid #DFC28A;font-size:15px;color:var(--ink);">
          <strong>Решение:</strong> вынести эскроу на 1-й экран и показывать 2 честные цены.
        </div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 9: СОЦСЕТИ И СВОБОДНЫЕ ПЛОЩАДКИ ==================== -->
<section class="slide">
  ${topbar(9, 'Соцсети и видео', 'Где в Твери пусто и как вести 6 площадок за 1 выезд в неделю')}
  <div class="main" style="gap:20px;">
    <div class="g3">
      <div class="card card--ok" style="padding:22px 24px;">
        <div class="kicker" style="color:var(--ok);">Свободно в Твери #1</div>
        <h3>MAX-канал + Mini App</h3>
        <p>У Hartwood MAX нет вообще. Открываем канал и ведём из каждого поста в наш калькулятор <code>/max-app/</code>.</p>
      </div>
      <div class="card card--ok" style="padding:22px 24px;">
        <div class="kicker" style="color:var(--ok);">Свободно в Твери #2</div>
        <h3>Яндекс Дзен и Rutube</h3>
        <p>Из 18 компаний их ведёт только 1 московская. Статьи и видео попадают прямо в поиск Яндекса по Твери.</p>
      </div>
      <div class="card card--ok" style="padding:22px 24px;">
        <div class="kicker" style="color:var(--ok);">Свободно в Твери #3</div>
        <h3>Истории на Яндекс Картах</h3>
        <p>Почти никто не оформляет. У нас уже готовы 3 объекта (Олбово, Гришкино, Поддубье) — доведём до 10.</p>
      </div>
    </div>

    <!-- Простая схема конвейера -->
    <div class="card card--dark" style="padding:24px 28px;">
      <div class="kicker" style="color:var(--gold-light);">Как не тратить бюджет на съёмку: 1 поездка на стройку (2 часа) → 6 площадок</div>
      <div style="display:grid;grid-template-columns:1.25fr repeat(6,1fr);gap:10px;margin-top:14px;align-items:stretch;">
        <div style="background:var(--gold);color:#151916;border-radius:10px;padding:12px 14px;font-size:13.5px;font-weight:700;line-height:1.4;">
          СЪЁМКА (2 ч)<br>1 обход дома<br>3 узла 9:16<br>15 фото + кружок
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:12px;font-size:13px;line-height:1.38;">
          <strong style="color:var(--gold-light);">1. ВК</strong><br>3 клипа + фотопост
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:12px;font-size:13px;line-height:1.38;">
          <strong style="color:var(--gold-light);">2. MAX</strong><br>Кружок + 2 поста в Mini App
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:12px;font-size:13px;line-height:1.38;">
          <strong style="color:var(--gold-light);">3. Дзен</strong><br>1 статья с фото + 3 видео
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:12px;font-size:13px;line-height:1.38;">
          <strong style="color:var(--gold-light);">4. Rutube</strong><br>Обзор 6 мин + 3 Shorts
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:12px;font-size:13px;line-height:1.38;">
          <strong style="color:var(--gold-light);">5. YouTube</strong><br>Копия видео для МО
        </div>
        <div style="background:rgba(255,255,255,.08);border-radius:10px;padding:12px;font-size:13px;line-height:1.38;">
          <strong style="color:var(--gold-light);">6. Карты</strong><br>1 новая Сторис дома
        </div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 10: ЯНДЕКС КАРТЫ 4.3 -> 4.7+ ==================== -->
<section class="slide">
  ${topbar(10, 'Доверие и репутация', 'Как поднять Яндекс Карты с 4.3 до 4.7+ и получить «Хорошее место»')}
  <div class="main" style="gap:24px;">
    <!-- Крупная стрелка прогресса -->
    <div class="card card--brand" style="padding:30px 36px;display:grid;grid-template-columns:1fr 1.3fr 1fr;align-items:center;gap:24px;">
      <div>
        <div style="font-size:14px;color:var(--gold-light);font-weight:700;text-transform:uppercase;">Сейчас</div>
        <div style="font-size:58px;font-weight:800;line-height:1.05;color:#fff;">4.3</div>
        <p style="font-size:15px;">~30 оценок (3–4 старых негатива тянут вниз, хотя на Zoon и Домклик 4.9)</p>
      </div>
      <div style="text-align:center;border-left:1px solid rgba(255,255,255,.18);border-right:1px solid rgba(255,255,255,.18);padding:0 20px;">
        <div style="font-size:32px;font-weight:800;color:var(--gold-light);">+35–40 отзывов</div>
        <p style="font-size:16px;margin-top:6px;">реальных клиентов с фото<br>за <strong>3–5 месяцев</strong> (по 2–3 в неделю, без накрутки)</p>
      </div>
      <div style="text-align:right;">
        <div style="font-size:14px;color:var(--gold-light);font-weight:700;text-transform:uppercase;">Цель</div>
        <div style="font-size:58px;font-weight:800;line-height:1.05;color:var(--gold-light);">4.7+</div>
        <p style="font-size:15px;">Значок «Хорошее место», топ-3 Карт и рекомендации Яндекс Нейро</p>
      </div>
    </div>

    <div class="g3">
      <div class="card" style="padding:22px 24px;">
        <div class="kicker">Точка сбора №1</div>
        <h3>Сразу после сборки коробки</h3>
        <p>Пик радости клиента — дом вырос за 2 недели. Прораб присылает ссылку на отзыв в MAX.</p>
      </div>
      <div class="card" style="padding:22px 24px;">
        <div class="kicker">Точка сбора №2</div>
        <h3>QR в папке и база 2023–2026</h3>
        <p>QR-код при подписании акта сдачи + спокойный обзвон довольных клиентов прошлых лет.</p>
      </div>
      <div class="card" style="padding:22px 24px;">
        <div class="kicker">Упаковка карточки</div>
        <h3>Сторис + Товары + Отзывы на сайт</h3>
        <p>Выложить 3 готовые Сторис, 8 проектов в «Товары», обновить ссылку и перенести 10 отзывов на сайт.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 11: РЕКЛАМА И ЦЕНА ЗАЯВКИ ==================== -->
<section class="slide">
  ${topbar(11, 'Реклама в 2027 году', 'Сколько стоит одна заявка по каналам и экономика сделки')}
  <div class="main">
    <div style="display:grid;grid-template-columns:1.5fr 1fr;gap:24px;align-items:stretch;">
      <div class="card" style="padding:26px 28px;display:flex;flex-direction:column;justify-content:center;">
        <div class="kicker">Ориентировочная цена 1 заявки</div>
        <div class="bars" style="margin-top:14px;gap:14px;">
          <div class="bar-row" style="grid-template-columns:230px 1fr 122px;font-size:15px;">
            <div class="bar-name">Авито Про (18–24 шт.)</div>
            <div class="bar-track" style="height:24px;"><div class="bar-fill bar-fill--me" style="width:18%;"></div></div>
            <div class="bar-val" style="font-size:15px;">600–1 500 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:230px 1fr 122px;font-size:15px;">
            <div class="bar-name">ВК Реклама (после пикселя)</div>
            <div class="bar-track" style="height:24px;"><div class="bar-fill bar-fill--me" style="width:23%;"></div></div>
            <div class="bar-val" style="font-size:15px;">900–1 900 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:230px 1fr 122px;font-size:15px;">
            <div class="bar-name" style="color:var(--brand);font-weight:800;">Директ → MAX Mini App</div>
            <div class="bar-track" style="height:24px;"><div class="bar-fill bar-fill--me" style="width:27%;"></div></div>
            <div class="bar-val" style="font-size:15px;color:var(--ok);">1 100–2 200 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:230px 1fr 122px;font-size:15px;">
            <div class="bar-name" style="color:var(--brand);font-weight:800;">Авито Реклама (факт 1 376 ₽)</div>
            <div class="bar-track" style="height:24px;"><div class="bar-fill bar-fill--me" style="width:30%;"></div></div>
            <div class="bar-val" style="font-size:15px;color:var(--ok);">1 200–2 400 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:230px 1fr 122px;font-size:15px;">
            <div class="bar-name">Товарная Директа (фид)</div>
            <div class="bar-track" style="height:24px;"><div class="bar-fill bar-fill--hw" style="width:35%;"></div></div>
            <div class="bar-val" style="font-size:15px;">1 500–2 800 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:230px 1fr 122px;font-size:15px;">
            <div class="bar-name">Директ Поиск — Тверь</div>
            <div class="bar-track" style="height:24px;"><div class="bar-fill bar-fill--top" style="width:54%;"></div></div>
            <div class="bar-val" style="font-size:15px;">2 200–4 500 ₽</div>
          </div>
          <div class="bar-row" style="grid-template-columns:230px 1fr 122px;font-size:15px;">
            <div class="bar-name">Директ Поиск — Север МО</div>
            <div class="bar-track" style="height:24px;"><div class="bar-fill" style="width:100%;"></div></div>
            <div class="bar-val" style="font-size:15px;">4 500–8 500 ₽</div>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:18px;">
        <div class="card card--dark" style="flex:1;padding:24px 26px;">
          <div class="kicker" style="color:var(--gold-light);">Экономика 1 договора</div>
          <div style="font-size:32px;font-weight:800;color:#fff;margin:6px 0;">90 – 130 тыс. ₽</div>
          <p style="font-size:15px;">Это меньше <strong>2 %</strong> от среднего чека 6,8 млн ₽ (~30 заявок → 4–5 выездов → 1 договор).</p>
        </div>
        <div class="card card--gold" style="flex:1;padding:24px 26px;">
          <div class="kicker">Что важно сделать в январе</div>
          <ul class="pts" style="gap:9px;margin-top:6px;">
            <li style="font-size:14.8px;">В январе ставки ниже на 25–35 % — запускаем <strong>MAX Mini App</strong> и копим базу.</li>
            <li style="font-size:14.8px;">Подключить <strong>коллтрекинг</strong> (5–7 тыс./мес), чтобы видеть все звонки.</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 12: ПЛАН ДЕЙСТВИЙ НА ПОЛГОДА ==================== -->
<section class="slide">
  ${topbar(12, 'Дорожная карта', 'Понятный план действий на ближайшие 6 месяцев')}
  <div class="main">
    <div class="g3" style="align-items:stretch;">
      <div class="card card--ok" style="padding:26px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <span class="pill pill--brand">Шаг 1 · 2 недели</span>
          <h3 style="margin-top:14px;">Быстрые правки</h3>
          <ul class="pts pts--ok" style="margin-top:14px;gap:12px;">
            <li style="font-size:15px;">Переадресация со старого сайта + единый номер офиса.</li>
            <li style="font-size:15px;">Показать <strong>эскроу ДОМ.РФ (ID 4155)</strong> и Домклик на сайте.</li>
            <li style="font-size:15px;">Показать <strong>2 честные цены</strong> («Контур» и «С сетями»).</li>
            <li style="font-size:15px;">Вернуть 10 отзывов, поставить пиксель ВК, открыть <strong>MAX-канал</strong>.</li>
          </ul>
        </div>
        <div style="font-size:13.5px;font-weight:700;color:var(--ok);padding-top:14px;border-top:1px solid #B6DEC6;">Почти без бюджета</div>
      </div>

      <div class="card card--gold" style="padding:26px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <span class="pill pill--gold">Шаг 2 · Месяцы 1–2</span>
          <h3 style="margin-top:14px;">Обходим Hartwood</h3>
          <ul class="pts" style="margin-top:14px;gap:12px;">
            <li style="font-size:15px;">Запустить 3 кампании Директа (Поиск, Фид, MAX Mini App).</li>
            <li style="font-size:15px;">Перезапустить Авито Рекламу (перехват участков + ретаргет) и ВК Ads.</li>
            <li style="font-size:15px;">Добавить полку <strong>«Дома с участком»</strong> и запись на стройку в сб–вс.</li>
            <li style="font-size:15px;">Внедрить тепловизор/аэродверь + 1 съёмку в неделю на 6 площадок.</li>
          </ul>
        </div>
        <div style="font-size:13.5px;font-weight:700;color:var(--warn);padding-top:14px;border-top:1px solid #DFC289;">Рост потока заявок</div>
      </div>

      <div class="card" style="padding:26px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <span class="pill pill--muted">Шаг 3 · Месяцы 3–6</span>
          <h3 style="margin-top:14px;">ТОП-3 в Твери и МО</h3>
          <ul class="pts" style="margin-top:14px;gap:12px;">
            <li style="font-size:15px;">Расширить каталог до <strong>16–20 проектов в 4 сериях</strong> (уйти от фамилий).</li>
            <li style="font-size:15px;">Добавить заводскую покраску фасада + эскроу в Сбере.</li>
            <li style="font-size:15px;">Выйти на <strong>Карты 4.7+</strong>, <strong>ВК 3 500+</strong> и <strong>40–70 целевых заявок/мес</strong>.</li>
          </ul>
        </div>
        <div style="font-size:13.5px;font-weight:700;color:var(--brand);padding-top:14px;border-top:1px solid var(--line-soft);">К лету 2027 года</div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 13: 5 РЕШЕНИЙ ДЛЯ СТАРТА ==================== -->
<section class="slide slide--dark">
  ${topbar(13, 'С чего начинаем', 'Пять решений, которые нужны для запуска Шага 1', true)}
  <div class="main">
    <div style="display:grid;gap:14px;">
      <div class="card card--dark" style="padding:18px 26px;display:flex;align-items:center;gap:20px;">
        <div style="font-size:28px;font-weight:800;color:var(--gold-light);width:38px;">01</div>
        <p style="font-size:18px;color:#fff;">Подтверждаете вывод на сайт блока про <strong>эскроу в Банке ДОМ.РФ (ID 4155)</strong> и Домклик?</p>
      </div>
      <div class="card card--dark" style="padding:18px 26px;display:flex;align-items:center;gap:20px;">
        <div style="font-size:28px;font-weight:800;color:var(--gold-light);width:38px;">02</div>
        <p style="font-size:18px;color:#fff;">Какой номер офиса верный — <strong>31</strong> или <strong>37</strong>? Есть ли доступ к <code>karkascomfort.ru</code> для переадресации?</p>
      </div>
      <div class="card card--dark" style="padding:18px 26px;display:flex;align-items:center;gap:20px;">
        <div style="font-size:28px;font-weight:800;color:var(--gold-light);width:38px;">03</div>
        <p style="font-size:18px;color:#fff;">Показываем на карточках сразу <strong>2 цены</strong> («Контур» и «С сетями») и выводим на сайт <strong>готовые дома с участками</strong>?</p>
      </div>
      <div class="card card--dark" style="padding:18px 26px;display:flex;align-items:center;gap:20px;">
        <div style="font-size:28px;font-weight:800;color:var(--gold-light);width:38px;">04</div>
        <p style="font-size:18px;color:#fff;">Переносим <strong>8–12 реальных отзывов</strong> на сайт и рассматриваем ли проверку <strong>тепловизором / аэродверью</strong>?</p>
      </div>
      <div class="card card--dark" style="padding:18px 26px;display:flex;align-items:center;gap:20px;">
        <div style="font-size:28px;font-weight:800;color:var(--gold-light);width:38px;">05</div>
        <p style="font-size:18px;color:#fff;">Пришлите <code>@username</code> нашего <strong>бота MAX</strong> — пропишем в сайте для рекламы на мини-приложение.</p>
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
    const sp = await browser.newPage({ viewport: { width: 1320, height: 2200 } });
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
