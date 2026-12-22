/* Генератор MAX Mini App (/max-app/) и смарт-моста (/go-max/) для Яндекс Директа.
 *
 * Строится из реальных данных сайта (projects.json, cases.json, pricing.json, site.json)
 * в дизайн-системе «Чертёж» (холодная бумага, графит, бронза, локальный Onest, без CDN).
 *
 * Особенности:
 *  - Официальный SDK MAX Bridge: https://st.max.ru/js/max-web-app.js (WebApp.ready, BackButton, HapticFeedback, initData)
 *  - Сквозная аналитика Яндекс Метрики (113852042): декодирование startapp (yclid + ym_uid + UTM),
 *    цели maxapp_open, maxapp_calc_done, maxapp_project_view, maxapp_lead
 *  - Отправка заявок в /api/lead.php с передачей WebApp.initData (сервер проверяет HMAC-SHA256
 *    и сразу присылает клиенту его расчёт в личный чат MAX)
 *  - Работает и внутри MAX WebView, и в обычном мобильном браузере (для запасной кнопки на /go-max/)
 */

import { mkdirSync, writeFileSync } from 'node:fs';

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export function buildMaxApp({ projects, cases, pricing, site, siteOrigin, outDir, leadEndpoint = '/api/lead.php' }) {
  const metrikaId = String(site.metrika || '113852042');
  const avitoPixel = site.avitoPixel ? Number(site.avitoPixel) : 0;
  const maxBot = String(site.maxBot || '').replace(/^@/, '').trim();
  const maxFallback = String(site.max || '');

  // Компактный JSON данных для Mini App (только нужные поля, без лишнего веса)
  const appData = {
    leadEndpoint,
    metrikaId: Number(metrikaId) || 113852042,
    avitoPixel,
    maxBot,
    maxFallback,
    pricing,
    projects: projects.map((p) => ({
      code: p.code,
      slug: p.slug,
      name: p.name,
      area: p.area,
      size: p.size,
      floors: p.floors,
      bedrooms: p.bedrooms || 0,
      terrace: Boolean(p.terrace),
      term: p.term || '',
      price: p.price || null,
      priceFrom: p.priceFrom || null,
      priceNote: p.priceNote || '',
      prices: p.prices || null,
      packages: p.packages || [],
      note: p.note || '',
      points: p.points || [],
      viz: (p.viz || []).slice(0, 4).map((f) => `/assets/img/clean/${f}`),
      plan: p.plan ? `/assets/img/photos/${p.plan}` : '',
    })),
    cases: cases
      .filter((c) => c.photos && c.photos.length && c.place)
      .slice(0, 8)
      .map((c) => ({
        slug: c.slug,
        title: c.title,
        place: c.place || '',
        area: c.area || null,
        term: c.term || '',
        tier: c.tier || '',
        lead: c.lead || '',
        seen: (c.seen || []).slice(0, 5),
        photos: c.photos.slice(0, 6).map((f) => `/assets/img/photos/${f}`),
      })),
  };

  const metrikaHead = metrikaId ? `
  <script>
    (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r)return;}
    k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
    (window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");
    ym(${Number(metrikaId)},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});
  </script>` : '';

  /* ============================================================
     1. MAX MINI APP (/max-app/index.html)
     ============================================================ */
  const appHtml = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <title>Каркас Комфорт — расчёт дома и проекты в MAX</title>
  <link rel="icon" href="/assets/img/favicon.svg">
  <script src="https://st.max.ru/js/max-web-app.js"></script>${metrikaHead}
  <style>
    @font-face {
      font-family: 'Onest';
      src: url('/assets/fonts/onest-wght.woff2') format('woff2');
      font-weight: 300 800;
      font-display: swap;
    }
    :root {
      --bg: #EEF0EA;
      --surface: #FFFFFF;
      --surface-2: #F6F7F3;
      --ink: #1A1D19;
      --ink-2: #4A5047;
      --muted: #6E756A;
      --line: #D4DACF;
      --brand: #1E4D33;
      --brand-2: #163A26;
      --gold: #A9721D;
      --gold-soft: rgba(169, 114, 29, 0.12);
      --danger: #9B2C20;
      --r: 14px;
      --rs: 10px;
      --safe-b: env(safe-area-inset-bottom, 0px);
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body { margin: 0; padding: 0; background: var(--bg); color: var(--ink); font: 400 15px/1.45 'Onest', -apple-system, BlinkMacSystemFont, sans-serif; }
    body { padding-bottom: calc(82px + var(--safe-b)); }
    button, input, select { font: inherit; }
    a { color: var(--brand); }

    .app { max-width: 560px; margin: 0 auto; padding: 14px 14px 24px; }

    /* Шапка */
    .hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
    .hdr-brand { display: flex; align-items: center; gap: 10px; }
    .hdr-logo { width: 34px; height: 34px; border-radius: 9px; background: var(--ink); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .hdr-logo img { width: 22px; height: 22px; display: block; }
    .hdr-title { font-size: 15px; font-weight: 700; line-height: 1.15; }
    .hdr-sub { font-size: 12px; color: var(--muted); }
    .hdr-call { display: inline-flex; align-items: center; min-height: 40px; padding: 0 12px; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); color: var(--ink); text-decoration: none; font-size: 13px; font-weight: 600; }

    /* Экран */
    .screen { display: none; }
    .screen.is-active { display: block; }

    /* Чертёжная размерная линия */
    .dim { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; font-weight: 600; color: var(--gold); letter-spacing: .01em; }
    .dim::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--gold); }
    .dim::after { content: ''; height: 1px; flex: 1; background: var(--line); }

    /* Карточки */
    .card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); padding: 16px; margin-bottom: 12px; }
    .card--dark { background: #171B17; border-color: #2A312A; color: #F4F5F0; }
    .card--dark .muted { color: #A6B0A4; }
    .card--dark .dim { color: #E2AB46; }
    .card--dark .dim::before { background: #E2AB46; }
    .card--dark .dim::after { background: rgba(255,255,255,.16); }

    h1 { font-size: 22px; line-height: 1.18; margin: 0 0 8px; letter-spacing: -.02em; }
    h2 { font-size: 18px; line-height: 1.22; margin: 0 0 8px; letter-spacing: -.01em; }
    p { margin: 0 0 10px; }
    p:last-child { margin-bottom: 0; }
    .muted { color: var(--muted); font-size: 13.5px; }

    /* Кнопки */
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 48px; padding: 12px 16px; border-radius: 12px; border: 0; background: var(--brand); color: #fff; font-weight: 600; font-size: 15px; cursor: pointer; text-decoration: none; }
    .btn:active { transform: scale(0.985); }
    .btn--gold { background: #C78A2B; color: #141714; }
    .btn--ghost { background: var(--surface-2); color: var(--ink); border: 1px solid var(--line); }
    .btn--sm { min-height: 42px; font-size: 14px; padding: 8px 14px; }

    /* Факты */
    .trust-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; }
    .trust-box { background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); border-radius: 10px; padding: 10px 8px; text-align: center; }
    .trust-box b { display: block; font-size: 14px; color: #fff; }
    .trust-box span { font-size: 11.5px; color: #B4BDB2; }

    /* Горизонтальный скролл карточек */
    .hscroll { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; }
    .hscroll::-webkit-scrollbar { display: none; }
    .mini-card { flex: 0 0 228px; scroll-snap-align: start; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; cursor: pointer; }
    .mini-card img { width: 100%; height: 132px; object-fit: cover; display: block; background: #DDE2D9; }
    .mini-card__body { padding: 10px 12px 12px; }
    .mini-card__t { font-weight: 700; font-size: 14.5px; margin-bottom: 2px; }
    .mini-card__m { font-size: 12.5px; color: var(--muted); margin-bottom: 6px; }
    .mini-card__p { font-weight: 700; font-size: 14.5px; color: var(--brand); }

    /* Калькулятор */
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .chip { min-height: 42px; padding: 8px 13px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); font-size: 14px; font-weight: 500; cursor: pointer; flex: 1 1 auto; text-align: center; }
    .chip.is-on { background: var(--ink); color: #fff; border-color: var(--ink); }
    .chip small { display: block; font-size: 11.5px; opacity: .78; font-weight: 400; }
    .range-wrap { display: flex; align-items: center; gap: 12px; margin-top: 10px; }
    .range-wrap input[type=range] { flex: 1; accent-color: var(--brand); height: 32px; }
    .range-val { min-width: 74px; text-align: right; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }

    .opt-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
    .opt-btn { min-height: 46px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); font-size: 13px; text-align: left; cursor: pointer; }
    .opt-btn.is-on { border-color: var(--brand); background: rgba(30, 77, 51, 0.1); font-weight: 600; }
    .opt-btn small { display: block; color: var(--muted); font-weight: 400; font-size: 11.5px; }

    .calc-total { position: relative; }
    .calc-sum { font-size: 26px; font-weight: 800; letter-spacing: -.02em; color: #fff; line-height: 1.1; }
    .calc-meta { font-size: 13px; color: #C2C9C0; margin: 6px 0 12px; }
    .stages { display: grid; gap: 6px; margin: 10px 0 14px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,.12); }
    .stage-row { display: flex; justify-content: space-between; font-size: 13px; color: #DDE2DC; }
    .stage-row b { font-variant-numeric: tabular-nums; color: #fff; }

    /* Список проектов и объектов */
    .grid-list { display: grid; gap: 12px; }
    .proj-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; cursor: pointer; }
    .proj-card img { width: 100%; height: 186px; object-fit: cover; display: block; background: #DDE2D9; }
    .proj-card__body { padding: 12px 14px 14px; }
    .proj-card__top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .proj-card__name { font-size: 16.5px; font-weight: 700; }
    .proj-card__code { font-size: 12px; color: var(--muted); }
    .proj-card__specs { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 10px; }
    .tag { font-size: 12px; padding: 4px 8px; border-radius: 6px; background: var(--surface-2); border: 1px solid var(--line); color: var(--ink-2); }
    .proj-card__foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .proj-card__price { font-size: 17px; font-weight: 800; color: var(--brand); }

    /* Модальная шторка (детали проекта / форма заявки) */
    .sheet-bg { position: fixed; inset: 0; background: rgba(16, 20, 16, 0.58); z-index: 50; display: none; align-items: flex-end; justify-content: center; }
    .sheet-bg.is-open { display: flex; }
    .sheet { width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; background: var(--surface); border-radius: 20px 20px 0 0; padding: 16px 16px calc(22px + var(--safe-b)); }
    .sheet__bar { width: 42px; height: 4px; border-radius: 99px; background: var(--line); margin: 0 auto 12px; }
    .sheet__hdr { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
    .sheet__close { width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface-2); font-size: 20px; line-height: 1; cursor: pointer; }
    .gallery { display: flex; gap: 8px; overflow-x: auto; margin-bottom: 12px; scroll-snap-type: x mandatory; }
    .gallery img { flex: 0 0 86%; height: 210px; object-fit: cover; border-radius: 12px; scroll-snap-align: start; background: #DDE2D9; }
    .pack-list { display: grid; gap: 8px; margin: 10px 0 14px; }
    .pack-item { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: 10px; background: var(--surface-2); border: 1px solid var(--line); font-size: 14px; }
    .pack-item b { color: var(--brand); }

    /* Форма заявки */
    .field { display: grid; gap: 6px; margin-bottom: 12px; }
    .field label { font-size: 13.5px; font-weight: 600; color: var(--ink-2); }
    .field input[type=text], .field input[type=tel] { width: 100%; min-height: 48px; padding: 10px 14px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface-2); font-size: 16px; color: var(--ink); }
    .field input:focus { outline: 2px solid var(--brand); border-color: var(--brand); background: #fff; }
    .consent { display: flex; align-items: flex-start; gap: 10px; font-size: 12.5px; color: var(--ink-2); margin: 10px 0 14px; cursor: pointer; }
    .consent input { width: 20px; height: 20px; margin-top: 1px; accent-color: var(--brand); flex-shrink: 0; }
    .err { color: var(--danger); font-size: 13px; margin-bottom: 10px; display: none; }
    .ok-box { text-align: center; padding: 12px 6px; }
    .ok-ico { width: 54px; height: 54px; border-radius: 50%; background: rgba(30,77,51,.12); color: var(--brand); display: inline-flex; align-items: center; justify-content: center; font-size: 26px; font-weight: 700; margin-bottom: 10px; }

    /* Юрблок */
    .legal { font-size: 11.5px; color: var(--muted); text-align: center; padding: 8px 6px 4px; line-height: 1.45; }

    /* Нижний таб-бар */
    .tabbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; background: rgba(255,255,255,.94); backdrop-filter: blur(12px); border-top: 1px solid var(--line); padding: 6px 8px calc(6px + var(--safe-b)); }
    .tabbar__in { max-width: 560px; margin: 0 auto; display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
    .tab { min-height: 50px; border: 0; background: transparent; border-radius: 10px; color: var(--muted); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 11.5px; font-weight: 600; cursor: pointer; }
    .tab.is-on { color: var(--brand); background: rgba(30,77,51,.09); }
    .tab svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 1.8; }
  </style>
</head>
<body>
  <div class="app">
    <header class="hdr">
      <div class="hdr-brand">
        <div class="hdr-logo"><img src="/assets/img/favicon.svg" alt=""></div>
        <div>
          <div class="hdr-title">Каркас Комфорт</div>
          <div class="hdr-sub" id="greeting">Тверь · Тверская и Московская обл.</div>
        </div>
      </div>
      <a class="hdr-call" href="tel:+79201716969">Позвонить</a>
    </header>

    <!-- ЭКРАН 1: ГЛАВНАЯ -->
    <section class="screen is-active" id="scr-home">
      <div class="card card--dark">
        <div class="dim">Калькулятор и каталог в MAX</div>
        <h1>Каркасные дома для постоянного проживания</h1>
        <p class="muted">Рассчитайте ориентировочную смету за 1 минуту или выберите готовый проект. Расчёт пришлём прямо в чат MAX.</p>
        <div style="display:grid;gap:8px;margin-top:14px;">
          <button class="btn btn--gold" type="button" data-go="calc">Рассчитать дом за 1 минуту</button>
          <button class="btn btn--ghost" type="button" data-go="projects" style="background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.18);color:#fff;">Смотреть 8 проектов с ценами</button>
        </div>
        <div class="trust-row">
          <div class="trust-box"><b>От 57 тыс. ₽/м²</b><span>тёплый контур</span></div>
          <div class="trust-box"><b>По этапам</b><span>смета в договоре</span></div>
          <div class="trust-box"><b>5 лет</b><span>гарантия</span></div>
        </div>
      </div>

      <div class="card">
        <div class="dim">Популярные проекты</div>
        <div class="hscroll" id="home-projects"></div>
      </div>

      <div class="card">
        <div class="dim">Реальные построенные дома</div>
        <div class="hscroll" id="home-cases"></div>
      </div>
    </section>

    <!-- ЭКРАН 2: КАЛЬКУЛЯТОР -->
    <section class="screen" id="scr-calc">
      <div class="card">
        <div class="dim">Шаг 1 · Площадь и этажность</div>
        <div class="chips" id="c-area-presets"></div>
        <div class="range-wrap">
          <input type="range" id="c-area" min="50" max="220" step="5" value="100" aria-label="Площадь дома">
          <div class="range-val" id="c-area-val">100 м²</div>
        </div>
        <div class="chips" id="c-floors" style="margin-top:12px;"></div>
      </div>

      <div class="card">
        <div class="dim">Шаг 2 · Комплектация</div>
        <div class="chips" id="c-tiers"></div>
      </div>

      <div class="card">
        <div class="dim">Шаг 3 · Фундамент и опции</div>
        <div class="chips" id="c-found"></div>
        <div class="opt-row" id="c-extras"></div>
      </div>

      <div class="card">
        <div class="dim">Шаг 4 · Регион строительства</div>
        <div class="chips" id="c-region">
          <button type="button" class="chip is-on" data-reg="Тверь и Тверская область">Тверь и область</button>
          <button type="button" class="chip" data-reg="Север Московской области">Север МО</button>
        </div>
      </div>

      <div class="card card--dark calc-total">
        <div class="dim">Предварительный расчёт</div>
        <div class="calc-sum" id="c-total">—</div>
        <div class="calc-meta" id="c-meta">—</div>
        <div class="stages" id="c-stages"></div>
        <button class="btn btn--gold" type="button" id="c-send">Получить подробную смету в MAX</button>
      </div>

      <div class="card">
        <div class="dim">Ближайшие проекты по площади</div>
        <div class="hscroll" id="c-similar"></div>
      </div>
    </section>

    <!-- ЭКРАН 3: ПРОЕКТЫ -->
    <section class="screen" id="scr-projects">
      <div class="card" style="padding:12px;">
        <div class="chips" id="p-filter" style="margin-top:0;">
          <button type="button" class="chip is-on" data-pf="all">Все (8)</button>
          <button type="button" class="chip" data-pf="s">До 100 м²</button>
          <button type="button" class="chip" data-pf="m">100–120 м²</button>
          <button type="button" class="chip" data-pf="l">От 120 м²</button>
        </div>
      </div>
      <div class="grid-list" id="projects-list"></div>
    </section>

    <!-- ЭКРАН 4: ПОСТРОЕННЫЕ ОБЪЕКТЫ -->
    <section class="screen" id="scr-cases">
      <div class="grid-list" id="cases-list"></div>
    </section>

    <div class="legal">
      ООО «Каркас Комфорт» · ИНН 6950240202 · ОГРН 1206900005894<br>
      <a href="/politika/" target="_blank" rel="noopener">Политика обработки персональных данных</a> ·
      <a href="/soglasie/" target="_blank" rel="noopener">Согласие на ПДн</a>
    </div>
  </div>

  <!-- МОДАЛЬНАЯ ШТОРКА ДЕТАЛЕЙ -->
  <div class="sheet-bg" id="detail-bg" aria-hidden="true">
    <div class="sheet">
      <div class="sheet__bar"></div>
      <div class="sheet__hdr">
        <h2 id="d-title" style="margin:0;"></h2>
        <button type="button" class="sheet__close" id="d-close" aria-label="Закрыть">×</button>
      </div>
      <div class="gallery" id="d-gallery"></div>
      <div id="d-body"></div>
      <div style="margin-top:14px;">
        <button type="button" class="btn" id="d-cta">Получить смету этого дома в MAX</button>
      </div>
    </div>
  </div>

  <!-- МОДАЛЬНАЯ ШТОРКА ЗАЯВКИ -->
  <div class="sheet-bg" id="lead-bg" aria-hidden="true">
    <div class="sheet">
      <div class="sheet__bar"></div>
      <div class="sheet__hdr">
        <h2 style="margin:0;">Отправить расчёт в MAX</h2>
        <button type="button" class="sheet__close" id="l-close" aria-label="Закрыть">×</button>
      </div>
      <div id="l-form-wrap">
        <p class="muted" id="l-summary" style="margin-bottom:12px;"></p>
        <form id="l-form" novalidate>
          <input type="text" name="website" value="" hidden tabindex="-1" autocomplete="off">
          <div class="field">
            <label for="l-name">Ваше имя</label>
            <input type="text" id="l-name" name="name" required autocomplete="given-name" placeholder="Как к вам обращаться">
          </div>
          <div class="field">
            <label for="l-phone">Телефон для связи</label>
            <input type="tel" id="l-phone" name="phone" required autocomplete="tel" inputmode="tel" placeholder="+7 (___) ___-__-__">
          </div>
          <label class="consent">
            <input type="checkbox" id="l-consent" name="consent" checked required>
            <span>Согласен на <a href="/soglasie/" target="_blank" rel="noopener">обработку персональных данных</a> (152-ФЗ)</span>
          </label>
          <div class="err" id="l-err"></div>
          <button type="submit" class="btn" id="l-submit">Прислать смету и перезвонить</button>
        </form>
      </div>
      <div id="l-ok-wrap" class="ok-box" style="display:none;">
        <div class="ok-ico">✓</div>
        <h2>Заявка принята</h2>
        <p class="muted" id="l-ok-text">Инженер подготовит точный расчёт и свяжется с вами в ближайшее время.</p>
        <button type="button" class="btn btn--ghost" id="l-done" style="margin-top:12px;">Вернуться в каталог</button>
      </div>
    </div>
  </div>

  <!-- НИЖНЯЯ НАВИГАЦИЯ -->
  <nav class="tabbar" aria-label="Разделы">
    <div class="tabbar__in">
      <button type="button" class="tab is-on" data-go="home">
        <svg viewBox="0 0 24 24"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/></svg>
        <span>Главная</span>
      </button>
      <button type="button" class="tab" data-go="calc">
        <svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="10" y2="17"/><line x1="14" y1="17" x2="16" y2="17"/></svg>
        <span>Расчёт</span>
      </button>
      <button type="button" class="tab" data-go="projects">
        <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/></svg>
        <span>Проекты</span>
      </button>
      <button type="button" class="tab" data-go="cases">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-6 6-3-3-4 4"/></svg>
        <span>Объекты</span>
      </button>
    </div>
  </nav>

  <script>
    const DATA = ${JSON.stringify(appData).replace(/</g, '\\u003c')};
    const WA = window.WebApp || null;
    const haptic = (lvl = 'light') => { try { WA && WA.HapticFeedback && WA.HapticFeedback.impactOccurred(lvl); } catch (_) {} };
    const money = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n)) + ' ₽';

    /* ---------- Сквозная аналитика (startapp + UTM + yclid + ym_uid) ---------- */
    function readCookie(name) {
      const prefix = name + '=';
      const hit = document.cookie.split('; ').find((c) => c.startsWith(prefix));
      return hit ? decodeURIComponent(hit.slice(prefix.length)) : '';
    }
    function decodeStartParam(raw) {
      if (!raw || !raw.startsWith('t_')) return {};
      try {
        const b64 = raw.slice(2).replace(/-/g, '+').replace(/_/g, '/');
        const pad = b64 + '='.repeat((4 - b64.length % 4) % 4);
        const bin = atob(pad);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const str = new TextDecoder().decode(bytes);
        const p = new URLSearchParams(str);
        return {
          yclid: p.get('y') || '',
          ym_uid: p.get('m') || '',
          utm_source: p.get('s') || '',
          utm_medium: p.get('d') || '',
          utm_campaign: p.get('c') || '',
          utm_content: p.get('n') || '',
          utm_term: p.get('k') || '',
        };
      } catch (_) { return {}; }
    }

    const qs = new URLSearchParams(location.search);
    const startRaw = (WA && WA.initDataUnsafe && WA.initDataUnsafe.start_param) || qs.get('startapp') || '';
    const fromStart = decodeStartParam(startRaw);
    const track = {
      yclid: qs.get('yclid') || fromStart.yclid || '',
      ym_uid: readCookie('_ym_uid') || fromStart.ym_uid || '',
      utm_source: qs.get('utm_source') || fromStart.utm_source || (WA && WA.initData ? 'max' : ''),
      utm_medium: qs.get('utm_medium') || fromStart.utm_medium || (WA && WA.initData ? 'miniapp' : ''),
      utm_campaign: qs.get('utm_campaign') || fromStart.utm_campaign || (startRaw && !startRaw.startsWith('t_') ? startRaw : ''),
      utm_content: qs.get('utm_content') || fromStart.utm_content || '',
      utm_term: qs.get('utm_term') || fromStart.utm_term || '',
    };

    function reachGoal(name, params) {
      try { if (typeof window.ym === 'function') window.ym(DATA.metrikaId, 'reachGoal', name, params || {}); } catch (_) {}
    }

    /* ---------- Инициализация MAX Bridge ---------- */
    let maxUser = null;
    try {
      if (WA) {
        WA.ready();
        maxUser = (WA.initDataUnsafe && WA.initDataUnsafe.user) || null;
        if (maxUser && maxUser.first_name) {
          document.getElementById('greeting').textContent = 'Здравствуйте, ' + maxUser.first_name;
          document.getElementById('l-name').value = maxUser.first_name;
        }
        if (WA.BackButton) {
          WA.BackButton.onClick(() => {
            if (document.getElementById('lead-bg').classList.contains('is-open')) { closeLead(); return; }
            if (document.getElementById('detail-bg').classList.contains('is-open')) { closeDetail(); return; }
            if (currentTab !== 'home') { goTab('home'); return; }
            try { WA.close(); } catch (_) {}
          });
        }
      }
    } catch (_) {}

    reachGoal('maxapp_open', { start: startRaw || 'direct' });

    function syncBackBtn() {
      try {
        if (!WA || !WA.BackButton) return;
        const need = currentTab !== 'home'
          || document.getElementById('detail-bg').classList.contains('is-open')
          || document.getElementById('lead-bg').classList.contains('is-open');
        need ? WA.BackButton.show() : WA.BackButton.hide();
      } catch (_) {}
    }

    /* ---------- Навигация по табам ---------- */
    let currentTab = 'home';
    function goTab(name) {
      currentTab = name;
      haptic('light');
      document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('is-active', s.id === 'scr-' + name));
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('is-on', t.dataset.go === name));
      window.scrollTo({ top: 0, behavior: 'instant' });
      syncBackBtn();
    }
    document.querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => goTab(el.dataset.go)));

    /* ---------- Цены проектов ---------- */
    function projBasePrice(p) {
      return (p.prices && p.prices.kontur) || p.price || p.priceFrom || Math.round(p.area * DATA.pricing.ratePerM2.standart);
    }
    function projTopPrice(p) {
      return (p.prices && p.prices.pod_kluch) || Math.round(p.area * DATA.pricing.ratePerM2.pod_kluch);
    }
    function projTerm(p) {
      if (p.term) return p.term;
      const hit = DATA.pricing.terms.find((t) => p.area <= t.maxArea);
      return hit ? hit.text : '2–3 месяца';
    }

    /* ---------- Главная: ленты ---------- */
    function renderMiniProject(p) {
      const d = document.createElement('div');
      d.className = 'mini-card';
      d.innerHTML = '<img src="' + (p.viz[0] || '') + '" alt="" loading="lazy">'
        + '<div class="mini-card__body">'
        + '<div class="mini-card__t">' + p.name + ' · ' + String(p.area).replace('.', ',') + ' м²</div>'
        + '<div class="mini-card__m">' + p.size + ' м · ' + p.bedrooms + ' сп.</div>'
        + '<div class="mini-card__p">от ' + money(projBasePrice(p)) + '</div>'
        + '</div>';
      d.addEventListener('click', () => openProject(p));
      return d;
    }
    const homeProjs = document.getElementById('home-projects');
    DATA.projects.forEach((p) => homeProjs.appendChild(renderMiniProject(p)));

    const homeCases = document.getElementById('home-cases');
    DATA.cases.slice(0, 5).forEach((c) => {
      const d = document.createElement('div');
      d.className = 'mini-card';
      d.innerHTML = '<img src="' + (c.photos[0] || '') + '" alt="" loading="lazy">'
        + '<div class="mini-card__body">'
        + '<div class="mini-card__t">' + c.title + '</div>'
        + '<div class="mini-card__m">' + c.place + '</div>'
        + '<div class="mini-card__p">' + (c.area ? c.area + ' м²' : 'Построенный дом') + '</div>'
        + '</div>';
      d.addEventListener('click', () => openCase(c));
      homeCases.appendChild(d);
    });

    /* ---------- Калькулятор ---------- */
    const calcState = {
      area: 100,
      floor: '1',
      tier: 'komfort',
      found: 'svai',
      extras: new Set(['terrace']),
      region: 'Тверь и Тверская область',
      interacted: false,
    };

    const areaPresets = document.getElementById('c-area-presets');
    DATA.pricing.examples.forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (a === 90 ? '' : '');
      b.textContent = a + ' м²';
      b.dataset.a = a;
      b.addEventListener('click', () => { calcState.area = a; document.getElementById('c-area').value = a; calcState.interacted = true; haptic(); updateCalc(); });
      areaPresets.appendChild(b);
    });
    document.getElementById('c-area').addEventListener('input', (e) => {
      calcState.area = Number(e.target.value);
      calcState.interacted = true;
      updateCalc();
    });

    const floorsEl = document.getElementById('c-floors');
    DATA.pricing.floors.forEach((fl) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (fl.id === calcState.floor ? ' is-on' : '');
      b.textContent = fl.name;
      b.dataset.fl = fl.id;
      b.addEventListener('click', () => { calcState.floor = fl.id; calcState.interacted = true; haptic(); updateCalc(); });
      floorsEl.appendChild(b);
    });

    const tiersEl = document.getElementById('c-tiers');
    DATA.pricing.tiers.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (t.id === calcState.tier ? ' is-on' : '');
      b.dataset.tier = t.id;
      b.innerHTML = t.name + '<small>' + (DATA.pricing.ratePerM2[t.id] / 1000) + ' тыс. ₽/м²</small>';
      b.addEventListener('click', () => { calcState.tier = t.id; calcState.interacted = true; haptic(); updateCalc(); });
      tiersEl.appendChild(b);
    });

    const foundEl = document.getElementById('c-found');
    DATA.pricing.foundations.forEach((f) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (f.id === calcState.found ? ' is-on' : '');
      b.dataset.found = f.id;
      b.innerHTML = f.name + '<small>' + f.note + '</small>';
      b.addEventListener('click', () => { calcState.found = f.id; calcState.interacted = true; haptic(); updateCalc(); });
      foundEl.appendChild(b);
    });

    const extrasEl = document.getElementById('c-extras');
    DATA.pricing.extras.forEach((ex) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn' + (calcState.extras.has(ex.id) ? ' is-on' : '');
      b.dataset.ex = ex.id;
      b.innerHTML = ex.name + '<small>' + ex.note + '</small>';
      b.addEventListener('click', () => {
        calcState.extras.has(ex.id) ? calcState.extras.delete(ex.id) : calcState.extras.add(ex.id);
        calcState.interacted = true;
        haptic();
        updateCalc();
      });
      extrasEl.appendChild(b);
    });

    document.querySelectorAll('#c-region .chip').forEach((b) => b.addEventListener('click', () => {
      calcState.region = b.dataset.reg;
      document.querySelectorAll('#c-region .chip').forEach((x) => x.classList.toggle('is-on', x === b));
      haptic();
      updateCalc();
    }));

    let calcGoalSent = false;
    function calcNumbers() {
      const fl = DATA.pricing.floors.find((x) => x.id === calcState.floor) || DATA.pricing.floors[0];
      const fnd = DATA.pricing.foundations.find((x) => x.id === calcState.found) || DATA.pricing.foundations[0];
      const tierObj = DATA.pricing.tiers.find((x) => x.id === calcState.tier) || DATA.pricing.tiers[0];
      const rate = DATA.pricing.ratePerM2[calcState.tier] || 68000;
      const footprint = calcState.area / (calcState.floor === '2' ? 1.85 : calcState.floor === '1.5' ? 1.45 : 1);
      let sum = calcState.area * rate * fl.factor + footprint * fnd.perM2;
      const extraNames = [];
      DATA.pricing.extras.forEach((ex) => {
        if (!calcState.extras.has(ex.id)) return;
        sum += ex.fixed ? ex.fixed : ex.perM2 * calcState.area;
        extraNames.push(ex.name);
      });
      const term = (DATA.pricing.terms.find((t) => calcState.area <= t.maxArea) || { text: '2–3 месяца' }).text;
      return { sum: Math.round(sum / 10000) * 10000, fl, fnd, tierObj, extraNames, term };
    }

    function updateCalc() {
      document.getElementById('c-area-val').textContent = calcState.area + ' м²';
      areaPresets.querySelectorAll('.chip').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.a) === calcState.area));
      floorsEl.querySelectorAll('.chip').forEach((b) => b.classList.toggle('is-on', b.dataset.fl === calcState.floor));
      tiersEl.querySelectorAll('.chip').forEach((b) => b.classList.toggle('is-on', b.dataset.tier === calcState.tier));
      foundEl.querySelectorAll('.chip').forEach((b) => b.classList.toggle('is-on', b.dataset.found === calcState.found));
      extrasEl.querySelectorAll('.opt-btn').forEach((b) => b.classList.toggle('is-on', calcState.extras.has(b.dataset.ex)));

      const r = calcNumbers();
      document.getElementById('c-total').textContent = '≈ ' + money(r.sum);
      document.getElementById('c-meta').textContent = r.tierObj.name + ' · ' + r.fl.name + ' · ' + r.fnd.name + ' · срок ' + r.term;

      const stEl = document.getElementById('c-stages');
      stEl.innerHTML = '';
      DATA.pricing.stages.forEach((s) => {
        const sh = s.share[calcState.tier] || 0;
        if (!sh) return;
        const row = document.createElement('div');
        row.className = 'stage-row';
        row.innerHTML = '<span>' + s.name + '</span><b>' + money(r.sum * sh) + '</b>';
        stEl.appendChild(row);
      });

      const simEl = document.getElementById('c-similar');
      simEl.innerHTML = '';
      DATA.projects.slice().sort((a, b) => Math.abs(a.area - calcState.area) - Math.abs(b.area - calcState.area)).slice(0, 3)
        .forEach((p) => simEl.appendChild(renderMiniProject(p)));

      if (calcState.interacted && !calcGoalSent) {
        calcGoalSent = true;
        reachGoal('maxapp_calc_done', { area: calcState.area, tier: calcState.tier });
      }
    }
    updateCalc();

    document.getElementById('c-send').addEventListener('click', () => {
      const r = calcNumbers();
      const summary = 'Дом ' + calcState.area + ' м² (' + r.fl.name + '), ' + r.tierObj.name + ', фундамент: ' + r.fnd.name
        + (r.extraNames.length ? ', опции: ' + r.extraNames.join(', ') : '')
        + ', регион: ' + calcState.region + '. Ориентир: ' + money(r.sum);
      openLead('Калькулятор MAX · ' + calcState.area + ' м² (' + r.tierObj.name + ')', summary);
    });

    function bedLabel(n) {
      const x = Math.abs(Number(n)) % 100, y = x % 10;
      if (x > 10 && x < 20) return n + ' спален';
      if (y === 1) return n + ' спальня';
      if (y >= 2 && y <= 4) return n + ' спальни';
      return n + ' спален';
    }
    /* ---------- Каталог проектов ---------- */
    function renderProjects(filter = 'all') {
      const box = document.getElementById('projects-list');
      box.innerHTML = '';
      DATA.projects.filter((p) => {
        if (filter === 's') return p.area < 100;
        if (filter === 'm') return p.area >= 100 && p.area <= 120;
        if (filter === 'l') return p.area > 120;
        return true;
      }).forEach((p) => {
        const el = document.createElement('article');
        el.className = 'proj-card';
        el.innerHTML = '<img src="' + (p.viz[0] || '') + '" alt="" loading="lazy">'
          + '<div class="proj-card__body">'
          + '<div class="proj-card__top"><div class="proj-card__name">' + p.name + '</div><div class="proj-card__code">' + p.code + '</div></div>'
          + '<div class="proj-card__specs">'
          + '<span class="tag">' + String(p.area).replace('.', ',') + ' м²</span>'
          + '<span class="tag">' + p.size + ' м</span>'
          + '<span class="tag">' + bedLabel(p.bedrooms) + '</span>'
          + (p.terrace ? '<span class="tag">Терраса</span>' : '')
          + '</div>'
          + '<div class="proj-card__foot"><div class="proj-card__price">' + (p.price ? '' : 'от ') + money(projBasePrice(p)) + '</div><span class="muted">Подробнее →</span></div>'
          + '</div>';
        el.addEventListener('click', () => openProject(p));
        box.appendChild(el);
      });
    }
    renderProjects('all');
    document.querySelectorAll('#p-filter .chip').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#p-filter .chip').forEach((x) => x.classList.toggle('is-on', x === b));
      haptic();
      renderProjects(b.dataset.pf);
    }));

    /* ---------- Построенные объекты ---------- */
    const casesBox = document.getElementById('cases-list');
    DATA.cases.forEach((c) => {
      const el = document.createElement('article');
      el.className = 'proj-card';
      el.innerHTML = '<img src="' + (c.photos[0] || '') + '" alt="" loading="lazy">'
        + '<div class="proj-card__body">'
        + '<div class="proj-card__name">' + c.title + '</div>'
        + '<div class="muted" style="margin:4px 0 8px;">' + c.place + (c.term ? ' · срок ' + c.term : '') + '</div>'
        + '<p class="muted" style="color:var(--ink-2);">' + c.lead + '</p>'
        + '</div>';
      el.addEventListener('click', () => openCase(c));
      casesBox.appendChild(el);
    });

    /* ---------- Шторка деталей проекта / объекта ---------- */
    let activeDetailPayload = { project: '', summary: '' };
    function openProject(p) {
      haptic('light');
      reachGoal('maxapp_project_view', { project: p.slug });
      document.getElementById('d-title').textContent = p.name + ' (' + p.code + ')';
      const gal = document.getElementById('d-gallery');
      gal.innerHTML = p.viz.concat(p.plan ? [p.plan] : []).map((src) => '<img src="' + src + '" alt="" loading="lazy">').join('');
      let packsHtml = '';
      if (p.packages && p.packages.length) {
        packsHtml = '<div class="pack-list">' + p.packages.map((k) => '<div class="pack-item"><span>' + k.name + '</span><b>' + money(k.price) + '</b></div>').join('') + '</div>';
      } else if (!p.priceNote) {
        packsHtml = '<div class="pack-list">'
          + '<div class="pack-item"><span>Тёплый контур</span><b>от ' + money(projBasePrice(p)) + '</b></div>'
          + '<div class="pack-item"><span>Под ключ</span><b>от ' + money(projTopPrice(p)) + '</b></div>'
          + '</div>';
      } else {
        packsHtml = '<div class="pack-list"><div class="pack-item"><span>' + p.priceNote + '</span><b>' + money(projBasePrice(p)) + '</b></div></div>';
      }
      document.getElementById('d-body').innerHTML =
        '<div class="proj-card__specs"><span class="tag">' + String(p.area).replace('.', ',') + ' м²</span><span class="tag">' + p.size + ' м</span><span class="tag">Срок ' + projTerm(p) + '</span></div>'
        + '<p class="muted" style="color:var(--ink-2);">' + p.note + '</p>' + packsHtml;
      activeDetailPayload = {
        project: 'Проект «' + p.name + '» (' + p.code + ', ' + p.area + ' м²)',
        summary: 'Запрос сметы по проекту «' + p.name + '» (' + p.code + ', ' + p.area + ' м², от ' + money(projBasePrice(p)) + ')',
      };
      document.getElementById('d-cta').textContent = 'Получить смету проекта в MAX';
      document.getElementById('detail-bg').classList.add('is-open');
      syncBackBtn();
    }

    function openCase(c) {
      haptic('light');
      reachGoal('maxapp_project_view', { object: c.slug });
      document.getElementById('d-title').textContent = c.title;
      document.getElementById('d-gallery').innerHTML = c.photos.map((src) => '<img src="' + src + '" alt="" loading="lazy">').join('');
      const seenHtml = c.seen.length ? '<ul style="padding-left:18px;margin:10px 0 0;color:var(--ink-2);font-size:13.5px;">' + c.seen.map((s) => '<li style="margin-bottom:4px;">' + s + '</li>').join('') + '</ul>' : '';
      document.getElementById('d-body').innerHTML = '<p class="muted">' + c.place + (c.term ? ' · срок ' + c.term : '') + '</p><p style="margin-top:6px;">' + c.lead + '</p>' + seenHtml;
      activeDetailPayload = {
        project: 'Построенный объект: ' + c.title,
        summary: 'Интересует расчёт аналогичного дома: ' + c.title + ' (' + c.place + ')',
      };
      document.getElementById('d-cta').textContent = 'Рассчитать такой же дом в MAX';
      document.getElementById('detail-bg').classList.add('is-open');
      syncBackBtn();
    }

    function closeDetail() { document.getElementById('detail-bg').classList.remove('is-open'); syncBackBtn(); }
    document.getElementById('d-close').addEventListener('click', closeDetail);
    document.getElementById('detail-bg').addEventListener('click', (e) => { if (e.target.id === 'detail-bg') closeDetail(); });
    document.getElementById('d-cta').addEventListener('click', () => { closeDetail(); openLead(activeDetailPayload.project, activeDetailPayload.summary); });

    /* ---------- Заявка ---------- */
    let leadContext = { project: '', summary: '' };
    function openLead(project, summary) {
      leadContext = { project, summary };
      document.getElementById('l-summary').textContent = summary;
      document.getElementById('l-form-wrap').style.display = 'block';
      document.getElementById('l-ok-wrap').style.display = 'none';
      document.getElementById('l-err').style.display = 'none';
      document.getElementById('lead-bg').classList.add('is-open');
      syncBackBtn();
    }
    function closeLead() { document.getElementById('lead-bg').classList.remove('is-open'); syncBackBtn(); }
    document.getElementById('l-close').addEventListener('click', closeLead);
    document.getElementById('l-done').addEventListener('click', () => { closeLead(); goTab('projects'); });
    document.getElementById('lead-bg').addEventListener('click', (e) => { if (e.target.id === 'lead-bg') closeLead(); });

    document.getElementById('l-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('l-err');
      errEl.style.display = 'none';
      const name = document.getElementById('l-name').value.trim();
      const phone = document.getElementById('l-phone').value.trim();
      const consent = document.getElementById('l-consent').checked;
      const digits = phone.replace(/\\D+/g, '');
      if (name.length < 2) { errEl.textContent = 'Укажите ваше имя.'; errEl.style.display = 'block'; return; }
      if (digits.length < 11) { errEl.textContent = 'Укажите номер телефона полностью (11 цифр).'; errEl.style.display = 'block'; return; }
      if (!consent) { errEl.textContent = 'Нужно согласие на обработку персональных данных.'; errEl.style.display = 'block'; return; }

      const btn = document.getElementById('l-submit');
      btn.disabled = true;
      btn.textContent = 'Отправляем...';
      try {
        const res = await fetch(DATA.leadEndpoint || '/api/lead.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            phone,
            project: leadContext.project,
            message: leadContext.summary,
            page: '/max-app/',
            consent: true,
            landing: '/max-app/',
            referrer: document.referrer || '',
            max_init_data: (WA && WA.initData) || '',
            ...track,
          }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok) throw new Error(j.error || 'Не удалось отправить заявку');
        haptic('medium');
        reachGoal('maxapp_lead', { project: leadContext.project });
        reachGoal('lead', { channel: 'max_miniapp' });
        document.getElementById('l-ok-text').textContent = j.max_reply
          ? 'Подтверждение и ваш расчёт уже отправлены в личный чат MAX. Инженер скоро свяжется по телефону ' + phone + '.'
          : 'Инженер получил ваш расчёт и свяжется по телефону ' + phone + '.';
        document.getElementById('l-form-wrap').style.display = 'none';
        document.getElementById('l-ok-wrap').style.display = 'block';
      } catch (err) {
        errEl.textContent = err.message || 'Ошибка отправки. Позвоните нам: 8 (920) 171-69-69';
        errEl.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Прислать смету и перезвонить';
      }
    });
  </script>
</body>
</html>
`;

  /* ============================================================
     2. СМАРТ-МОСТ ДЛЯ ЯНДЕКС ДИРЕКТА (/go-max/index.html)
     ============================================================ */
  const goMaxHtml = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <title>Расчёт каркасного дома в MAX — Каркас Комфорт</title>
  <link rel="icon" href="/assets/img/favicon.svg">${metrikaHead}
  <style>
    @font-face {
      font-family: 'Onest';
      src: url('/assets/fonts/onest-wght.woff2') format('woff2');
      font-weight: 300 800;
      font-display: swap;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100svh; display: flex; align-items: center; justify-content: center;
      padding: 20px 14px; background: #161A16; color: #F4F5F0;
      font: 400 15.5px/1.45 'Onest', -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .box {
      width: 100%; max-width: 440px; background: #1F241F; border: 1px solid rgba(255,255,255,.12);
      border-radius: 18px; padding: 24px 20px; box-shadow: 0 24px 60px rgba(0,0,0,.45);
    }
    .dim { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; color: #E2AB46; margin-bottom: 12px; }
    .dim::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: #E2AB46; }
    .dim::after { content: ''; height: 1px; flex: 1; background: rgba(255,255,255,.16); }
    h1 { font-size: 24px; line-height: 1.18; margin: 0 0 10px; letter-spacing: -.02em; }
    p { margin: 0 0 14px; color: #C2C9C0; font-size: 14.5px; }
    .bullets { list-style: none; padding: 0; margin: 0 0 18px; display: grid; gap: 8px; font-size: 14px; color: #E5E8E3; }
    .bullets li { display: flex; align-items: center; gap: 10px; }
    .bullets li::before { content: '✓'; color: #E2AB46; font-weight: 700; }
    .btn {
      display: flex; align-items: center; justify-content: center; width: 100%; min-height: 52px;
      padding: 12px 16px; border-radius: 12px; font-size: 15.5px; font-weight: 700; text-decoration: none;
      margin-bottom: 10px; transition: transform .15s ease;
    }
    .btn:active { transform: scale(.985); }
    .btn--main { background: #C78A2B; color: #141714; }
    .btn--alt { background: rgba(255,255,255,.08); color: #F4F5F0; border: 1px solid rgba(255,255,255,.18); font-weight: 600; }
    .legal { font-size: 11.5px; color: #8B9488; text-align: center; margin-top: 14px; line-height: 1.45; }
    .legal a { color: #B4BDB2; }
  </style>
</head>
<body>
  <main class="box">
    <div class="dim">Каркас Комфорт · Тверь, ТО и Север МО</div>
    <h1>Рассчитайте каркасный дом за 1 минуту</h1>
    <p>Выберите удобный способ: мини-приложение в мессенджере MAX пришлёт смету сразу в чат, либо откройте тот же расчёт прямо здесь.</p>
    <ul class="bullets">
      <li>Тёплый контур от 57 000 ₽/м², под ключ от 80 000 ₽/м²</li>
      <li>8 готовых проектов с планировками и реальные объекты</li>
      <li>Фиксированная смета в договоре и гарантия 5 лет</li>
    </ul>
    <a class="btn btn--main" id="btn-max" href="/max-app/">Открыть расчёт в MAX</a>
    <a class="btn btn--alt" id="btn-web" href="/max-app/">Нет MAX? Рассчитать здесь в браузере</a>
    <div class="legal">
      ООО «Каркас Комфорт» · ИНН 6950240202 · ОГРН 1206900005894<br>
      <a href="/politika/">Политика конфиденциальности</a> · <a href="/">На основной сайт</a>
    </div>
  </main>
  <script>
    (function(){
      function readCookie(n){
        var p=n+'=';
        var parts=document.cookie?document.cookie.split('; '):[];
        for(var i=0;i<parts.length;i++){if(parts[i].indexOf(p)===0)return decodeURIComponent(parts[i].slice(p.length));}
        return '';
      }
      function b64url(str){
        var bytes=new TextEncoder().encode(str), bin='';
        for(var i=0;i<bytes.length;i++) bin+=String.fromCharCode(bytes[i]);
        return btoa(bin).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
      }
      var qs=new URLSearchParams(location.search);
      var bot=(qs.get('bot')||${JSON.stringify(maxBot)}).replace(/^@/,'').trim();
      function buildUrls(){
        var p=new URLSearchParams();
        if(qs.get('yclid')) p.set('y',qs.get('yclid'));
        var ymUid=readCookie('_ym_uid'); if(ymUid) p.set('m',ymUid);
        if(qs.get('utm_source')) p.set('s',qs.get('utm_source'));
        if(qs.get('utm_medium')) p.set('d',qs.get('utm_medium'));
        if(qs.get('utm_campaign')) p.set('c',qs.get('utm_campaign'));
        if(qs.get('utm_content')) p.set('n',qs.get('utm_content'));
        if(qs.get('utm_term')) p.set('k',qs.get('utm_term'));
        var token=p.toString()?('t_'+b64url(p.toString())):'';
        var webUrl='/max-app/'+(location.search||(token?'?startapp='+encodeURIComponent(token):''));
        var maxUrl=bot?('https://max.ru/'+encodeURIComponent(bot)+(token?'?startapp='+encodeURIComponent(token):'')):webUrl;
        document.getElementById('btn-max').href=maxUrl;
        document.getElementById('btn-web').href=webUrl;
      }
      buildUrls();
      document.getElementById('btn-max').addEventListener('click',function(){buildUrls();try{ym(${Number(metrikaId)},'reachGoal','go_max_click');}catch(_){}});
      document.getElementById('btn-web').addEventListener('click',function(){buildUrls();try{ym(${Number(metrikaId)},'reachGoal','go_web_calc_click');}catch(_){}});
    })();
  </script>
</body>
</html>
`;

  mkdirSync(`${outDir}/max-app`, { recursive: true });
  mkdirSync(`${outDir}/go-max`, { recursive: true });
  writeFileSync(`${outDir}/max-app/index.html`, appHtml, 'utf8');
  writeFileSync(`${outDir}/go-max/index.html`, goMaxHtml, 'utf8');

  return { appPath: `${outDir}/max-app/index.html`, bridgePath: `${outDir}/go-max/index.html` };
}
