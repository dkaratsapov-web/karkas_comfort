#!/usr/bin/env node
/**
 * Генератор лёгкой горизонтальной презентации (16:9, 8 слайдов)
 * «Точки роста «Каркас Комфорт» на 2027 год: 5 каналов, бюджеты и медиаплан»
 * Каждый пункт — отдельный чистый слайд, в конце — медиаплан и итог денег.
 *
 * Запуск:
 *   LD_LIBRARY_PATH="/home/agywork/.local/chrome-libs/usr/lib/x86_64-linux-gnu:/home/agywork/.local/chrome-libs/lib/x86_64-linux-gnu" \
 *   NODE_PATH="/home/agywork/projects/-tourism/tools/web/node_modules" \
 *   node tools/gen-growth-plan-2027-pdf.mjs [--sheet /tmp/growth-2027-qa.jpg]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PDF = path.join(ROOT, 'docs', 'growth-plan-2027-karkas.pdf');
const FONT_WOFF2 = path.join(ROOT, 'assets', 'fonts', 'onest-wght.woff2');
const FAVICON_SVG = path.join(ROOT, 'assets', 'img', 'favicon.svg');

const fontB64 = fs.readFileSync(FONT_WOFF2).toString('base64');
const logoB64 = fs.existsSync(FAVICON_SVG) ? fs.readFileSync(FAVICON_SVG).toString('base64') : '';

const sheetIdx = process.argv.indexOf('--sheet');
const sheetOut = sheetIdx !== -1 ? process.argv[sheetIdx + 1] : '';

const TOTAL = 8;

function topbar(num, label, title, dark = false) {
  return `
  <div class="tb ${dark ? 'tb--dark' : ''}">
    <div class="tb-row">
      <div class="tb-tag"><span>${label}</span></div>
      <div class="tb-num">${String(num).padStart(2, '0')} / 0${TOTAL}</div>
    </div>
    <h2>${title}</h2>
  </div>`;
}

function bottombar(dark = false) {
  return `
  <div class="bb ${dark ? 'bb--dark' : ''}">
    <span>Каркас Комфорт · План точек роста и медиаплан 2027</span>
    <span>Декабрь 2026</span>
  </div>`;
}

function channelSlide({ num, tag, title, subtitle, actions, budgetTitle, budgetMain, budgetBreakdown, kpiLeads, kpiCpl, kpiExtra, edge }) {
  return `
<section class="slide">
  ${topbar(num, tag, title)}
  <div class="main" style="gap:18px;">
    <p style="font-size:17px;color:var(--muted);">${subtitle}</p>
    <div style="display:grid;grid-template-columns:1.38fr 1fr;gap:22px;flex:1;align-items:stretch;">
      <div class="card" style="padding:26px 28px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="kicker">Что именно делаем</div>
          <ul class="pts pts--ok" style="margin-top:12px;gap:14px;">
            ${actions.map((a) => `<li>${a}</li>`).join('')}
          </ul>
        </div>
        <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line-soft);font-size:14.5px;color:var(--brand);font-weight:700;">
          ${edge}
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="card card--brand" style="padding:22px 26px;">
          <div class="kicker" style="color:var(--gold-light);">${budgetTitle}</div>
          <div style="font-size:34px;font-weight:800;color:#fff;line-height:1.1;margin:4px 0 10px;">${budgetMain}</div>
          <div style="display:grid;gap:6px;border-top:1px solid rgba(255,255,255,.16);padding-top:10px;">
            ${budgetBreakdown.map(([k, v]) => `<div style="display:flex;justify-content:space-between;font-size:14px;color:#DCE5DE;"><span>${k}</span><strong style="color:#fff;">${v}</strong></div>`).join('')}
          </div>
        </div>

        <div class="card card--gold" style="flex:1;padding:20px 24px;display:flex;flex-direction:column;justify-content:center;gap:12px;">
          <div class="kicker" style="margin-bottom:0;">Ожидаемый результат в месяц</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div style="background:#fff;border:1px solid #E7CB94;border-radius:12px;padding:12px 14px;">
              <div style="font-size:12px;color:var(--muted);font-weight:600;">Заявки / лиды</div>
              <div style="font-size:24px;font-weight:800;color:var(--brand);margin-top:2px;">${kpiLeads}</div>
            </div>
            <div style="background:#fff;border:1px solid #E7CB94;border-radius:12px;padding:12px 14px;">
              <div style="font-size:12px;color:var(--muted);font-weight:600;">Цена заявки (CPL)</div>
              <div style="font-size:21px;font-weight:800;color:var(--ink);margin-top:4px;">${kpiCpl}</div>
            </div>
          </div>
          <div style="font-size:14px;color:var(--ink2);line-height:1.38;">${kpiExtra}</div>
        </div>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>`;
}

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Точки роста 2027: бюджеты и медиаплан — Каркас Комфорт</title>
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
    padding: 40px 56px 54px;
    display: flex;
    flex-direction: column;
  }
  .slide--dark { background: var(--dark); color: #F5F6F2; }

  .tb { margin-bottom: 20px; }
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
  .g3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 18px; }
  .g4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }

  .card { background: var(--white); border: 1px solid var(--line); border-radius: 16px; padding: 22px 24px; }
  .card--dark { background: var(--dark-card); border-color: rgba(255,255,255,.12); color: #F2F4F0; }
  .card--brand { background: var(--brand); border-color: var(--brand-deep); color: #F5F7F4; }
  .card--gold { background: var(--gold-soft); border-color: #E7CB94; }
  .card--ok { background: var(--ok-soft); border-color: #B6DEC6; }

  .kicker { font-size: 12.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: var(--gold); margin-bottom: 8px; }
  p { font-size: 15.5px; line-height: 1.46; color: var(--ink2); }
  strong { color: var(--ink); }
  .card--dark strong, .card--brand strong { color: #fff; }

  ul.pts { list-style: none; display: grid; gap: 13px; }
  ul.pts li { position: relative; padding-left: 26px; font-size: 16px; line-height: 1.42; color: var(--ink2); }
  ul.pts li::before { content: '✓'; position: absolute; left: 0; top: 0; font-size: 16px; color: var(--ok); font-weight: 800; }

  table { width: 100%; border-collapse: collapse; background: var(--white); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
  th { background: var(--dark); color: #fff; font-size: 13.5px; font-weight: 700; padding: 12px 14px; text-align: right; }
  th:first-child { text-align: left; }
  td { padding: 11px 14px; border-top: 1px solid var(--line-soft); font-size: 14.5px; text-align: right; font-variant-numeric: tabular-nums; }
  td:first-child { text-align: left; }
  tr.tr-sum td { background: var(--brand); color: #fff; font-weight: 800; font-size: 15.5px; border-top: 0; }
  tr.tr-opt td { background: #F2F4F0; color: var(--muted); font-size: 13.5px; }

  .tbl-dark { background: var(--dark-card); border-color: rgba(255,255,255,.14); }
  .tbl-dark th { background: rgba(255,255,255,.07); color: var(--gold-light); }
  .tbl-dark td { color: #E2E8E3; border-top-color: rgba(255,255,255,.10); }
  .tbl-dark strong { color: #FFFFFF; }
  .tbl-dark tr.tr-sum td { background: var(--brand); color: #fff; }

  .pill { display: inline-block; padding: 5px 14px; border-radius: 20px; font-size: 13px; font-weight: 700; }
  .pill--gold { background: var(--gold); color: #151916; }

  .big-n { font-size: 40px; font-weight: 800; line-height: 1.05; letter-spacing: -.03em; color: var(--gold-light); font-variant-numeric: tabular-nums; }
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
    <span class="pill pill--gold">План роста 2027</span>
  </div>

  <div style="max-width:980px;">
    <h1 style="font-size:54px;font-weight:800;line-height:1.08;letter-spacing:-.028em;margin-bottom:18px;">
      Пять точек роста на 2027:<br><span style="color:var(--gold-light);">каналы, бюджеты и медиаплан</span>
    </h1>
    <p style="font-size:20px;line-height:1.45;color:#C4CCC4;max-width:860px;">
      Авито Реклама, экосистема <strong style="color:#fff;">MAX</strong>, Яндекс Карты, Дзен + VC.ru и короткие видео (Reels / Клипы / Shorts) — с точным расчётом денег на старт и на сезон.
    </p>
  </div>

  <div class="g3">
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">125 – 170 тыс.</div>
      <div class="big-l">бюджет в месяц (старт янв–фев → сезон мар–июн)</div>
    </div>
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">57 – 104</div>
      <div class="big-l">целевых заявок в месяц со всех 5 точек роста</div>
    </div>
    <div class="card card--dark" style="padding:20px 24px;">
      <div class="big-n">2 – 3 договора</div>
      <div class="big-l">в месяц (доля рекламы всего 0,9–1,4 % от выручки)</div>
    </div>
  </div>
</section>

<!-- ==================== СЛАЙД 2: ТОЧКА РОСТА #1 — АВИТО ЭДС ==================== -->
${channelSlide({
  num: 2,
  tag: 'Точка роста №1 · Авито',
  title: 'Перезапуск Авито Рекламы (Avito Ads)',
  subtitle: 'Забираем горячий спрос Твери и МО, используя наш уникальный пиксель Авито (единственные из 28 СК)',
  actions: [
    '<strong>Правильная посадка:</strong> переводим трафик с 1 дорогого дома (8,2 млн) на широкое объявление «Строительство каркасных домов от 57 000 ₽/м²» и расчёт.',
    '<strong>Ретаргетинг по нашему пикселю (5460529):</strong> догоняем посетителей <code>каркаскомфорт.рф</code> прямо внутри ленты Авито.',
    '<strong>Перехват смежных аудиторий:</strong> показываемся тем, кто ищет участки ИЖС, септики, скважины и фундаменты в Тверской области.',
    '<strong>Защита от слива:</strong> равномерный показ, ограничение частоты 3–4 раза/нед на человека, фильтр чека и 4 формата креативов «Чертёж».'
  ],
  edge: 'Козырь: у 0 из 28 конкурентов в Твери нет пикселя Авито — наш подтверждённый факт уже 1 376 ₽ за лид.',
  budgetTitle: 'Бюджет канала в месяц',
  budgetMain: '35 – 50 тыс. ₽',
  budgetBreakdown: [
    ['Авито Реклама (ads.avito.ru)', '35 – 50 тыс. ₽'],
    ['Креативы «Чертёж» (генератор)', '0 ₽ (свои)'],
    ['Счётчик Авито (5460529)', '0 ₽ (установлен)']
  ],
  kpiLeads: '20 – 35',
  kpiCpl: '1 200 – 2 000 ₽',
  kpiExtra: 'Быстрый канал: первые целевые звонки и чаты идут уже на <strong>3–5 день</strong> после перезапуска.'
})}

<!-- ==================== СЛАЙД 3: ТОЧКА РОСТА #2 — MAX ==================== -->
${channelSlide({
  num: 3,
  tag: 'Точка роста №2 · Экосистема MAX',
  title: 'Канал MAX, бот и трафик на MAX Mini App 2.5',
  subtitle: 'Занимаем свободную нишу в Твери (у Hartwood и модульных цехов MAX нет) и строим свою базу клиентов',
  actions: [
    '<strong>Публичный MAX-канал «Каркас Комфорт»:</strong> 2–3 поста в неделю (живые стройки, разборы смет, кружки) — в каждом посте кнопка расчёта в Mini App.',
    '<strong>Готовый MAX Mini App 2.5:</strong> калькулятор, досье 8 проектов и 11 объектов, автоподстановка телефона из MAX и кнопка прямой лички.',
    '<strong>Трафик только из Яндекс Директа → <code>/go-max/</code>:</strong> ведём РСЯ и Поиск прямо в расчёт в MAX (ставки в январе–феврале ниже на 25–35 %).',
    '<strong>ИИ-консультант внутри Mini App и бота:</strong> 24/7 отвечает на вопросы по смете, пирогу стен и эскроу и ведёт клиента к заявке.'
  ],
  edge: 'Козырь: Mini App 2.5, бот и ИИ-консультант уже работают на сервере — 100 % бюджета идёт в Яндекс Директ.',
  budgetTitle: 'Бюджет канала в месяц',
  budgetMain: '30 тыс. ₽',
  budgetBreakdown: [
    ['Яндекс Директ → /go-max/ (РСЯ + Поиск)', '30 тыс. ₽'],
    ['Бот, ИИ-консультант и Mini App 2.5', '0 ₽ (готово)'],
    ['Ведение канала MAX (своими силами)', '0 ₽']
  ],
  kpiLeads: '14 – 24',
  kpiCpl: '1 200 – 2 100 ₽',
  kpiExtra: 'Плюс <strong>+120–220 подписчиков/мес</strong> в собственный канал, которых мы бесплатно дожимаем до договора.'
})}

<!-- ==================== СЛАЙД 4: ТОЧКА РОСТА #3 — ЯНДЕКС КАРТЫ ==================== -->
${channelSlide({
  num: 4,
  tag: 'Точка роста №3 · Геосервисы',
  title: 'Яндекс Карты: оформление, Сторис и рост рейтинга 4.3 → 4.7+',
  subtitle: 'Закрываем главное узкое место доверия на фоне 6 конкурентов с 4.9–5.0 и забираем «Хорошее место»',
  actions: [
    '<strong>Полная упаковка карточки:</strong> выкладываем 3 готовые Сторис (Олбово, Гришкино, Поддубье) и доводим до всех 11 домов + 8 проектов в «Товары».',
    '<strong>Приоритетное размещение (Яндекс Бизнес):</strong> зелёная метка и показ выше конкурентов по запросам «каркасные дома Тверь».',
    '<strong>Программа сбора и стимулирования отзывов:</strong> 8–10 реальных фотоотзывов в месяц (бонус клиенту после коробки/сдачи, QR в договоре, база 2023–2026).',
    '<strong>Защита от списаний:</strong> работаем только с живыми клиентами и геолокацией — антифрод Яндекса не сносит отзывы.'
  ],
  edge: 'Козырь: рост Карт с 4.3 до 4.7+ автоматически поднимает конверсию сайта, Директа и Авито на 15–25 %.',
  budgetTitle: 'Бюджет канала в месяц',
  budgetMain: '25 – 40 тыс. ₽',
  budgetBreakdown: [
    ['Приоритет Яндекс Бизнес (Карты)', '15 – 25 тыс. ₽'],
    ['Фонд отзывов и мотивации клиентов', '10 – 15 тыс. ₽'],
    ['Оформление Сторис и «Товаров»', '0 ₽ (сделано)']
  ],
  kpiLeads: '10 – 18',
  kpiCpl: '1 500 – 2 500 ₽',
  kpiExtra: 'Цель за 3–5 мес.: <strong>+35–40 свежих пятёрок</strong>, рейтинг <strong>4.7+</strong>, значок «Хорошее место» и выдача в Яндекс Нейро.'
})}

<!-- ==================== СЛАЙД 5: ТОЧКА РОСТА #4 — ДЗЕН И VC.RU ==================== -->
${channelSlide({
  num: 5,
  tag: 'Точка роста №4 · Экспертный контент',
  title: 'Яндекс Дзен и VC.ru: бесплатный поиск и высокий чек',
  subtitle: 'Забираем свободную контентную нишу (из 28 СК Дзен ведёт 1 московская) и попадаем в ответы ИИ',
  actions: [
    '<strong>Яндекс Дзен (2–3 статьи в неделю):</strong> разборы реальных смет, «Каркасник ПМЖ vs Модуль», «Почему 6,29 млн превращаются в 9 млн», узлы и фото со строек.',
    '<strong>Прямой трафик в воронку:</strong> в каждой статье Дзена — нативная ссылка с UTM на расчёт стоимости на сайте и в MAX Mini App.',
    '<strong>VC.ru (2 сильных разбора в месяц):</strong> статьи от лица практика без прямой рекламы (строгие правила площадки) — фокус на эскроу ДОМ.РФ и чек 8–12 млн.',
    '<strong>SEO и ИИ-поиск:</strong> статьи индексируются Яндексом и цитируются в Яндекс Нейро / ChatGPT по запросам про Тверь и север МО.'
  ],
  edge: 'Козырь: тексты собираем на реальных цифрах и сметах наших 11 объектов — без воды и без раздутого штата.',
  budgetTitle: 'Бюджет канала в месяц',
  budgetMain: '15 – 25 тыс. ₽',
  budgetBreakdown: [
    ['Редактура, фото/обложки, публикация', '10 – 15 тыс. ₽'],
    ['Промо-продвижение топ-статей в Дзене', '5 – 10 тыс. ₽'],
    ['Публикация кейсов на VC.ru', '0 ₽ (органика)']
  ],
  kpiLeads: '5 – 12',
  kpiCpl: '2 000 – 3 000 ₽',
  kpiExtra: 'Накопительный эффект: со 2–3 месяца статьи работают как <strong>бесплатный вечный источник тёплых лидов</strong>.'
})}

<!-- ==================== СЛАЙД 6: ТОЧКА РОСТА #5 — РИЛСЫ И ВИДЕО ==================== -->
${channelSlide({
  num: 6,
  tag: 'Точка роста №5 · Короткие видео',
  title: 'Рилсы и клипы: 1 выезд на стройку в неделю → 4 площадки',
  subtitle: 'Люди не верят рендерам — продают живые кадры со стройплощадки, влагомер, котельная и голос прораба',
  actions: [
    '<strong>12 коротких роликов в месяц (40–60 сек):</strong> 1 поездка в неделю на 2 часа (телефон + петличка) — снимаем сразу 3 ролика за один выезд.',
    '<strong>Темы, которые приносят заявки:</strong> «Сколько реально стоит этот дом», стяжка 70 мм и тёплый пол, разбор котельной, замер доски, обзор планировки.',
    '<strong>Кросс-постинг 1 → 4:</strong> каждый ролик публикуется в <strong>VK Клипы, YouTube Shorts, Rutube и Instagram Reels</strong>.',
    '<strong>Точечный буст в ВК:</strong> 3–4 лучших ролика ставим в рекламу ВК на подписчиков <strong>Hartwood, Woodnext, SP House и Оснотека</strong>.'
  ],
  edge: 'Козырь: закрываем отрыв в ВК и прогреваем тех, кто уже видел нас на Авито, Картах или в Директе.',
  budgetTitle: 'Бюджет канала в месяц',
  budgetMain: '20 – 25 тыс. ₽',
  budgetBreakdown: [
    ['Монтаж, субтитры и обложки (12 шт.)', '10 – 15 тыс. ₽'],
    ['Буст лучших клипов в ВК Рекламе', '10 тыс. ₽'],
    ['Съёмка на объекте (телефон + петля)', '0 ₽ (своими силами)']
  ],
  kpiLeads: '8 – 15',
  kpiCpl: '1 700 – 2 500 ₽',
  kpiExtra: 'Охват <strong>30 000 – 80 000 просмотров/мес</strong> по Твери и МО + рост узнаваемости бренда в коттеджных посёлках.'
})}

<!-- ==================== СЛАЙД 7: СВОДНЫЙ МЕДИАПЛАН (Q1–Q2 2027) ==================== -->
<section class="slide">
  ${topbar(7, 'Медиаплан · Q1–Q2 2027', 'Помесячный план бюджетов и запуска: от января к пику сезона')}
  <div class="main" style="gap:16px;">
    <table>
      <thead>
        <tr>
          <th style="width:28%;">Точка роста</th>
          <th>Январь<br><span style="font-weight:400;font-size:11.5px;color:#B5C0B7;">Старт</span></th>
          <th>Февраль<br><span style="font-weight:400;font-size:11.5px;color:#B5C0B7;">Разгон</span></th>
          <th>Март<br><span style="font-weight:400;font-size:11.5px;color:#B5C0B7;">Сезон</span></th>
          <th>Апрель<br><span style="font-weight:400;font-size:11.5px;color:#B5C0B7;">Пик</span></th>
          <th>Май<br><span style="font-weight:400;font-size:11.5px;color:#B5C0B7;">Пик</span></th>
          <th>Июнь<br><span style="font-weight:400;font-size:11.5px;color:#B5C0B7;">Пик</span></th>
          <th style="background:var(--brand-deep);">За 6 мес.</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>1. Авито Реклама (Avito Ads)</strong></td>
          <td>35 000 ₽</td><td>35 000 ₽</td><td>50 000 ₽</td><td>50 000 ₽</td><td>50 000 ₽</td><td>50 000 ₽</td><td><strong>270 000 ₽</strong></td>
        </tr>
        <tr>
          <td><strong>2. MAX (канал + бот + Директ)</strong></td>
          <td>30 000 ₽</td><td>30 000 ₽</td><td>30 000 ₽</td><td>30 000 ₽</td><td>30 000 ₽</td><td>30 000 ₽</td><td><strong>180 000 ₽</strong></td>
        </tr>
        <tr>
          <td><strong>3. Яндекс Карты + отзывы</strong></td>
          <td>25 000 ₽</td><td>25 000 ₽</td><td>40 000 ₽</td><td>40 000 ₽</td><td>40 000 ₽</td><td>40 000 ₽</td><td><strong>210 000 ₽</strong></td>
        </tr>
        <tr>
          <td><strong>4. Яндекс Дзен + VC.ru</strong></td>
          <td>15 000 ₽</td><td>15 000 ₽</td><td>25 000 ₽</td><td>25 000 ₽</td><td>25 000 ₽</td><td>25 000 ₽</td><td><strong>130 000 ₽</strong></td>
        </tr>
        <tr>
          <td><strong>5. Рилсы / Клипы / Shorts</strong></td>
          <td>20 000 ₽</td><td>20 000 ₽</td><td>25 000 ₽</td><td>25 000 ₽</td><td>25 000 ₽</td><td>25 000 ₽</td><td><strong>140 000 ₽</strong></td>
        </tr>
        <tr class="tr-sum">
          <td>ИТОГО бюджет в месяц</td>
          <td>125 000 ₽</td><td>125 000 ₽</td><td>170 000 ₽</td><td>170 000 ₽</td><td>170 000 ₽</td><td>170 000 ₽</td><td>930 000 ₽</td>
        </tr>
        <tr class="tr-opt">
          <td>План целевых заявок (шт.)</td>
          <td>45–60</td><td>55–70</td><td>70–95</td><td>75–104</td><td>75–104</td><td>70–97</td><td><strong>390–530 шт.</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="g3">
      <div class="card card--ok" style="padding:15px 18px;">
        <div class="kicker" style="color:var(--ok);margin-bottom:4px;">Январь – Февраль (125 тыс./мес)</div>
        <p style="font-size:14px;">Ставки ниже на 25–35 %. Перезапускаем Авито, запускаем MAX через Директ, начинаем набор отзывов и контента.</p>
      </div>
      <div class="card card--gold" style="padding:15px 18px;">
        <div class="kicker" style="margin-bottom:4px;">Март – Июнь (170 тыс./мес)</div>
        <p style="font-size:14px;">Усиливаем рабочие связки в сезон, выходим на рейтинг Карт <strong>4.7+</strong> и стабильные <strong>75–104 лидов/мес</strong>.</p>
      </div>
      <div class="card" style="padding:15px 18px;">
        <div class="kicker" style="color:var(--blue);margin-bottom:4px;">Опция контроля (+6 тыс./мес)</div>
        <p style="font-size:14px;"><strong>Коллтрекинг</strong> покажет, какой именно канал дал звонок — отсечёт неэффективные расходы с 1-й недели.</p>
      </div>
    </div>
  </div>
  ${bottombar()}
</section>

<!-- ==================== СЛАЙД 8: ИТОГ ДЕНЕГ И ОКУПАЕМОСТЬ ==================== -->
<section class="slide slide--dark">
  ${topbar(8, 'Итог денег · Финансы 2027', 'Сколько нужно денег и что они приносят бизнесу', true)}
  <div class="main" style="gap:18px;">
    <table class="tbl-dark">
      <thead>
        <tr>
          <th style="width:34%;">Канал (точка роста)</th>
          <th>Старт (Янв–Фев)</th>
          <th>Сезон (Мар–Июн)</th>
          <th>Заявок / мес</th>
          <th>Средний CPL</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>1. Авито Реклама (Avito Ads)</strong></td><td>35 000 ₽</td><td>50 000 ₽</td><td>20 – 35</td><td>1 200 – 2 000 ₽</td></tr>
        <tr><td><strong>2. Канал MAX + бот + Директ → Mini App</strong></td><td>30 000 ₽</td><td>30 000 ₽</td><td>14 – 24</td><td>1 200 – 2 100 ₽</td></tr>
        <tr><td><strong>3. Яндекс Карты + оформление + отзывы</strong></td><td>25 000 ₽</td><td>40 000 ₽</td><td>10 – 18</td><td>1 500 – 2 500 ₽</td></tr>
        <tr><td><strong>4. Яндекс Дзен + VC.ru</strong></td><td>15 000 ₽</td><td>25 000 ₽</td><td>5 – 12</td><td>2 000 – 3 000 ₽</td></tr>
        <tr><td><strong>5. Рилсы (VK Клипы, Shorts, Rutube, Reels)</strong></td><td>20 000 ₽</td><td>25 000 ₽</td><td>8 – 15</td><td>1 700 – 2 500 ₽</td></tr>
        <tr class="tr-sum">
          <td>ИТОГО по 5 точкам роста</td>
          <td>125 000 ₽/мес</td>
          <td>170 000 ₽/мес</td>
          <td>57 – 104 / мес</td>
          <td>~1 800 – 2 200 ₽</td>
        </tr>
      </tbody>
    </table>

    <div class="g4">
      <div class="card card--dark" style="padding:18px 20px;">
        <div class="kicker" style="color:var(--gold-light);margin-bottom:4px;">Бюджет за 6 мес.</div>
        <div class="big-n" style="font-size:32px;">930 тыс. ₽</div>
        <div class="big-l" style="font-size:13px;">+36 тыс. ₽ с коллтрекингом за полгода</div>
      </div>
      <div class="card card--dark" style="padding:18px 20px;">
        <div class="kicker" style="color:var(--gold-light);margin-bottom:4px;">План договоров</div>
        <div class="big-n" style="font-size:32px;">10 – 15 шт.</div>
        <div class="big-l" style="font-size:13px;">при конверсии 2,5–3 % из 390–530 заявок</div>
      </div>
      <div class="card card--dark" style="padding:18px 20px;">
        <div class="kicker" style="color:var(--gold-light);margin-bottom:4px;">Цена 1 договора</div>
        <div class="big-n" style="font-size:32px;">62 – 93 тыс.</div>
        <div class="big-l" style="font-size:13px;">всего 0,9–1,4 % от чека 6,8 млн ₽</div>
      </div>
      <div class="card card--brand" style="padding:18px 20px;">
        <div class="kicker" style="color:var(--gold-light);margin-bottom:4px;">Прогноз выручки</div>
        <div class="big-n" style="font-size:32px;color:#fff;">68 – 102 млн</div>
        <div class="big-l" style="font-size:13px;color:#DCE5DE;">за Q1–Q2 2027 (окупаемость с 1-го дома)</div>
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
    const sp = await browser.newPage({ viewport: { width: 1320, height: 1500 } });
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
