#!/usr/bin/env node
/**
 * Генератор наглядного аналитического отчёта (A4 книжный, 8 страниц)
 * «Анализ конкурентов: каркасные и загородные дома в Твери и области»
 * Простой человеческий язык, крупные шрифты, наглядные диаграммы и сравнения.
 *
 * Запуск:
 *   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
 *   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
 *   node tools/gen-competitor-report-pdf.mjs [--sheet /tmp/competitors-pdf-v2-qa.jpg]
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

const TOTAL = 8;

function header(num, section, title) {
  return `
  <div class="ph">
    <div class="ph-row">
      <div class="ph-sec"><span>${section}</span></div>
      <div class="ph-num">Стр. ${num} из ${TOTAL}</div>
    </div>
    <h2>${title}</h2>
  </div>`;
}

function footer() {
  return `
  <div class="pf">
    <span>ООО «Каркас Комфорт» · каркаскомфорт.рф</span>
    <span>Анализ конкурентов · Тверь и область · Декабрь 2026</span>
  </div>`;
}

const dotOk = '<span class="dot dot--ok" title="Есть">✓</span>';
const dotNo = '<span class="dot dot--no" title="Нет">–</span>';
const dotWarn = '<span class="dot dot--warn" title="Есть, но не показано">!</span>';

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
  @page { size: 794px 1123px; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --brand: #1E4A35;
    --brand-deep: #143324;
    --brand-soft: #E9F2EC;
    --gold: #C78A2B;
    --gold-light: #E4B04F;
    --gold-soft: #FBF4E6;
    --dark: #161A17;
    --dark-card: #202622;
    --paper: #F7F8F5;
    --white: #FFFFFF;
    --ink: #171B18;
    --ink2: #3A433D;
    --muted: #667068;
    --line: #D5DCD4;
    --line-soft: #E7EBE6;
    --ok: #1D6E42;
    --ok-soft: #E7F5ED;
    --bad: #B33131;
    --bad-soft: #FCEEEE;
    --warn: #A16711;
    --warn-soft: #FEF3DE;
  }
  body {
    font-family: 'Onest', -apple-system, BlinkMacSystemFont, sans-serif;
    background: #111;
    color: var(--ink);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    width: 794px;
    height: 1123px;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background: var(--paper);
    padding: 40px 44px 52px;
    display: flex;
    flex-direction: column;
  }
  .page--cover {
    background: var(--paper);
    padding: 0;
  }

  /* Page header & footer */
  .ph { margin-bottom: 18px; }
  .ph-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 8px; }
  .ph-sec { display: flex; align-items: center; gap: 9px; flex: 1; font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--brand); }
  .ph-sec::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--gold); }
  .ph-sec::after { content: ''; height: 1px; flex: 1; background: var(--line); }
  .ph-num { font-size: 12px; font-weight: 600; color: var(--muted); }
  .ph h2 { font-size: 25px; font-weight: 800; line-height: 1.18; letter-spacing: -.02em; color: var(--ink); }

  .pf {
    position: absolute; left: 44px; right: 44px; bottom: 20px;
    display: flex; justify-content: space-between; font-size: 11px; color: var(--muted);
    border-top: 1px solid var(--line-soft); padding-top: 8px;
  }

  /* Typography & cards */
  p { font-size: 13.5px; line-height: 1.48; color: var(--ink2); }
  strong { color: var(--ink); }
  .lead { font-size: 14.5px; line-height: 1.5; color: var(--ink2); margin-bottom: 16px; }
  .card {
    background: var(--white); border: 1px solid var(--line); border-radius: 12px; padding: 16px 18px;
  }
  .card--brand { background: var(--brand); border-color: var(--brand-deep); color: #F4F7F4; }
  .card--brand p, .card--brand li { color: #DCE5DF; }
  .card--brand strong { color: #fff; }
  .card--dark { background: var(--dark); border-color: #2A312C; color: #F4F5F0; }
  .card--dark p, .card--dark li { color: #CBD3CC; }
  .card--dark strong { color: #fff; }
  .card--gold { background: var(--gold-soft); border-color: #E6CA93; }
  .card--ok { background: var(--ok-soft); border-color: #B6DEC6; }
  .card--bad { background: var(--bad-soft); border-color: #EBBDBD; }

  .sec-label { font-size: 11.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: var(--gold); margin-bottom: 6px; }
  .card h3 { font-size: 16px; font-weight: 700; line-height: 1.25; margin-bottom: 8px; color: var(--ink); }
  .card--brand h3, .card--dark h3 { color: #fff; }

  .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .g3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
  .stack { display: flex; flex-direction: column; gap: 14px; }

  ul.clean { list-style: none; display: grid; gap: 7px; }
  ul.clean li { position: relative; padding-left: 18px; font-size: 13.2px; line-height: 1.44; color: var(--ink2); }
  ul.clean li::before { content: '•'; position: absolute; left: 3px; top: 0; color: var(--gold); font-weight: 800; }
  ul.check li::before { content: '✓'; color: var(--ok); left: 0; }
  ul.cross li::before { content: '✕'; color: var(--bad); left: 0; font-size: 12px; }
  .card--brand ul.clean li, .card--dark ul.clean li { color: #DCE4DE; }
  .card--brand ul.check li::before { color: var(--gold-light); }

  /* Bar charts */
  .bars { display: grid; gap: 9px; }
  .bar-row { display: grid; grid-template-columns: 158px 1fr 58px; align-items: center; gap: 10px; font-size: 13px; }
  .bar-name { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bar-track { height: 18px; background: #ECEFE9; border-radius: 6px; overflow: hidden; position: relative; }
  .bar-fill { height: 100%; border-radius: 6px; background: #7D8E82; }
  .bar-fill--me { background: var(--brand); }
  .bar-fill--hw { background: var(--gold); }
  .bar-fill--top { background: #2D5D7B; }
  .bar-val { font-weight: 800; text-align: right; color: var(--ink); font-size: 13px; }

  /* Clean tables */
  table { width: 100%; border-collapse: collapse; background: var(--white); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
  th { background: var(--dark); color: #F5F6F2; font-size: 12px; font-weight: 700; text-align: left; padding: 9px 11px; }
  td { padding: 8px 11px; border-top: 1px solid var(--line-soft); font-size: 12.6px; line-height: 1.38; vertical-align: middle; color: var(--ink2); }
  tr.tr-me td { background: var(--brand-soft); color: var(--ink); }
  tr.tr-hw td { background: var(--gold-soft); }

  /* Dots for simple matrix */
  .dot {
    display: inline-flex; align-items: center; justify-content: center;
    width: 24px; height: 24px; border-radius: 50%; font-size: 13px; font-weight: 800;
  }
  .dot--ok { background: var(--ok-soft); color: var(--ok); }
  .dot--no { background: var(--bad-soft); color: var(--bad); }
  .dot--warn { background: var(--warn-soft); color: var(--warn); }

  .pill { display: inline-block; padding: 3px 9px; border-radius: 20px; font-size: 11.5px; font-weight: 700; }
  .pill--ok { background: var(--ok-soft); color: var(--ok); }
  .pill--bad { background: var(--bad-soft); color: var(--bad); }
  .pill--gold { background: var(--gold); color: #161A17; }
  .pill--brand { background: var(--brand); color: #fff; }
  .pill--muted { background: #E9ECE7; color: var(--muted); }
</style>
</head>
<body>

<!-- ==================== СТРАНИЦА 1: ОБЛОЖКА + ГЛАВНОЕ ЗА 1 МИНУТУ ==================== -->
<section class="page page--cover">
  <!-- Тёмная шапка обложки -->
  <div style="background:var(--dark);color:#fff;padding:38px 44px 36px;position:relative;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:26px;">
      <div style="display:flex;align-items:center;gap:12px;">
        ${logoB64 ? `<img src="data:image/svg+xml;base64,${logoB64}" style="width:36px;height:36px;border-radius:8px;background:#fff;padding:4px;">` : ''}
        <div>
          <div style="font-size:15px;font-weight:800;letter-spacing:.04em;">КАРКАС КОМФОРТ</div>
          <div style="font-size:12px;color:#9EA89F;">каркаскомфорт.рф · Тверь, Тверская область и север МО</div>
        </div>
      </div>
      <span class="pill pill--gold">Декабрь 2026</span>
    </div>

    <h1 style="font-size:35px;font-weight:800;line-height:1.12;letter-spacing:-.02em;margin-bottom:14px;">
      Анализ конкурентов:<br><span style="color:var(--gold-light);">каркасные дома в Твери и области</span>
    </h1>
    <p style="font-size:15px;line-height:1.5;color:#C8D0C8;max-width:650px;">
      Проверили 18 строительных компаний региона, подробно разобрали главного конкурента <strong style="color:#fff;">Hartwood (hartwood.ru)</strong>, сравнили цены, сайты, соцсети, Яндекс Карты и рекламу — и собрали понятный план действий на полгода.
    </p>
  </div>

  <!-- Нижняя светлая часть: Оглавление + 4 главных вывода -->
  <div style="padding:28px 44px 48px;flex:1;display:flex;flex-direction:column;justify-content:space-between;">
    <div>
      <div class="sec-label" style="color:var(--brand);margin-bottom:8px;">Что внутри документа</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px 20px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:13px 18px;font-size:13px;">
        <div><strong>Стр. 2</strong> · Наше место на рынке и топ конкурентов Твери</div>
        <div><strong>Стр. 6</strong> · Соцсети, видео и подъём Яндекс Карт до 4.7+</div>
        <div><strong>Стр. 3</strong> · Главный конкурент: разбор Hartwood</div>
        <div><strong>Стр. 7</strong> · Тренды 2027 и стоимость заявки по рекламе</div>
        <div><strong>Стр. 4</strong> · Честное сравнение по деньгам (до заезда)</div>
        <div><strong>Стр. 8</strong> · Пошаговый план на полгода + 5 решений</div>
        <div><strong>Стр. 5</strong> · Сайты и поиск: таблица «у кого что есть»</div>
        <div style="color:var(--muted);">Все факты проверены по сайтам, реестрам и картам</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
      <div style="background:var(--dark);color:#fff;border-radius:10px;padding:12px 14px;">
        <div style="font-size:24px;font-weight:800;color:var(--gold-light);line-height:1.1;">18</div>
        <div style="font-size:11.5px;color:#C2CBC3;margin-top:3px;">компаний Твери, области и МО изучили</div>
      </div>
      <div style="background:var(--dark);color:#fff;border-radius:10px;padding:12px 14px;">
        <div style="font-size:24px;font-weight:800;color:var(--gold-light);line-height:1.1;">46 стр.</div>
        <div style="font-size:11.5px;color:#C2CBC3;margin-top:3px;">разобрали сайт Hartwood до смет и деревень</div>
      </div>
      <div style="background:var(--dark);color:#fff;border-radius:10px;padding:12px 14px;">
        <div style="font-size:24px;font-weight:800;color:var(--gold-light);line-height:1.1;">1 из 18</div>
        <div style="font-size:11.5px;color:#C2CBC3;margin-top:3px;">только у нас пиксель Авито и MAX Mini App</div>
      </div>
      <div style="background:var(--dark);color:#fff;border-radius:10px;padding:12px 14px;">
        <div style="font-size:24px;font-weight:800;color:var(--gold-light);line-height:1.1;">ID 4155</div>
        <div style="font-size:11.5px;color:#C2CBC3;margin-top:3px;">наш статус в строим.дом.рф (эскроу ДОМ.РФ)</div>
      </div>
    </div>

    <div>
      <div class="sec-label" style="color:var(--brand);margin-bottom:10px;">Главное за 1 минуту — 4 вывода, на которых строится план</div>
      <div class="g2" style="gap:12px;">
        <div class="card card--bad" style="padding:14px 16px;">
          <div class="sec-label" style="color:var(--bad);">1. Мы прячем свой главный козырь</div>
          <p>ООО «Каркас Комфорт» с июля 2024 года уже внесено в <strong>строим.дом.рф (ID 4155)</strong> под эскроу в Банке ДОМ.РФ + есть Домклик. Но на сайте об этом ни слова — ипотечные клиенты уходят к конкурентам.</p>
        </div>
        <div class="card card--gold" style="padding:14px 16px;">
          <div class="sec-label">2. Hartwood кажется дешевле только на витрине</div>
          <p>Их дом 103 м² за <strong>6,29 млн ₽</strong> — это коробка без сетей, стяжки и ремонта (до заезда выйдет <strong>8,5–9,5 млн</strong>). Наш дом 105 м² за <strong>7,83 млн ₽</strong> уже со скважиной, септиком, тёплым полом и отделкой.</p>
        </div>
        <div class="card card--bad" style="padding:14px 16px;">
          <div class="sec-label" style="color:var(--bad);">3. Две поломки крадут заявки из поиска</div>
          <p>Старый сайт <strong>karkascomfort.ru</strong> до сих пор работает параллельно и путает Яндекс и ИИ. Плюс разный номер офиса: на сайте указан <strong>офис 31</strong>, а в реестре ДОМ.РФ — <strong>офис 37</strong>.</p>
        </div>
        <div class="card card--ok" style="padding:14px 16px;">
          <div class="sec-label" style="color:var(--ok);">4. У нас есть то, чего нет ни у кого в Твери</div>
          <p>Только у нас (1 из 18) стоит <strong>пиксель Авито</strong> и готово <strong>мини-приложение в MAX</strong> с калькулятором. Плюс 40 статей, 8 страниц под города, товарный фид Директа и офис без выходных.</p>
        </div>
      </div>
    </div>
  </div>
  ${footer()}
</section>

<!-- ==================== СТРАНИЦА 2: НАШЕ МЕСТО НА РЫНКЕ ==================== -->
<section class="page">
  ${header(2, 'Раздел 1 · Картина рынка', 'Наше место в Твери и кто забирает клиентов')}

  <p class="lead">
    По скорости сайта, статьям и настройкам рекламы мы уже в тройке лучших по Твери. Но клиент сначала смотрит на <strong>рейтинг Карт, отзывы, эскроу и размер каталога</strong> — и здесь мы пока проигрываем четырём сильным местным компаниям.
  </p>

  <!-- Два наглядных графика рядом -->
  <div class="g2" style="margin-bottom:16px;">
    <div class="card">
      <div class="sec-label">Рейтинг на Яндекс Картах</div>
      <div class="bars" style="margin-top:8px;">
        <div class="bar-row"><div class="bar-name">Оснотек (газобетон)</div><div class="bar-track"><div class="bar-fill bar-fill--top" style="width:100%;"></div></div><div class="bar-val">5.0</div></div>
        <div class="bar-row"><div class="bar-name">ТверьСтройка</div><div class="bar-track"><div class="bar-fill bar-fill--top" style="width:98%;"></div></div><div class="bar-val">4.9</div></div>
        <div class="bar-row"><div class="bar-name">Гарант Строй 69</div><div class="bar-track"><div class="bar-fill" style="width:98%;"></div></div><div class="bar-val">4.9</div></div>
        <div class="bar-row"><div class="bar-name">СК Домовёнок</div><div class="bar-track"><div class="bar-fill" style="width:96%;"></div></div><div class="bar-val">4.8</div></div>
        <div class="bar-row"><div class="bar-name" style="color:var(--warn);">Hartwood (№1)</div><div class="bar-track"><div class="bar-fill bar-fill--hw" style="width:94%;"></div></div><div class="bar-val" style="color:var(--warn);">4.7</div></div>
        <div class="bar-row"><div class="bar-name" style="color:var(--brand);font-weight:800;">Каркас Комфорт</div><div class="bar-track"><div class="bar-fill bar-fill--me" style="width:86%;"></div></div><div class="bar-val" style="color:var(--bad);">4.3</div></div>
        <div class="bar-row"><div class="bar-name">Идеальный дом</div><div class="bar-track"><div class="bar-fill" style="width:82%;"></div></div><div class="bar-val">4.1</div></div>
      </div>
      <p style="font-size:11.5px;color:var(--muted);margin-top:9px;">Порог значка «Хорошее место» и топа Карт — от <strong>4.6–4.7</strong>. У нас ~30 оценок, у лидеров 95–177.</p>
    </div>

    <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div class="sec-label">Подписчики ВКонтакте (живая база)</div>
        <div class="bars" style="margin-top:10px;gap:14px;">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;"><strong>ТверьСтройка (камень)</strong><strong>10 000+</strong></div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--top" style="width:100%;"></div></div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;"><strong style="color:var(--warn);">Hartwood (каркас)</strong><strong style="color:var(--warn);">3 300+</strong></div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--hw" style="width:36%;"></div></div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;"><strong style="color:var(--brand);">Каркас Комфорт (мы)</strong><strong style="color:var(--brand);">1 400</strong></div>
            <div class="bar-track" style="height:22px;"><div class="bar-fill bar-fill--me" style="width:16%;"></div></div>
          </div>
        </div>
      </div>
      <div style="background:var(--brand-soft);border-radius:8px;padding:10px 12px;margin-top:12px;">
        <p style="font-size:12.5px;color:var(--brand-deep);"><strong>Реальная цель:</strong> за 6 месяцев на VK Клипах и рекламе дорасти до <strong>3 500–4 200 подписчиков</strong> и обойти Hartwood.</p>
      </div>
    </div>
  </div>

  <!-- 3 группы конкурентов простым языком -->
  <div class="stack" style="gap:12px;flex:1;">
    <div class="card card--gold" style="padding:14px 16px;">
      <div class="sec-label">Группа 1 · Прямые конкуренты по каркасным домам в Твери</div>
      <div class="g2" style="gap:12px;margin-top:6px;">
        <div>
          <p><strong>Hartwood (hartwood.ru)</strong> — главный соперник. Те же деревни под Тверью, 21 проект, эскроу, аэродверь, 4.7 на Картах. Слабый сайт на Тильде, нет MAX, закрыты в выходные.</p>
          <p style="margin-top:6px;"><strong>Идеальный дом (id69.ru)</strong> — каркасники, барнхаусы и модули. 621 страница на сайте, но низкий рейтинг (4.1) и нет эскроу.</p>
        </div>
        <div>
          <p><strong>Гарант Строй 69</strong> — высокий рейтинг 4.9, ~80 тыс. ₽/м², водят на стройки. Слабый старый сайт без карты сайта и без эскроу.</p>
          <p style="margin-top:6px;"><strong>СК Смирнов и СК Глушаков</strong> — крупные каталоги (875–917 стр.), эскроу, но дешёвые летние коробки и споры в отзывах по качеству бригад.</p>
        </div>
      </div>
    </div>

    <div class="card" style="padding:14px 16px;">
      <div class="sec-label" style="color:#2D5D7B;">Группа 2 · Сильные местные строители каменных домов (за тот же бюджет 6–12 млн ₽)</div>
      <div class="g3" style="margin-top:6px;">
        <div><p><strong>Оснотек (5.0 Карты)</strong> — образец доверия в Твери: эскроу, аэродверь, экскурсии, видео, ВК и MAX. Минус: камень строится долго и дороже.</p></div>
        <div><p><strong>ТверьСтройка (4.9 Карты)</strong> — 10 000+ в ВК, личный блог директора, выставка Open Village. Минус: нет калькулятора и открытых цен.</p></div>
        <div><p><strong>СБ-Строй (stroydom-tver.ru)</strong> — 3 932 страницы на сайте, строят из всего подряд (газобетон, СИП, каркас), есть эскроу и бот MAX.</p></div>
      </div>
    </div>

    <div class="card" style="padding:14px 16px;">
      <div class="sec-label" style="color:var(--muted);">Группа 3 · Московские и федеральные компании (забирают Конаково, Завидово и север МО)</div>
      <p style="margin-top:4px;"><strong>Дачный Сезон</strong> (выставка в Мытищах, сильные YouTube, Rutube и Дзен), <strong>Брусина</strong> (свой канал в MAX, эскроу) и <strong>СК Домовёнок</strong> (готовые дома, эскроу). Их слабость — московские цены, нет местного офиса в Твери и репутация скрытых доплат к базовой смете.</p>
    </div>
  </div>
  ${footer()}
</section>

<!-- ==================== СТРАНИЦА 3: РАЗБОР HARTWOOD ==================== -->
<section class="page" style="padding:32px 44px 48px;">
  ${header(3, 'Раздел 2 · Конкурент №1', 'Подробный разбор Hartwood (hartwood.ru): один к одному')}

  <p class="lead" style="margin-bottom:12px;font-size:13.8px;">
    Hartwood — наш самый близкий конкурент. По их странице построенных домов они строят <strong>в тех же деревнях Калининского района</strong>, что и мы: Неготино, Колесниково, Олбово, Башмаково, Мотавино, Заволжский.
  </p>

  <table style="margin-bottom:12px;">
    <thead>
      <tr>
        <th style="width:22%;padding:7px 10px;">Что сравниваем</th>
        <th style="width:34%;padding:7px 10px;">Каркас Комфорт (мы)</th>
        <th style="width:34%;padding:7px 10px;">Hartwood (hartwood.ru)</th>
        <th style="width:10%;padding:7px 8px;text-align:center;">Плюс</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding:6px 10px;"><strong>Юрлицо и срок</strong></td>
        <td style="padding:6px 10px;"><strong>ООО «Каркас Комфорт»</strong>, с 2020 г. (ИНН 6950240202)</td>
        <td style="padding:6px 10px;"><strong>ИП Журавлёв О.С.</strong>, с 2023 г. (на сайте пишут «>15 лет», на покраске — «с 2016 г.»)</td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--ok">Мы</span></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Офис и график</strong></td>
        <td style="padding:6px 10px;">Центр Твери, Серебряная 12. <strong>Ежедневно 08:00–20:00</strong></td>
        <td style="padding:6px 10px;">Ул. Левитана 74Б. <strong>Только пн–пт 10:00–18:00</strong> (в выходные закрыты)</td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--ok">Мы</span></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Каталог проектов</strong></td>
        <td style="padding:6px 10px;">8 одноэтажных домов, названия по фамилиям и деревням</td>
        <td style="padding:6px 10px;"><strong>21 проект в 4 сериях:</strong> Floors, Barn, премиум ART, Airi/Villa</td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--gold">Они</span></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Эскроу и ипотека</strong></td>
        <td style="padding:6px 10px;">Есть ДОМ.РФ (ID 4155) и Домклик — <strong>на сайте не показано</strong></td>
        <td style="padding:6px 10px;">Эскроу ДОМ.РФ + Сбер (ID 7713), свой брокер на 1-м экране</td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--gold">Они</span></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Проверка качества</strong></td>
        <td style="padding:6px 10px;">Крепкий конструктив, но нет приборной приёмки на видео</td>
        <td style="padding:6px 10px;"><strong>Аэродверь + тепловизор</strong> на каждом доме + <strong>цех покраски RENNER</strong></td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--gold">Они</span></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Сайт и поиск</strong></td>
        <td style="padding:6px 10px;">Быстрый (1,3 с), 78 стр., <strong>40 статей и 8 страниц городов</strong></td>
        <td style="padding:6px 10px;">Тильда (2,6 с), 46 стр. с дублями, <strong>нет H1 на проектах</strong>, 0 статей и городов</td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--ok">Мы</span></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Реклама и MAX</strong></td>
        <td style="padding:6px 10px;">Есть <strong>пиксель Авито</strong>, фид Директа и <strong>MAX Mini App</strong></td>
        <td style="padding:6px 10px;">Нет пикселей Авито и ВК, <strong>нет MAX</strong>, квиз просит 3 поля сразу</td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--ok">Мы</span></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Карты, ВК, Авито</strong></td>
        <td style="padding:6px 10px;">Яндекс Карты <strong>4.3</strong> · ВК <strong>1 400</strong> · 0 отзывов на сайте</td>
        <td style="padding:6px 10px;">Яндекс Карты <strong>4.7</strong> · ВК <strong>3 300+</strong> · готовые дома на Авито (14–17 млн)</td>
        <td style="padding:6px 8px;text-align:center;"><span class="pill pill--gold">Они</span></td>
      </tr>
    </tbody>
  </table>

  <div class="g2" style="flex:1;">
    <div class="card card--gold" style="padding:13px 15px;">
      <div class="sec-label">3 вещи, которыми Hartwood забирает клиентов</div>
      <ul class="clean" style="margin-top:6px;gap:6px;">
        <li style="font-size:12.6px;"><strong>Спокойствие ипотечника:</strong> сразу видны эскроу, ДОМ.РФ, Сбер и штатный ипотечный брокер.</li>
        <li style="font-size:12.6px;"><strong>Осязаемое качество:</strong> «каждый дом проверяем аэродверью и тепловизором, фасад красим в своём цеху».</li>
        <li style="font-size:12.6px;"><strong>Ощущение масштаба:</strong> 4 понятных линейки на любой бюджет (3,99–16 млн ₽) и 4.7 на Картах.</li>
      </ul>
    </div>

    <div class="card card--ok" style="padding:13px 15px;">
      <div class="sec-label" style="color:var(--ok);">4 вещи, которыми мы можем их обойти</div>
      <ul class="clean check" style="margin-top:6px;gap:5px;">
        <li style="font-size:12.6px;"><strong>Работаем в выходные:</strong> зовём на стройки в сб–вс, когда офис Hartwood закрыт.</li>
        <li style="font-size:12.6px;"><strong>Действующее ООО (с 2020 г.)</strong> против ИП 2023 г. и честная смета «под заезд».</li>
        <li style="font-size:12.6px;"><strong>Забираем поиск и города:</strong> у Hartwood 0 статей и 0 страниц под Конаково, Клин, Дмитров, Дубну.</li>
        <li style="font-size:12.6px;"><strong>Монополия в MAX и Авито:</strong> догоняем их посетителей в Авито и считаем смету в MAX 24/7.</li>
      </ul>
    </div>
  </div>
  ${footer()}
</section>

<!-- ==================== СТРАНИЦА 4: СРАВНЕНИЕ ПО ДЕНЬГАМ ==================== -->
<section class="page" style="padding:32px 44px 48px;">
  ${header(4, 'Раздел 3 · Честная цена до заезда', 'Почему Hartwood кажется дешевле на сайте, а выходит дороже')}

  <p class="lead" style="margin-bottom:12px;font-size:13.8px;">
    На первый взгляд наш дом «Павлинов» 105 м² (<strong>7,83 млн ₽</strong>) кажется на 1,5 млн дороже дома Hartwood Barn 103 м² (<strong>от 6,29 млн ₽</strong>). Но если сравнить, что реально входит в договор до заезда с мебелью, всё меняется.
  </p>

  <!-- Визуальная диаграмма цены до заезда -->
  <div class="card" style="margin-bottom:12px;padding:14px 18px;">
    <div class="sec-label">Сколько реально стоит дом ~103–105 м² до состояния «заезжай и живи»</div>

    <div style="display:grid;gap:11px;margin-top:9px;">
      <!-- Hartwood -->
      <div>
        <div style="display:flex;justify-content:space-between;font-size:13.2px;margin-bottom:4px;">
          <strong>Hartwood · Barn 103 м²</strong>
          <strong style="color:var(--bad);">Итог до заезда: ~8,5 – 9,5 млн ₽</strong>
        </div>
        <div style="display:flex;height:31px;border-radius:7px;overflow:hidden;font-size:11.5px;font-weight:700;">
          <div style="width:65%;background:var(--gold);color:#161A17;display:flex;align-items:center;padding-left:10px;">
            База на сайте: 6,29 млн ₽ (коробка + некрашеная вагонка)
          </div>
          <div style="width:35%;background:#D64545;color:#fff;display:flex;align-items:center;justify-content:center;">
            +2,2–3,2 млн ₽ сети, стяжка и ремонт
          </div>
        </div>
      </div>

      <!-- Каркас Комфорт Под ключ -->
      <div>
        <div style="display:flex;justify-content:space-between;font-size:13.2px;margin-bottom:4px;">
          <strong style="color:var(--brand);">Каркас Комфорт · Павлинов 105 м² (с сетями и ремонтом)</strong>
          <strong style="color:var(--ok);">Итог по договору: 7,83 млн ₽</strong>
        </div>
        <div style="display:flex;height:31px;border-radius:7px;overflow:hidden;font-size:11.5px;font-weight:700;">
          <div style="width:82%;background:var(--brand);color:#fff;display:flex;align-items:center;padding-left:10px;">
            7,83 млн ₽ — всё включено: скважина, СБО, тёплый пол по стяжке 70 мм и ремонт
          </div>
          <div style="width:18%;background:var(--ok-soft);color:var(--ok);display:flex;align-items:center;justify-content:center;border:1px dashed var(--ok);border-left:none;border-radius:0 7px 7px 0;">
            Выгода ~1–1,5 млн
          </div>
        </div>
      </div>

      <!-- Каркас Комфорт Тёплый контур -->
      <div>
        <div style="display:flex;justify-content:space-between;font-size:13.2px;margin-bottom:4px;">
          <strong>Каркас Комфорт · Тёплый контур 103 м² (если сравнивать коробки)</strong>
          <strong>~5,87 млн ₽ (Авито 104 м² — 4,89 млн)</strong>
        </div>
        <div style="display:flex;height:26px;border-radius:7px;overflow:hidden;font-size:11.5px;font-weight:700;">
          <div style="width:62%;background:#4E6B5A;color:#fff;display:flex;align-items:center;padding-left:10px;">
            От 57 000 ₽/м² — честная коробка без скрытых надбавок
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Простая таблица 6 строк -->
  <table style="margin-bottom:12px;">
    <thead>
      <tr>
        <th style="width:24%;padding:7px 10px;">Что сравниваем</th>
        <th style="width:38%;padding:7px 10px;">Hartwood · Barn 103 м² (от 6,29 млн ₽)</th>
        <th style="width:38%;padding:7px 10px;">Каркас Комфорт · Павлинов 105 м² (7,83 млн ₽)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding:6px 10px;"><strong>Каркас</strong></td>
        <td style="padding:6px 10px;">Сухая доска 45×140 (стены) и 45×190 (лаги)</td>
        <td style="padding:6px 10px;background:var(--brand-soft);"><strong>Сухая доска 45×145 и 45×195</strong> (чуть массивнее)</td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Пол</strong></td>
        <td style="padding:6px 10px;"><strong>Фанера 12 мм</strong>, без стяжки и без тёплого пола</td>
        <td style="padding:6px 10px;background:var(--brand-soft);"><strong>Фанера 20 мм + ЭППС + стяжка 70 мм + водяной ТП</strong></td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Электрика и тепло</strong></td>
        <td style="padding:6px 10px;"><strong style="color:var(--bad);">Нет в базовой цене</strong></td>
        <td style="padding:6px 10px;background:var(--brand-soft);"><strong style="color:var(--ok);">Включено:</strong> электрика, котёл 9 кВт, бойлер 100 л, под газ</td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Вода и септик</strong></td>
        <td style="padding:6px 10px;"><strong style="color:var(--bad);">Нет в базовой цене</strong></td>
        <td style="padding:6px 10px;background:var(--brand-soft);"><strong style="color:var(--ok);">Включено:</strong> скважина до 40 м, насосная станция, СБО</td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Ремонт внутри</strong></td>
        <td style="padding:6px 10px;">Вагонка без покраски; <strong style="color:var(--bad);">нет с/у, пола, дверей</strong></td>
        <td style="padding:6px 10px;background:var(--brand-soft);"><strong style="color:var(--ok);">Включено:</strong> 2×ГКЛВ/имитация, ламинат, плитка, двери</td>
      </tr>
      <tr>
        <td style="padding:6px 10px;"><strong>Окна и фасад</strong></td>
        <td style="padding:6px 10px;">REHAU 60 мм, клик-фальц, покраска маслом RENNER</td>
        <td style="padding:6px 10px;background:var(--brand-soft);">ПВХ-окна, Технониколь/имитация, клик-фальц/МЧ</td>
      </tr>
    </tbody>
  </table>

  <div class="g2">
    <div class="card card--bad" style="padding:12px 15px;">
      <div class="sec-label" style="color:var(--bad);">Почему клиент сейчас этого не видит</div>
      <p style="font-size:12.5px;">На нашем сайте путаница: в калькуляторе написано, что скважина и септик не входят в «Под ключ», а в карточках «Павлинов» и «Ходакова» они уже внутри цены. У «Ходаковой» (77 м²) и «Павлинова» (105 м²) одна цена 6,5 млн, а у «Ласточкина» цены нет.</p>
    </div>
    <div class="card card--ok" style="padding:12px 15px;">
      <div class="sec-label" style="color:var(--ok);">Простое решение за 2 дня</div>
      <p style="font-size:12.5px;">Показать на каждой карточке <strong>две честные цены рядом</strong>: «Тёплый контур от 57 000 ₽/м²» и «Заезжай и живи со скважиной, СБО и ремонтом». Добавить блок сравнения и памятку «12 скрытых доплат в чужих сметах».</p>
    </div>
  </div>
  ${footer()}
</section>

<!-- ==================== СТРАНИЦА 5: САЙТЫ И ПОИСК ==================== -->
<section class="page">
  ${header(5, 'Раздел 4 · Сайты, поиск и ИИ', 'У кого что есть: наглядная таблица по 9 компаниям')}

  <p class="lead">
    Зелёная галочка — работает и приносит клиентов. Жёлтый знак — у компании это есть, но спрятано от покупателя. Красный прочерк — отсутствует.
  </p>

  <table style="margin-bottom:18px;">
    <thead>
      <tr>
        <th style="width:24%;">Компания</th>
        <th style="text-align:center;">Эскроу<br>на сайте</th>
        <th style="text-align:center;">Отзывы<br>на сайте</th>
        <th style="text-align:center;">Аэродверь /<br>тепловизор</th>
        <th style="text-align:center;">Статьи и<br>города</th>
        <th style="text-align:center;">Пиксель<br>Авито</th>
        <th style="text-align:center;">Пиксель<br>ВК</th>
        <th style="text-align:center;">MAX</th>
      </tr>
    </thead>
    <tbody>
      <tr class="tr-me">
        <td><strong>Каркас Комфорт (МЫ)</strong></td>
        <td style="text-align:center;">${dotWarn}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;"><span class="pill pill--brand">Mini App</span></td>
      </tr>
      <tr class="tr-hw">
        <td><strong>Hartwood (№1)</strong></td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
      </tr>
      <tr>
        <td><strong>Оснотек</strong> (газобетон)</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotWarn}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;"><span class="pill pill--muted">Личка</span></td>
      </tr>
      <tr>
        <td><strong>ТверьСтройка</strong></td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotWarn}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;"><span class="pill pill--muted">Личка</span></td>
      </tr>
      <tr>
        <td><strong>Гарант Строй 69</strong></td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
      </tr>
      <tr>
        <td><strong>Идеальный дом</strong></td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;"><span class="pill pill--muted">Личка</span></td>
      </tr>
      <tr>
        <td><strong>Смирнов / Глушаков</strong></td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotWarn}</td>
        <td style="text-align:center;">${dotNo}</td>
      </tr>
      <tr>
        <td><strong>Брусина / Домовёнок</strong></td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotWarn}</td>
        <td style="text-align:center;"><span class="pill pill--ok">Канал</span></td>
      </tr>
      <tr>
        <td><strong>Дачный Сезон</strong> (МО)</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotOk}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;">${dotNo}</td>
        <td style="text-align:center;"><span class="pill pill--muted">Личка</span></td>
      </tr>
    </tbody>
  </table>

  <div class="stack" style="gap:12px;">
    <div class="card card--bad">
      <div class="sec-label" style="color:var(--bad);">3 поломки на нашей стороне, которые нужно починить в первую очередь</div>
      <ul class="clean cross" style="margin-top:6px;">
        <li><strong>Старый сайт <code>karkascomfort.ru</code> всё ещё открывается отдельно.</strong> Поисковики и ИИ-ответы (Яндекс Нейро, ChatGPT) делят траст между двумя сайтами. Нужно просто настроить переадресацию (301) со старого домена на <code>каркаскомфорт.рф</code>.</li>
        <li><strong>Разный номер офиса в интернете.</strong> На новом сайте — ул. Серебряная, 12, <strong>офис 31</strong>, а на <code>строим.дом.рф</code> и в справочниках — <strong>офис 37</strong>. Нужно оставить один правильный номер везде.</li>
        <li><strong>Скрыт наш статус в ДОМ.РФ.</strong> Мы уже зарегистрированы на <code>строим.дом.рф</code> (<strong>ID 4155</strong>, эскроу Банк ДОМ.РФ, 0 нарушений сроков). Нужно вывести это на главную и карточки проектов.</li>
      </ul>
    </div>

    <div class="g2">
      <div class="card">
        <div class="sec-label">Как обойти крупные каталоги в поиске</div>
        <p>Сделать <strong>7 отдельных страниц</strong> под частые запросы (одноэтажные, барнхаусы, с террасой, до 100 м², 100–150 м², для ПМЖ, в ипотеку) и добавить 4 новых гео-раздела: <strong>Калининский округ</strong> (деревни Hartwood), <strong>Завидово</strong>, В. Волочёк и Талдом/Истра.</p>
      </div>
      <div class="card card--ok">
        <div class="sec-label" style="color:var(--ok);">ИИ-поиск (Яндекс Нейро, ChatGPT) — свободен!</div>
        <p>Ни нас, ни Hartwood ИИ пока не называет первым по Твери. Чтобы занять место #1: склеить старый домен, поднять Карты до 4.7+, выложить открытый прайс и зарегистрироваться на <strong>Лесстрой</strong> (там в Твери пусто).</p>
      </div>
    </div>
  </div>
  ${footer()}
</section>

<!-- ==================== СТРАНИЦА 6: СОЦСЕТИ, ВИДЕО И КАРТЫ ==================== -->
<section class="page">
  ${header(6, 'Раздел 5 · Соцсети, видео и Карты', 'Где толкаются все, а где можно забрать клиентов без боя')}

  <div class="g2" style="margin-bottom:16px;">
    <div class="card">
      <div class="sec-label">Где тесно (нужны клипы и реклама)</div>
      <h3>ВКонтакте</h3>
      <p style="margin-bottom:8px;">Группы есть у 14 из 18 компаний, но почти у всех — скучные картинки-рендеры. В Твери лидируют ТверьСтройка (10k+) и Hartwood (3,3k+).</p>
      <p><strong>Что сработает у нас:</strong> 3 живых VK Клипа в неделю со строек + недорогая реклама ВК (30–40 тыс. ₽/мес) на подписчиков Hartwood, Оснотека и групп коттеджных посёлков Твери.</p>
    </div>

    <div class="card card--ok">
      <div class="sec-label" style="color:var(--ok);">Где в Твери почти пусто (свободные площадки)</div>
      <ul class="clean check" style="margin-top:4px;">
        <li><strong>MAX-канал + наше Mini App:</strong> у Hartwood MAX нет вообще, остальные повесили просто кнопку чата.</li>
        <li><strong>Яндекс Дзен и Rutube:</strong> из 18 компаний их ведёт только московский «Дачный Сезон». Отлично попадают в поиск Яндекса по Твери.</li>
        <li><strong>Истории на Яндекс Картах:</strong> почти никто не делает. У нас уже готовы 3 объекта (Олбово, Гришкино, Поддубье) — осталось выложить и довести до 10.</li>
      </ul>
    </div>
  </div>

  <!-- Наглядная схема 1 поездка -> 6 площадок -->
  <div class="card card--gold" style="margin-bottom:16px;padding:18px 20px;">
    <div class="sec-label">Как вести 6 площадок без лишних затрат: 1 поездка на стройку в неделю</div>
    <p style="margin-bottom:12px;">Раз в неделю снимаем на живом объекте (2 часа, телефон + петличка): 1 длинный обход дома, 3 коротких вертикальных ролика по 40 сек (узлы, влагомер, котельная, цена), 15 фото и 1 кружок для MAX. Дальше раскладываем это на 6 площадок:</p>
    <div class="g3" style="gap:10px;">
      <div style="background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px;">
        <strong style="color:var(--brand);font-size:13px;">1. ВКонтакте</strong>
        <p style="font-size:12px;margin-top:3px;">3 вертикальных клипа + пост-карусель со стройки</p>
      </div>
      <div style="background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px;">
        <strong style="color:var(--brand);font-size:13px;">2. MAX-канал</strong>
        <p style="font-size:12px;margin-top:3px;">Кружок со стройки + 2 разбора с кнопкой в калькулятор MAX</p>
      </div>
      <div style="background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px;">
        <strong style="color:var(--brand);font-size:13px;">3. Яндекс Дзен</strong>
        <p style="font-size:12px;margin-top:3px;">1 понятная статья с реальными фото и цифрами + 3 ролика</p>
      </div>
      <div style="background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px;">
        <strong style="color:var(--brand);font-size:13px;">4. Rutube</strong>
        <p style="font-size:12px;margin-top:3px;">1 полный рум-тур (6–8 мин) под поиск Яндекса + 3 коротких</p>
      </div>
      <div style="background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px;">
        <strong style="color:var(--brand);font-size:13px;">5. YouTube</strong>
        <p style="font-size:12px;margin-top:3px;">Копия обзора и коротких видео (для клиентов из МО)</p>
      </div>
      <div style="background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px;">
        <strong style="color:var(--brand);font-size:13px;">6. Яндекс Карты</strong>
        <p style="font-size:12px;margin-top:3px;">1 новая ветка Сторис (5–6 слайдов) по сданному дому</p>
      </div>
    </div>
  </div>

  <!-- Яндекс Карты: простой план подъёма -->
  <div class="card card--brand" style="flex:1;display:flex;flex-direction:column;justify-content:space-between;">
    <div>
      <div class="sec-label" style="color:var(--gold-light);">Отдельная задача №1: поднять Яндекс Карты с 4.3 до 4.7+</div>
      <h3>Почему сейчас 4.3 и как забрать «Хорошее место»</h3>
      <p style="margin-top:6px;">На Домклик и Zoon (4.9) клиенты нас хвалят. На Яндекс Картах всего ~30 оценок, поэтому 3–4 старых негативных комментария сбили средний балл до 4.3. Чтобы выйти на <strong>4.7+</strong> и попасть в тройку лучших в поиске, нужно <strong>35–40 свежих реальных отзывов с фото</strong> за 3–5 месяцев (плавно, по 2–3 в неделю).</p>
    </div>
    <div class="g3" style="margin-top:14px;">
      <div style="background:rgba(255,255,255,.09);border-radius:8px;padding:11px 13px;">
        <strong style="color:var(--gold-light);font-size:12.5px;">Шаг А · Точка сбора №1</strong>
        <p style="font-size:12px;margin-top:3px;">Просить отзыв сразу после сборки коробки — когда человек рад, что дом вырос за 2 недели.</p>
      </div>
      <div style="background:rgba(255,255,255,.09);border-radius:8px;padding:11px 13px;">
        <strong style="color:var(--gold-light);font-size:12.5px;">Шаг Б · Папка сдачи</strong>
        <p style="font-size:12px;margin-top:3px;">Печатать QR-код на отзыве при подписании акта + спокойно обзвонить сданных за 2023–2026 гг.</p>
      </div>
      <div style="background:rgba(255,255,255,.09);border-radius:8px;padding:11px 13px;">
        <strong style="color:var(--gold-light);font-size:12.5px;">Шаг В · Витрина Карт</strong>
        <p style="font-size:12px;margin-top:3px;">Залить 8 проектов в «Товары», выложить 3 готовые Сторис и поменять ссылку на <code>каркаскомфорт.рф</code>.</p>
      </div>
    </div>
  </div>
  ${footer()}
</section>

<!-- ==================== СТРАНИЦА 7: РЕКЛАМА И ТРЕНДЫ 2027 ==================== -->
<section class="page">
  ${header(7, 'Раздел 6 · Реклама и тренды 2027', 'Сколько стоит заявка по каналам и куда вкладывать бюджет')}

  <!-- 4 тренда простыми словами -->
  <div class="g2" style="margin-bottom:16px;gap:10px;">
    <div class="card" style="padding:12px 15px;">
      <div class="sec-label">Тренд 1 · Эскроу по закону 186-ФЗ</div>
      <p>Половина домов за 6–10 млн строится в ипотеку через эскроу. Без значка эскроу на сайте и в рекламе теряем каждого второго покупателя.</p>
    </div>
    <div class="card" style="padding:12px 15px;">
      <div class="sec-label">Тренд 2 · Компактные дома 80–120 м²</div>
      <p>Люди выбирают практичный 1 этаж (2–3 спальни + кухня-гостиная + терраса). Это прямое попадание в наши лучшие проекты.</p>
    </div>
    <div class="card" style="padding:12px 15px;">
      <div class="sec-label">Тренд 3 · Живые стройки вместо рендеров</div>
      <p>Доверие дают видео прораба на объекте, проверка тепловизором/влагомером и отзывы жильцов после первой зимы со счетами за свет.</p>
    </div>
    <div class="card" style="padding:12px 15px;">
      <div class="sec-label">Тренд 4 · Не зависеть от одного Поиска</div>
      <p>Весной клик в Яндекс Поиске дорожает в 1,5 раза. Выигрывает связка: Авито + MAX Mini App + Товарная Директа + ВК + Поиск.</p>
    </div>
  </div>

  <!-- График цены заявки -->
  <div class="card" style="margin-bottom:16px;padding:16px 18px;">
    <div class="sec-label">Ориентировочная цена одной заявки по каналам (2027)</div>
    <div class="bars" style="margin-top:10px;gap:10px;">
      <div class="bar-row" style="grid-template-columns:235px 1fr 115px;">
        <div class="bar-name">Авито Про (витрина 18–24 шт.)</div>
        <div class="bar-track"><div class="bar-fill bar-fill--me" style="width:18%;"></div></div>
        <div class="bar-val">600 – 1 500 ₽</div>
      </div>
      <div class="bar-row" style="grid-template-columns:235px 1fr 115px;">
        <div class="bar-name">ВК Реклама (ретаргет + конкуренты)</div>
        <div class="bar-track"><div class="bar-fill bar-fill--me" style="width:23%;"></div></div>
        <div class="bar-val">900 – 1 900 ₽</div>
      </div>
      <div class="bar-row" style="grid-template-columns:235px 1fr 115px;">
        <div class="bar-name" style="color:var(--brand);font-weight:800;">Директ (MAX + РСЯ) → MAX Mini App</div>
        <div class="bar-track"><div class="bar-fill bar-fill--me" style="width:27%;"></div></div>
        <div class="bar-val" style="color:var(--ok);">1 100 – 2 200 ₽</div>
      </div>
      <div class="bar-row" style="grid-template-columns:235px 1fr 115px;">
        <div class="bar-name" style="color:var(--brand);font-weight:800;">Авито Реклама (факт уже 1 376 ₽!)</div>
        <div class="bar-track"><div class="bar-fill bar-fill--me" style="width:29%;"></div></div>
        <div class="bar-val" style="color:var(--ok);">1 200 – 2 400 ₽</div>
      </div>
      <div class="bar-row" style="grid-template-columns:235px 1fr 115px;">
        <div class="bar-name">Товарная Директа (готовый фид)</div>
        <div class="bar-track"><div class="bar-fill bar-fill--hw" style="width:35%;"></div></div>
        <div class="bar-val">1 500 – 2 800 ₽</div>
      </div>
      <div class="bar-row" style="grid-template-columns:235px 1fr 115px;">
        <div class="bar-name">Директ Поиск — Тверь и область</div>
        <div class="bar-track"><div class="bar-fill bar-fill--top" style="width:54%;"></div></div>
        <div class="bar-val">2 200 – 4 500 ₽</div>
      </div>
      <div class="bar-row" style="grid-template-columns:235px 1fr 115px;">
        <div class="bar-name">Директ Поиск — Север МО (чек 8–12 млн)</div>
        <div class="bar-track"><div class="bar-fill" style="width:100%;"></div></div>
        <div class="bar-val">4 500 – 8 500 ₽</div>
      </div>
    </div>
  </div>

  <!-- Нижние 2 блока -->
  <div class="g2" style="flex:1;">
    <div class="card card--dark">
      <div class="sec-label" style="color:var(--gold-light);">Экономика одного договора</div>
      <p style="margin-top:6px;">При среднем чеке дома <strong>6,8 млн ₽</strong>:</p>
      <ul class="clean" style="margin-top:8px;">
        <li><strong>~30 заявок</strong> → ~15 целевых (с участком/бюджетом) → 4–5 выездов → <strong>1 договор</strong>.</li>
        <li>Нормальная стоимость договора: <strong>90 – 130 тыс. ₽</strong> (это меньше <strong>2 %</strong> от чека при норме в ИЖС до 3 %).</li>
        <li><strong>Важно:</strong> подключить коллтрекинг (~5–7 тыс. ₽/мес), чтобы видеть звонки с рекламы — 89 % конкурентов Твери этого не делают.</li>
      </ul>
    </div>

    <div class="card card--gold">
      <div class="sec-label">Что делать в январе–феврале 2027</div>
      <ul class="clean" style="margin-top:6px;">
        <li><strong>2–10 января:</strong> ставки в Авито, РСЯ и ВК ниже на 25–35 %, а люди дома выбирают проекты. Запускаем мягкий расчёт в MAX Mini App и собираем базу.</li>
        <li><strong>С 15 января:</strong> включаем офферы <em>«Фиксация цены на весну 2027»</em> и <em>«Зимняя сборка по промёрзшей дороге»</em>.</li>
        <li><strong>В Авито Рекламе:</strong> больше не лить всё на 1 дом за 8,2 млн — вести на строительство от 57 тыс./м², на тех, кто ищет <strong>участки/септики</strong>, и догонять посетителей нашего сайта.</li>
      </ul>
    </div>
  </div>
  ${footer()}
</section>

<!-- ==================== СТРАНИЦА 8: ПОШАГОВЫЙ ПЛАН + 5 ВОПРОСОВ ==================== -->
<section class="page" style="padding:30px 44px 48px;">
  ${header(8, 'Раздел 7 · Дорожная карта', 'Понятный план действий на полгода и 5 решений для старта')}

  <div class="stack" style="gap:10px;flex:1;">
    <!-- Шаг 1 -->
    <div class="card card--ok" style="padding:12px 16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <h3 style="margin:0;font-size:15px;color:var(--brand-deep);">Шаг 1. Ближайшие 2 недели — быстрые правки почти без вложений</h3>
        <span class="pill pill--brand">Быстрый эффект</span>
      </div>
      <ul class="clean check" style="gap:4px;">
        <li style="font-size:12.3px;line-height:1.38;"><strong>Переадресация (301)</strong> со старого сайта <code>karkascomfort.ru</code> на <code>каркаскомфорт.рф</code> + единый номер офиса (31 или 37).</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Вынести эскроу на видное место:</strong> показать на сайте аккредитацию <strong>Банка ДОМ.РФ (ID 4155)</strong> и Домклик (по ФЗ-38).</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Порядок в ценах:</strong> на каждой карточке <strong>две честные цены</strong> («Тёплый контур от 57 тыс./м²» и «Заезжай и живи с сетями»).</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Вернуть 8–12 реальных отзывов</strong> с Домклик/Карт/2ГИС; выложить на Карты 3 Сторис + 8 проектов и начать сбор отзывов.</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Поставить пиксель ВК</strong>, подключить бота MAX, добавить в квиз 2 вопроса («Участок» и «Оплата»), открыть <strong>MAX-канал</strong>.</li>
      </ul>
    </div>

    <!-- Шаг 2 -->
    <div class="card card--gold" style="padding:12px 16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <h3 style="margin:0;font-size:15px;">Шаг 2. Месяцы 1–2 — обходим Hartwood по рекламе, продукту и контенту</h3>
        <span class="pill pill--gold">Рост заявок</span>
      </div>
      <ul class="clean" style="gap:4px;">
        <li style="font-size:12.3px;line-height:1.38;"><strong>Яндекс Директ (3 кампании):</strong> Поиск Тверь/Север МО (на 8 страниц городов), Товарная по готовому фиду и трафик в MAX Mini App.</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Авито Реклама + Про:</strong> равномерный показ, перехват покупателей участков/септиков, ретаргет по пикселю Авито + 18–24 карточки.</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Реклама ВК</strong> (30–40 тыс. ₽/мес на посетителей сайта и подписчиков Hartwood/Оснотека/ТверьСтройки) + <strong>коллтрекинг</strong>.</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Усилить сайт:</strong> полка «Готовые дома с участком», запись на <strong>«Открытую стройку в сб–вс»</strong>, 7 разделов каталога + <strong>Калининский р-н и Завидово</strong>.</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Доверие и видео:</strong> проверка тепловизором/аэродверью (~10–15 тыс./дом), 3 видеоотзыва жильцов и 1 съёмка в неделю на 6 площадок.</li>
      </ul>
    </div>

    <!-- Шаг 3 -->
    <div class="card" style="padding:12px 16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <h3 style="margin:0;font-size:15px;">Шаг 3. Месяцы 3–6 — закрепляемся в ТОП-3 Твери и севера МО</h3>
        <span class="pill pill--muted">К лету 2027</span>
      </div>
      <ul class="clean" style="gap:4px;">
        <li style="font-size:12.3px;line-height:1.38;"><strong>Расширить каталог до 16–20 проектов в 4 сериях</strong> («Компакт», «Комфорт», «Барн», «Простор» — убрать фамилии, добавить 2-этажные).</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Заводская покраска фасада</strong> через партнёра в Твери (закрываем последний козырь Hartwood) + эскроу в <strong>Сбере</strong>.</li>
        <li style="font-size:12.3px;line-height:1.38;"><strong>Яндекс Карты 4.7–4.8+</strong> («Хорошее место»), обгон Hartwood в ВК (3 500–4 200 подп.) и <strong>40–70 целевых заявок/мес</strong>.</li>
      </ul>
    </div>

    <!-- 5 вопросов -->
    <div class="card card--dark" style="padding:13px 16px;">
      <div class="sec-label" style="color:var(--gold-light);margin-bottom:5px;">5 вопросов к вам, чтобы запустить Шаг 1</div>
      <p style="font-size:12.2px;line-height:1.48;">
        <strong>1.</strong> Подтверждаете вывод на сайт блока про эскроу в Банке ДОМ.РФ (<code>строим.дом.рф</code> ID 4155) и Домклик?<br>
        <strong>2.</strong> Какой номер офиса верный на ул. Серебряная, 12 — <strong>31</strong> или <strong>37</strong>? Есть ли доступ к <code>karkascomfort.ru</code>?<br>
        <strong>3.</strong> Показываем на проектах сразу 2 цены («Контур» и «С сетями») и выводим на сайт готовые дома с участками?<br>
        <strong>4.</strong> Переносим 8–12 реальных отзывов на сайт и рассматриваем ли проверку тепловизором/аэродверью?<br>
        <strong>5.</strong> Пришлите <code>@username</code> бота MAX — пропишем в сайте, чтобы реклама вела прямо в мини-приложение.
      </p>
    </div>
  </div>
  ${footer()}
</section>

</body>
</html>`;

(async () => {
  fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: 'networkidle' });

  const audit = await page.evaluate(() => {
    return [...document.querySelectorAll('.page')].map((el, i) => ({
      page: i + 1,
      scrollH: el.scrollHeight,
      clientH: el.clientHeight,
      overflowY: el.scrollHeight > el.clientHeight + 2,
      overflowX: el.scrollWidth > el.clientWidth + 2,
    }));
  });

  await page.pdf({
    path: OUT_PDF,
    width: '794px',
    height: '1123px',
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });

  if (sheetOut) {
    const pages = await page.locator('.page').all();
    const shots = [];
    for (const p of pages) {
      shots.push((await p.screenshot({ type: 'jpeg', quality: 86 })).toString('base64'));
    }
    const sp = await browser.newPage({ viewport: { width: 1240, height: 1750 } });
    await sp.setContent(`<!doctype html><html><body style="margin:0;background:#111;padding:14px;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">
        ${shots.map((b) => `<img src="data:image/jpeg;base64,${b}" style="width:100%;display:block;border:1px solid #333;border-radius:6px;">`).join('')}
      </div></body></html>`);
    await sp.screenshot({ path: sheetOut, type: 'jpeg', quality: 86, fullPage: true });
  }

  await browser.close();
  const sz = (fs.statSync(OUT_PDF).size / 1024).toFixed(1);
  console.log(JSON.stringify({ pdf: OUT_PDF, sizeKB: sz, sheet: sheetOut || null, audit }, null, 2));
})();
