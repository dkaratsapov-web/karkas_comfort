/* Генератор MAX Mini App (/max-app/) и смарт-моста (/go-max/) для Яндекс Директа.
 *
 * Версия 2.0: нативный светлый архитектурный интерфейс (эволюция «Чертёж» без AI-слопа),
 * Full-Bleed фото реального построенного дома на 1-м экране, липкая плавающая панель цены
 * в калькуляторе, 1-строчные фильтры, свайп-галерея со счётчиком и вкладкой «Планировка»,
 * рабочие табы комплектаций проектов и плавающий стеклянный таббар.
 *
 * Сохраняет всю логику MAX Bridge (WebApp.ready, BackButton, HapticFeedback, initData),
 * сквозную аналитику Яндекс Метрики (113852042: startapp -> yclid/ym_uid/UTM) и 152-ФЗ.
 */

import { mkdirSync, writeFileSync } from 'node:fs';

export function buildMaxApp({ projects, cases, pricing, site, outDir, leadEndpoint = '/api/lead.php' }) {
  const metrikaId = String(site.metrika || '113852042');
  const avitoPixel = site.avitoPixel ? Number(site.avitoPixel) : 0;
  const maxBot = String(site.maxBot || '').replace(/^@/, '').trim();
  const maxFallback = String(site.max || '');

  const normalizedCases = cases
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
    }));

  const normalizedProjects = projects.map((p) => ({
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
    packages: (p.packages || []).map((k) => ({
      name: k.name,
      size: k.size || p.size,
      price: k.price,
      note: k.note || '',
      includes: (k.includes || []).slice(0, 6),
      viz: (k.viz || []).slice(0, 4).map((f) => `/assets/img/clean/${f}`),
      plan: k.plan ? `/assets/img/photos/${k.plan}` : '',
    })),
    note: p.note || '',
    points: p.points || [],
    viz: (p.viz || []).slice(0, 4).map((f) => `/assets/img/clean/${f}`),
    plan: p.plan ? `/assets/img/photos/${p.plan}` : '',
  }));

  // Выбираем реальное фото построенного дома для Hero (приоритет: Олбово 140 м² или Гришкино 117 м²)
  const heroCase =
    normalizedCases.find((c) => c.slug === 'obekt-4') ||
    normalizedCases.find((c) => c.slug === 'obekt-5') ||
    normalizedCases[0] ||
    null;
  const heroPhoto = heroCase
    ? heroCase.photos[0]
    : (normalizedProjects[0] && normalizedProjects[0].viz[0]) || '/assets/img/clean/olbovo-viz-01.jpg';
  const heroBadge = heroCase
    ? `${heroCase.title}${heroCase.area && !heroCase.title.includes(String(heroCase.area)) ? ` · ${heroCase.area} м²` : ''}`
    : 'Реальные объекты в Твери';
  const heroCaseSlug = heroCase ? heroCase.slug : '';

  const appData = {
    leadEndpoint,
    metrikaId: Number(metrikaId) || 113852042,
    avitoPixel,
    maxBot,
    maxFallback,
    heroCaseSlug,
    pricing,
    projects: normalizedProjects,
    cases: normalizedCases,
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
     1. MAX MINI APP 2.0 (/max-app/index.html)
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
      --bg:           #F5F6F2;
      --surface:      #FFFFFF;
      --surface-2:    #ECEFE9;
      --ink:          #141815;
      --ink-2:        #3F4640;
      --muted:        #5C645D;
      --brand:        #193B29;
      --brand-press:  #122C1E;
      --brand-soft:   #E5ECE7;
      --accent:       #8F601C;
      --danger:       #A62B20;
      --line:         rgba(20, 24, 21, 0.08);
      --line-strong:  rgba(20, 24, 21, 0.16);
      --glass:        rgba(255, 255, 255, 0.88);
      --scrim:        linear-gradient(180deg, rgba(20,24,21,0.18) 0%, rgba(20,24,21,0.03) 36%, rgba(20,24,21,0.68) 72%, rgba(20,24,21,0.90) 100%);
      --sh-card:      0 1px 2px rgba(20,24,21,0.04), 0 10px 24px -18px rgba(20,24,21,0.22);
      --sh-float:     0 10px 30px -8px rgba(20,24,21,0.18), 0 1px 3px rgba(20,24,21,0.08);
      --r-card:       18px;
      --r-ctrl:       12px;
      --r-pill:       999px;
      --r-sheet:      24px;
      --ease:         cubic-bezier(0.22, 1, 0.36, 1);
      --safe-t:       env(safe-area-inset-top, 0px);
      --safe-b:       env(safe-area-inset-bottom, 0px);
      --tabbar-h:     62px;
    }
    @media (prefers-reduced-transparency: reduce) {
      :root { --glass: #FFFFFF; }
    }

    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0; padding: 0;
      background: var(--bg); color: var(--ink);
      font: 400 15px/1.45 'Onest', -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    body.sheet-open { overflow: hidden; }
    body::after {
      content: ''; position: fixed; left: 0; right: 0; bottom: 0; height: calc(28px + var(--safe-b));
      z-index: 32; pointer-events: none;
      background: linear-gradient(to top, var(--bg) 55%, rgba(245, 246, 242, 0));
    }
    button, input { font: inherit; color: inherit; }
    a { color: var(--brand); }
    img { display: block; }
    .tnum { font-variant-numeric: tabular-nums; }

    /* Компактная sticky-шапка */
    .topbar {
      position: sticky; top: 0; z-index: 30;
      background: rgba(245, 246, 242, 0.88);
      backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--line);
    }
    .topbar__in {
      max-width: 560px; margin: 0 auto;
      padding: calc(8px + var(--safe-t)) 14px 8px;
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .brand__mark {
      width: 34px; height: 34px; border-radius: 10px;
      background: var(--brand); flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
    }
    .brand__mark img { width: 20px; height: 20px; }
    .brand__txt { min-width: 0; }
    .brand__name { font-size: 14.5px; font-weight: 700; line-height: 1.15; letter-spacing: -0.01em; }
    .brand__sub { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .call-btn {
      display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0;
      min-height: 44px; padding: 0 14px; border-radius: var(--r-pill);
      background: var(--surface); border: 1px solid var(--line-strong);
      color: var(--ink); text-decoration: none; font-size: 13px; font-weight: 600;
      transition: transform 150ms var(--ease), background 150ms var(--ease);
    }
    .call-btn:active { transform: scale(0.96); background: var(--surface-2); }
    .call-btn svg { width: 15px; height: 15px; stroke: var(--brand); fill: none; stroke-width: 1.8; }

    /* Главный контейнер */
    .app {
      max-width: 560px; margin: 0 auto;
      padding: 12px 14px calc(94px + var(--safe-b));
    }
    .screen { display: none; }
    .screen.is-active { display: block; animation: screenIn 240ms var(--ease) both; }
    #scr-calc { padding-bottom: 92px; }
    @keyframes screenIn {
      from { opacity: 0; transform: translateY(8px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-reduced-motion: reduce) {
      .screen.is-active { animation: none; }
    }

    h1 { font-size: 24px; font-weight: 700; line-height: 1.15; letter-spacing: -0.02em; margin: 0; }
    h2 { font-size: 18.5px; font-weight: 700; line-height: 1.2; letter-spacing: -0.015em; margin: 0; }
    h3 { font-size: 17px; font-weight: 700; line-height: 1.22; letter-spacing: -0.01em; margin: 0; }
    p { margin: 0; }
    .screen-sub { font-size: 13.5px; color: var(--muted); margin: 4px 0 14px; }
    .muted { color: var(--muted); font-size: 13px; }

    /* Базовые карточки */
    .card {
      background: var(--surface); border: 1px solid var(--line);
      border-radius: var(--r-card); padding: 16px; margin-bottom: 12px;
      box-shadow: var(--sh-card);
    }

    /* Кнопки */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      width: 100%; min-height: 50px; padding: 12px 18px;
      border-radius: var(--r-ctrl); border: 0; cursor: pointer; text-decoration: none;
      background: var(--brand); color: #FFFFFF; font-size: 15px; font-weight: 700;
      transition: transform 150ms var(--ease), background 150ms var(--ease);
    }
    .btn:active { transform: scale(0.98); background: var(--brand-press); }
    .btn:disabled { opacity: 0.65; }
    .btn--white { background: #FFFFFF; color: var(--ink); }
    .btn--white:active { background: #EEF1EC; }
    .btn--soft { background: var(--surface-2); color: var(--ink); font-weight: 600; }
    .btn--soft:active { background: #E1E5DD; }
    .btn svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 1.8; flex-shrink: 0; }

    /* ===== ЭКРАН 1: ГЛАВНАЯ ===== */
    .hero {
      position: relative; border-radius: 20px; overflow: hidden;
      height: clamp(370px, 53dvh, 450px);
      background: #222924; box-shadow: var(--sh-card); margin-bottom: 12px;
    }
    .hero__img { width: 100%; height: 100%; object-fit: cover; object-position: center 42%; }
    .hero::after { content: ''; position: absolute; inset: 0; background: var(--scrim); pointer-events: none; }
    .hero__badge {
      position: absolute; top: 14px; left: 14px; z-index: 2;
      min-height: 34px; padding: 6px 12px; border-radius: var(--r-pill); border: 0;
      background: rgba(20, 24, 21, 0.56); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      color: #FFFFFF; font-size: 12px; font-weight: 500; cursor: pointer;
      display: inline-flex; align-items: center; gap: 6px;
    }
    .hero__badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #8CE0A9; }
    .hero__body { position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; padding: 18px; }
    .hero__title { font-size: 26px; font-weight: 700; line-height: 1.12; letter-spacing: -0.025em; color: #FFFFFF; margin-bottom: 6px; }
    .hero__sub { font-size: 13.5px; line-height: 1.4; color: rgba(255,255,255,0.88); margin-bottom: 14px; max-width: 34ch; }

    .facts {
      background: var(--surface); border: 1px solid var(--line); border-radius: 16px;
      display: grid; grid-template-columns: repeat(3, 1fr); margin-bottom: 22px;
      box-shadow: var(--sh-card);
    }
    .facts__cell { padding: 12px 6px; text-align: center; }
    .facts__cell + .facts__cell { border-left: 1px solid var(--line); }
    .facts__val { display: block; font-size: 14px; font-weight: 700; color: var(--ink); line-height: 1.2; }
    .facts__lbl { display: block; font-size: 11.5px; color: var(--muted); margin-top: 2px; }

    .sec-hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
    .sec-link {
      min-height: 44px; padding: 0 4px; border: 0; background: none; cursor: pointer;
      color: var(--brand); font-size: 14px; font-weight: 600;
      display: inline-flex; align-items: center; gap: 4px;
    }

    /* Горизонтальная лента */
    .hscroll {
      display: flex; gap: 12px; overflow-x: auto;
      margin: 0 -14px 22px; padding: 2px 14px 6px;
      scroll-snap-type: x mandatory; scroll-padding-left: 14px;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .hscroll::-webkit-scrollbar { display: none; }
    .rail-card {
      flex: 0 0 256px; scroll-snap-align: start;
      background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-card);
      overflow: hidden; box-shadow: var(--sh-card); cursor: pointer;
      transition: transform 160ms var(--ease);
    }
    .rail-card:active { transform: scale(0.985); }
    .rail-card__media { position: relative; aspect-ratio: 16 / 10; background: var(--surface-2); overflow: hidden; }
    .rail-card__media img { width: 100%; height: 100%; object-fit: cover; }
    .rail-card__body { padding: 12px 14px 14px; }
    .rail-card__title { font-size: 15.5px; font-weight: 700; color: var(--ink); margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rail-card__meta { font-size: 12.5px; color: var(--muted); margin-bottom: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rail-card__price { font-size: 16px; font-weight: 800; color: var(--brand); line-height: 1.15; }
    .rail-card__note { font-size: 11.5px; color: var(--muted); margin-top: 2px; }

    .badge-area {
      position: absolute; top: 10px; left: 10px;
      padding: 4px 10px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.72); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      color: #FFFFFF; font-size: 12px; font-weight: 700;
    }
    .badge-pack {
      position: absolute; top: 10px; right: 10px;
      padding: 4px 10px; border-radius: var(--r-pill);
      background: rgba(255, 255, 255, 0.92);
      color: var(--ink); font-size: 11.5px; font-weight: 600;
    }
    .badge-photos {
      position: absolute; right: 10px; bottom: 10px;
      padding: 4px 9px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.72); color: #FFFFFF;
      font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 5px;
    }
    .badge-photos svg { width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 1.7; }

    /* Карточка просмотра стройки в выходные */
    .visit-card {
      background: var(--brand-soft); border: 1px solid rgba(25, 59, 41, 0.12);
      border-radius: var(--r-card); padding: 18px; margin-bottom: 8px;
    }
    .visit-card p { font-size: 13.5px; color: var(--ink-2); margin: 6px 0 14px; line-height: 1.45; }

    /* ===== ЭКРАН 2: КАЛЬКУЛЯТОР ===== */
    .step-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
    .step-hdr { display: flex; align-items: baseline; gap: 8px; }
    .step-idx { font-size: 12.5px; font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
    .area-big { font-size: 26px; font-weight: 800; color: var(--brand); letter-spacing: -0.02em; line-height: 1.05; }

    /* Кастомный ползунок */
    .slider-box { padding: 4px 0 2px; }
    input[type=range].kk-range {
      -webkit-appearance: none; appearance: none; width: 100%; height: 40px;
      background: transparent; cursor: pointer; margin: 0;
    }
    input[type=range].kk-range::-webkit-slider-runnable-track {
      height: 6px; border-radius: 99px;
      background: linear-gradient(to right, var(--brand) var(--pct, 30%), var(--surface-2) var(--pct, 30%));
    }
    input[type=range].kk-range::-webkit-slider-thumb {
      -webkit-appearance: none; appearance: none;
      width: 26px; height: 26px; border-radius: 50%; margin-top: -10px;
      background: #FFFFFF; border: 2.5px solid var(--brand);
      box-shadow: 0 2px 8px rgba(20, 24, 21, 0.22);
    }
    input[type=range].kk-range::-moz-range-track {
      height: 6px; border-radius: 99px; background: var(--surface-2);
    }
    input[type=range].kk-range::-moz-range-progress {
      height: 6px; border-radius: 99px; background: var(--brand);
    }
    input[type=range].kk-range::-moz-range-thumb {
      width: 26px; height: 26px; border-radius: 50%;
      background: #FFFFFF; border: 2.5px solid var(--brand);
      box-shadow: 0 2px 8px rgba(20, 24, 21, 0.22);
    }
    .slider-bounds { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--muted); margin-top: -4px; }

    .preset-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 10px; }
    .preset-btn {
      min-height: 44px; border-radius: 10px; border: 1px solid var(--line-strong);
      background: var(--surface); color: var(--ink-2); font-size: 13.5px; font-weight: 600; cursor: pointer;
      transition: background 150ms var(--ease), color 150ms var(--ease), border-color 150ms var(--ease);
    }
    .preset-btn.is-on { background: var(--ink); border-color: var(--ink); color: #FFFFFF; }

    .divider { height: 1px; background: var(--line); margin: 14px 0; }

    /* iOS-сегмент */
    .seg {
      display: grid; gap: 4px; padding: 4px;
      background: var(--surface-2); border-radius: 12px;
    }
    .seg--3 { grid-template-columns: repeat(3, 1fr); }
    .seg--2 { grid-template-columns: repeat(2, 1fr); }
    .seg__btn {
      min-height: 44px; border: 0; border-radius: 9px; padding: 6px 4px;
      background: transparent; color: var(--ink-2); font-size: 13.5px; font-weight: 600;
      cursor: pointer; line-height: 1.2;
      transition: background 180ms var(--ease), color 180ms var(--ease), box-shadow 180ms var(--ease);
    }
    .seg__btn small { display: block; font-size: 11px; font-weight: 400; color: var(--muted); margin-top: 1px; }
    .seg__btn.is-on {
      background: var(--surface); color: var(--ink); font-weight: 700;
      box-shadow: 0 1px 3px rgba(20, 24, 21, 0.10);
    }

    /* Радио-карточки комплектаций */
    .tier-list { display: grid; gap: 8px; }
    .tier-btn {
      width: 100%; min-height: 60px; padding: 12px 14px;
      border-radius: var(--r-ctrl); border: 1.5px solid var(--line); background: var(--surface);
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      text-align: left; cursor: pointer;
      transition: border-color 160ms var(--ease), background 160ms var(--ease);
    }
    .tier-btn__name { font-size: 15px; font-weight: 700; color: var(--ink); }
    .tier-btn__note { font-size: 12.5px; color: var(--muted); margin-top: 2px; line-height: 1.3; }
    .tier-btn__r { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
    .tier-btn__rate { font-size: 13.5px; font-weight: 700; color: var(--ink); white-space: nowrap; }
    .radio-dot {
      width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0;
      border: 1.8px solid var(--line-strong); background: var(--surface); position: relative;
    }
    .tier-btn.is-on { border-color: var(--brand); background: var(--brand-soft); }
    .tier-btn.is-on .radio-dot { border-color: var(--brand); background: var(--brand); }
    .tier-btn.is-on .radio-dot::after {
      content: ''; position: absolute; inset: 5px; border-radius: 50%; background: #FFFFFF;
    }

    /* Плитки опций 2x2 */
    .opt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
    .opt-tile {
      position: relative; min-height: 66px; padding: 11px 32px 11px 12px;
      border-radius: var(--r-ctrl); border: 1.5px solid var(--line); background: var(--surface);
      text-align: left; cursor: pointer;
      transition: border-color 160ms var(--ease), background 160ms var(--ease);
    }
    .opt-tile__name { display: block; font-size: 13.5px; font-weight: 600; color: var(--ink); line-height: 1.25; }
    .opt-tile__price { display: block; font-size: 12px; color: var(--muted); margin-top: 4px; }
    .opt-tile__chk {
      position: absolute; top: 10px; right: 10px;
      width: 18px; height: 18px; border-radius: 50%;
      border: 1.5px solid var(--line-strong); display: flex; align-items: center; justify-content: center;
    }
    .opt-tile__chk svg { width: 11px; height: 11px; stroke: #FFF; fill: none; stroke-width: 2.5; opacity: 0; }
    .opt-tile.is-on { border-color: var(--brand); background: var(--brand-soft); }
    .opt-tile.is-on .opt-tile__chk { border-color: var(--brand); background: var(--brand); }
    .opt-tile.is-on .opt-tile__chk svg { opacity: 1; }

    /* Светлый аккордеон этапов */
    .stages-toggle {
      width: 100%; min-height: 44px; border: 0; background: none; padding: 0;
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      text-align: left; cursor: pointer;
    }
    .stages-toggle__sub { display: block; font-size: 12.5px; color: var(--muted); margin-top: 2px; font-weight: 400; }
    .stages-chev {
      width: 34px; height: 34px; border-radius: 50%; background: var(--surface-2);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
      transition: transform 240ms var(--ease);
    }
    .stages-chev svg { width: 16px; height: 16px; stroke: var(--ink); fill: none; stroke-width: 1.8; }
    .stages-card.is-open .stages-chev { transform: rotate(180deg); }
    .stages-body { display: none; padding-top: 14px; }
    .stages-card.is-open .stages-body { display: block; }
    .stages-bar { display: flex; gap: 2px; height: 6px; border-radius: 99px; overflow: hidden; margin-bottom: 14px; }
    .stage-row {
      display: flex; align-items: baseline; justify-content: space-between; gap: 10px;
      padding: 7px 0; border-top: 1px solid var(--line); font-size: 13.5px;
    }
    .stage-row:first-of-type { border-top: 0; padding-top: 0; }
    .stage-row__r { display: flex; align-items: baseline; gap: 8px; flex-shrink: 0; }
    .stage-row__pct { font-size: 12px; color: var(--muted); }
    .stage-row__val { font-weight: 700; color: var(--ink); }
    .stages-hint { font-size: 12px; color: var(--muted); margin-top: 10px; line-height: 1.4; }

    /* Липкая плавающая плашка цены калькулятора */
    .calc-dock {
      position: fixed; left: 12px; right: 12px;
      bottom: calc(var(--tabbar-h) + var(--safe-b) + 18px);
      max-width: 536px; margin: 0 auto; z-index: 35;
      background: var(--glass); backdrop-filter: blur(18px) saturate(160%); -webkit-backdrop-filter: blur(18px) saturate(160%);
      border: 1px solid rgba(25, 59, 41, 0.16); border-radius: 18px; box-shadow: var(--sh-float);
      padding: 10px 10px 10px 14px;
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      opacity: 0; transform: translateY(16px); pointer-events: none;
      transition: opacity 220ms var(--ease), transform 260ms var(--ease);
    }
    .calc-dock.is-visible { opacity: 1; transform: translateY(0); pointer-events: auto; }
    .calc-dock__info {
      border: 0; background: none; padding: 2px 0; text-align: left; cursor: pointer;
      min-width: 0; flex: 1;
    }
    .calc-dock__sum {
      display: block; font-size: 20px; font-weight: 800; letter-spacing: -0.02em;
      color: var(--ink); line-height: 1.1; transition: color 220ms var(--ease);
    }
    .calc-dock__sum.is-bump { color: var(--brand); }
    .calc-dock__meta {
      display: block; font-size: 12px; color: var(--muted); margin-top: 2px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .calc-dock__cta {
      min-height: 46px; padding: 0 16px; border-radius: 12px; border: 0; flex-shrink: 0;
      background: var(--brand); color: #FFFFFF; font-size: 14px; font-weight: 700;
      white-space: nowrap; cursor: pointer;
      transition: transform 150ms var(--ease), background 150ms var(--ease);
    }
    .calc-dock__cta:active { transform: scale(0.97); background: var(--brand-press); }

    /* ===== ЭКРАН 3 и 4: ПРОЕКТЫ И ПОСТРОЕНО ===== */
    .filter-strip {
      display: flex; flex-wrap: nowrap; gap: 8px; overflow-x: auto;
      margin: 12px -14px 14px; padding: 2px 14px;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .filter-strip::-webkit-scrollbar { display: none; }
    .pill {
      flex: 0 0 auto; min-height: 44px; padding: 0 16px;
      border-radius: var(--r-pill); border: 1px solid var(--line-strong);
      background: var(--surface); color: var(--ink-2); font-size: 14px; font-weight: 600;
      white-space: nowrap; cursor: pointer;
      transition: background 150ms var(--ease), color 150ms var(--ease), border-color 150ms var(--ease);
    }
    .pill.is-on { background: var(--ink); border-color: var(--ink); color: #FFFFFF; }

    .card-list { display: grid; gap: 14px; }
    .proj-card {
      background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-card);
      overflow: hidden; box-shadow: var(--sh-card); cursor: pointer;
      transition: transform 160ms var(--ease);
    }
    .proj-card:active { transform: scale(0.988); }
    .proj-card__media { position: relative; aspect-ratio: 16 / 10; background: var(--surface-2); overflow: hidden; }
    .proj-card__media img { width: 100%; height: 100%; object-fit: cover; }
    .proj-card__body { padding: 14px 16px 16px; }
    .proj-card__top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .proj-card__code { font-size: 12.5px; color: var(--muted); flex-shrink: 0; }
    .proj-card__specs { font-size: 13.5px; color: var(--ink-2); margin-top: 5px; line-height: 1.35; }
    .proj-card__foot {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line);
    }
    .proj-card__price { font-size: 18px; font-weight: 800; color: var(--brand); line-height: 1.15; }
    .proj-card__pnote { font-size: 12px; color: var(--muted); margin-top: 2px; }
    .go-circle {
      width: 36px; height: 36px; border-radius: 50%; background: var(--surface-2);
      color: var(--ink); display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .go-circle svg { width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 1.8; }
    .case-lead {
      font-size: 13.5px; color: var(--ink-2); margin-top: 6px; line-height: 1.45;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }

    /* ===== ШТОРКИ (BOTTOM SHEETS) ===== */
    .sheet-bg {
      position: fixed; inset: 0; z-index: 60;
      background: rgba(20, 24, 21, 0.48); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
      display: flex; align-items: flex-end; justify-content: center;
      opacity: 0; visibility: hidden; pointer-events: none;
      transition: opacity 220ms var(--ease), visibility 220ms;
    }
    .sheet-bg.is-open { opacity: 1; visibility: visible; pointer-events: auto; }
    .sheet {
      width: 100%; max-width: 560px; max-height: 92dvh;
      background: var(--surface); border-radius: var(--r-sheet) var(--r-sheet) 0 0;
      display: flex; flex-direction: column; overflow: hidden;
      transform: translateY(100%); transition: transform 320ms var(--ease);
    }
    .sheet-bg.is-open .sheet { transform: translateY(0); }
    @media (prefers-reduced-motion: reduce) {
      .sheet-bg, .sheet, .calc-dock { transition: none; }
    }
    .sheet__top { padding: 10px 14px 12px 16px; border-bottom: 1px solid var(--line); flex-shrink: 0; }
    .sheet__bar { width: 38px; height: 4px; border-radius: 99px; background: var(--line-strong); margin: 0 auto 10px; }
    .sheet__hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .sheet__close {
      width: 44px; height: 44px; border-radius: 50%; border: 0; flex-shrink: 0;
      background: var(--surface-2); color: var(--ink); cursor: pointer;
      display: flex; align-items: center; justify-content: center;
    }
    .sheet__close svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 1.8; }
    .sheet__scroll { flex: 1; overflow-y: auto; padding: 14px 16px 20px; -webkit-overflow-scrolling: touch; }
    .sheet__foot {
      flex-shrink: 0; border-top: 1px solid var(--line); background: var(--surface);
      padding: 12px 16px calc(12px + var(--safe-b));
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .sheet__price { font-size: 19px; font-weight: 800; color: var(--ink); line-height: 1.1; }
    .sheet__plbl { font-size: 12px; color: var(--muted); margin-top: 2px; }
    .sheet__cta {
      min-height: 48px; padding: 0 20px; border-radius: var(--r-ctrl); border: 0;
      background: var(--brand); color: #FFFFFF; font-size: 14.5px; font-weight: 700;
      white-space: nowrap; cursor: pointer; flex-shrink: 0;
    }
    .sheet__cta--full { width: 100%; }

    /* Свайп-галерея со счётчиком и вкладкой Фото / Планировка */
    .gal-wrap {
      position: relative; border-radius: 16px; overflow: hidden;
      margin-bottom: 14px; background: var(--surface-2);
    }
    .gal-track {
      display: flex; overflow-x: auto; scroll-snap-type: x mandatory;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .gal-track::-webkit-scrollbar { display: none; }
    .gal-slide { flex: 0 0 100%; aspect-ratio: 4 / 3; scroll-snap-align: start; scroll-snap-stop: always; background: var(--surface-2); }
    .gal-slide img { width: 100%; height: 100%; object-fit: cover; }
    .gal-slide--plan { background: #FFFFFF; padding: 8px; }
    .gal-slide--plan img { object-fit: contain; }
    .gal-counter {
      position: absolute; right: 10px; bottom: 10px;
      padding: 4px 10px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.72); backdrop-filter: blur(8px);
      color: #FFFFFF; font-size: 12px; font-weight: 600;
    }
    .gal-switch {
      position: absolute; left: 10px; bottom: 10px;
      background: rgba(20, 24, 21, 0.68); backdrop-filter: blur(10px);
      padding: 3px; border-radius: var(--r-pill); display: inline-flex; gap: 2px;
    }
    .gal-switch button {
      border: 0; background: transparent; color: rgba(255,255,255,0.86);
      padding: 5px 11px; border-radius: var(--r-pill); font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .gal-switch button.is-on { background: #FFFFFF; color: var(--ink); }

    .spec-bar {
      background: var(--surface-2); border-radius: 14px; padding: 12px 10px;
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px;
    }
    .spec-bar__item { text-align: center; }
    .spec-bar__lbl { display: block; font-size: 11.5px; color: var(--muted); }
    .spec-bar__val { display: block; font-size: 14px; font-weight: 700; color: var(--ink); margin-top: 2px; }

    .pkg-tabs { display: flex; gap: 6px; overflow-x: auto; margin: 0 -16px 12px; padding: 0 16px; scrollbar-width: none; }
    .pkg-tabs::-webkit-scrollbar { display: none; }
    .pkg-tab {
      flex: 0 0 auto; min-height: 40px; padding: 0 14px; border-radius: var(--r-pill);
      border: 1px solid var(--line-strong); background: var(--surface); color: var(--ink-2);
      font-size: 13px; font-weight: 600; white-space: nowrap; cursor: pointer;
    }
    .pkg-tab.is-on { background: var(--ink); border-color: var(--ink); color: #FFFFFF; }

    .inc-list { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 7px; }
    .inc-list li {
      position: relative; padding-left: 20px; font-size: 13.5px; color: var(--ink-2); line-height: 1.4;
    }
    .inc-list li::before {
      content: '✓'; position: absolute; left: 0; top: 0; color: var(--brand); font-weight: 700;
    }

    /* Форма заявки */
    .summary-pill {
      background: var(--surface-2); border-radius: 12px; padding: 11px 13px;
      font-size: 13px; color: var(--ink-2); line-height: 1.4; margin-bottom: 14px;
    }
    .field { display: grid; gap: 6px; margin-bottom: 12px; }
    .field label { font-size: 13.5px; font-weight: 600; color: var(--ink-2); }
    .field input {
      width: 100%; min-height: 48px; padding: 10px 14px;
      border-radius: var(--r-ctrl); border: 1px solid var(--line-strong);
      background: var(--surface); font-size: 16px; color: var(--ink);
    }
    .field input:focus { outline: none; border-color: var(--brand); box-shadow: 0 0 0 3px rgba(25, 59, 41, 0.14); }
    .consent {
      display: flex; align-items: flex-start; gap: 10px; min-height: 44px;
      font-size: 12.5px; color: var(--ink-2); margin: 8px 0 14px; cursor: pointer; line-height: 1.4;
    }
    .consent input { width: 22px; height: 22px; margin-top: 1px; accent-color: var(--brand); flex-shrink: 0; }
    .err { color: var(--danger); font-size: 13px; margin-bottom: 10px; display: none; }
    .ok-box { text-align: center; padding: 18px 8px 10px; }
    .ok-ico {
      width: 56px; height: 56px; border-radius: 50%; background: var(--brand-soft); color: var(--brand);
      display: inline-flex; align-items: center; justify-content: center; margin-bottom: 12px;
    }
    .ok-ico svg { width: 28px; height: 28px; stroke: currentColor; fill: none; stroke-width: 2.2; }

    /* Юрблок */
    .legal { font-size: 11.5px; color: var(--muted); text-align: center; padding: 10px 8px 4px; line-height: 1.5; }
    .legal a { color: var(--muted); }

    /* Плавающий стеклянный таббар */
    .tabbar {
      position: fixed; left: 12px; right: 12px; bottom: calc(10px + var(--safe-b));
      max-width: 536px; margin: 0 auto; z-index: 40;
      background: var(--glass); backdrop-filter: blur(18px) saturate(160%); -webkit-backdrop-filter: blur(18px) saturate(160%);
      border: 1px solid var(--line); border-radius: 22px; box-shadow: var(--sh-float);
      padding: 5px;
    }
    .tabbar__in { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
    .tab {
      min-height: 52px; border: 0; background: transparent; border-radius: 17px;
      color: var(--muted); display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 3px; font-size: 11px; font-weight: 600; cursor: pointer;
      transition: background 180ms var(--ease), color 180ms var(--ease), transform 140ms var(--ease);
    }
    .tab:active { transform: scale(0.95); }
    .tab svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
    .tab.is-on { background: var(--brand-soft); color: var(--brand); font-weight: 700; }
    .tab.is-on svg { stroke-width: 1.9; }

    /* Тонкая подстройка под 360px */
    @media (max-width: 374px) {
      .hero__title { font-size: 24px; }
      h1 { font-size: 22px; }
      .call-btn { padding: 0 11px; font-size: 12.5px; }
      .calc-dock__sum { font-size: 18.5px; }
      .calc-dock__cta { padding: 0 13px; font-size: 13.5px; }
      .area-big { font-size: 24px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar__in">
      <div class="brand">
        <div class="brand__mark"><img src="/assets/img/favicon.svg" alt=""></div>
        <div class="brand__txt">
          <div class="brand__name">Каркас Комфорт</div>
          <div class="brand__sub" id="greeting">Тверь, область и Север МО</div>
        </div>
      </div>
      <a class="call-btn" href="tel:+79201716969">
        <svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>
        <span>Позвонить</span>
      </a>
    </div>
  </header>

  <main class="app">
    <!-- ЭКРАН 1: ГЛАВНАЯ -->
    <section class="screen is-active" id="scr-home">
      <div class="hero">
        <img class="hero__img" src="${heroPhoto}" alt="Построенный каркасный дом Каркас Комфорт">
        <button type="button" class="hero__badge" id="hero-case-btn">${heroBadge}</button>
        <div class="hero__body">
          <h1 class="hero__title">Каркасные дома в Твери и МО</h1>
          <p class="hero__sub">Тёплый контур от 57 000 ₽/м². Цена фиксируется в договоре, гарантия 5 лет.</p>
          <button type="button" class="btn btn--white" data-go="calc">
            <span>Рассчитать стоимость</span>
            <svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
          </button>
        </div>
      </div>

      <div class="facts">
        <div class="facts__cell"><span class="facts__val">от 1,5 мес.</span><span class="facts__lbl">срок сборки</span></div>
        <div class="facts__cell"><span class="facts__val">5 лет</span><span class="facts__lbl">гарантия</span></div>
        <div class="facts__cell"><span class="facts__val">В чат MAX</span><span class="facts__lbl">готовая смета</span></div>
      </div>

      <div class="sec-hdr">
        <h2>Готовые проекты</h2>
        <button type="button" class="sec-link" data-go="projects">Все 8 →</button>
      </div>
      <div class="hscroll" id="home-projects"></div>

      <div class="sec-hdr">
        <h2>Построенные дома</h2>
        <button type="button" class="sec-link" data-go="cases">Все объекты →</button>
      </div>
      <div class="hscroll" id="home-cases"></div>

      <div class="visit-card">
        <h2>Посмотреть стройку в выходные</h2>
        <p>Покажем каркас, утепление и узлы на живом объекте в Тверской области — работаем без выходных.</p>
        <button type="button" class="btn" id="home-visit-btn">Записаться на просмотр</button>
      </div>
    </section>

    <!-- ЭКРАН 2: КАЛЬКУЛЯТОР -->
    <section class="screen" id="scr-calc">
      <h1>Расчёт стоимости</h1>
      <p class="screen-sub">Выберите параметры — ориентир обновится сразу внизу</p>

      <div class="card">
        <div class="step-top">
          <div class="step-hdr"><span class="step-idx">01</span><h2>Площадь и этажность</h2></div>
          <output class="area-big tnum" id="c-area-val">100 м²</output>
        </div>
        <div class="slider-box">
          <input type="range" class="kk-range" id="c-area" min="50" max="220" step="5" value="100" aria-label="Площадь дома">
          <div class="slider-bounds"><span>50 м²</span><span>220 м²</span></div>
        </div>
        <div class="preset-row" id="c-area-presets"></div>
        <div class="divider"></div>
        <div class="seg seg--3" id="c-floors"></div>
      </div>

      <div class="card">
        <div class="step-top"><div class="step-hdr"><span class="step-idx">02</span><h2>Комплектация</h2></div></div>
        <div class="tier-list" id="c-tiers"></div>
      </div>

      <div class="card">
        <div class="step-top"><div class="step-hdr"><span class="step-idx">03</span><h2>Фундамент и опции</h2></div></div>
        <div class="seg seg--3" id="c-found"></div>
        <div class="opt-grid" id="c-extras"></div>
      </div>

      <div class="card">
        <div class="step-top"><div class="step-hdr"><span class="step-idx">04</span><h2>Где строим</h2></div></div>
        <div class="seg seg--2" id="c-region">
          <button type="button" class="seg__btn is-on" data-reg="Тверь и Тверская область">Тверь и область</button>
          <button type="button" class="seg__btn" data-reg="Север Московской области">Север МО</button>
        </div>
      </div>

      <div class="card stages-card" id="c-stages-card">
        <button type="button" class="stages-toggle" id="c-stages-toggle" aria-expanded="false">
          <div>
            <h2>Оплата по этапам</h2>
            <span class="stages-toggle__sub" id="c-stages-sub">5 этапов · ориентировочно</span>
          </div>
          <div class="stages-chev"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></div>
        </button>
        <div class="stages-body">
          <div class="stages-bar" id="c-stages-bar"></div>
          <div id="c-stages"></div>
          <p class="stages-hint">Точную смету инженер посчитает под ваш участок и планировку и зафиксирует в договоре.</p>
        </div>
      </div>

      <div class="sec-hdr" style="margin-top:18px;">
        <h2>Похожие проекты</h2>
        <button type="button" class="sec-link" data-go="projects">Все 8 →</button>
      </div>
      <div class="hscroll" id="c-similar"></div>
    </section>

    <!-- ЭКРАН 3: ПРОЕКТЫ -->
    <section class="screen" id="scr-projects">
      <div class="sec-hdr" style="margin-bottom:0;">
        <h1>Готовые проекты</h1>
        <span class="muted" id="p-count">8 проектов</span>
      </div>
      <div class="filter-strip" id="p-filter">
        <button type="button" class="pill is-on" data-pf="all">Все</button>
        <button type="button" class="pill" data-pf="s">До 100 м²</button>
        <button type="button" class="pill" data-pf="m">100–120 м²</button>
        <button type="button" class="pill" data-pf="l">От 120 м²</button>
        <button type="button" class="pill" data-pf="terrace">С террасой</button>
      </div>
      <div class="card-list" id="projects-list"></div>
    </section>

    <!-- ЭКРАН 4: ПОСТРОЕНО -->
    <section class="screen" id="scr-cases">
      <h1>Построенные дома</h1>
      <p class="screen-sub">Реальные объекты в Твери и Тверской области</p>
      <div class="card-list" id="cases-list"></div>
    </section>

    <div class="legal">
      ООО «Каркас Комфорт» · ИНН 6950240202 · ОГРН 1206900005894<br>
      <a href="/politika/" target="_blank" rel="noopener">Политика ПДн</a> ·
      <a href="/soglasie/" target="_blank" rel="noopener">Согласие на обработку</a>
    </div>
  </main>

  <!-- ЛИПКАЯ ПЛАВАЮЩАЯ ПЛАШКА ЦЕНЫ КАЛЬКУЛЯТОРА -->
  <div class="calc-dock" id="calc-dock" aria-live="polite">
    <button type="button" class="calc-dock__info" id="c-dock-info">
      <span class="calc-dock__sum tnum" id="c-total">—</span>
      <span class="calc-dock__meta" id="c-meta">—</span>
    </button>
    <button type="button" class="calc-dock__cta" id="c-send">Получить смету</button>
  </div>

  <!-- ШТОРКА ДЕТАЛЕЙ ПРОЕКТА / ОБЪЕКТА -->
  <div class="sheet-bg" id="detail-bg" aria-hidden="true">
    <div class="sheet">
      <div class="sheet__top">
        <div class="sheet__bar"></div>
        <div class="sheet__hdr">
          <h2 id="d-title"></h2>
          <button type="button" class="sheet__close" id="d-close" aria-label="Закрыть">
            <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>
      <div class="sheet__scroll" id="d-scroll">
        <div class="gal-wrap" id="d-gal-wrap">
          <div class="gal-track" id="d-gallery"></div>
          <div class="gal-switch" id="d-gal-switch" style="display:none;">
            <button type="button" class="is-on" data-gmode="photo">Фото</button>
            <button type="button" data-gmode="plan">Планировка</button>
          </div>
          <div class="gal-counter tnum" id="d-gal-counter">1 / 1</div>
        </div>
        <div id="d-body"></div>
      </div>
      <div class="sheet__foot" id="d-foot">
        <div id="d-price-box">
          <div class="sheet__price tnum" id="d-foot-price"></div>
          <div class="sheet__plbl" id="d-foot-lbl"></div>
        </div>
        <button type="button" class="sheet__cta" id="d-cta">Получить смету</button>
      </div>
    </div>
  </div>

  <!-- ШТОРКА ЗАЯВКИ (152-ФЗ) -->
  <div class="sheet-bg" id="lead-bg" aria-hidden="true">
    <div class="sheet">
      <div class="sheet__top">
        <div class="sheet__bar"></div>
        <div class="sheet__hdr">
          <h2 id="l-title">Отправим смету в MAX</h2>
          <button type="button" class="sheet__close" id="l-close" aria-label="Закрыть">
            <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>
      <div class="sheet__scroll">
        <div id="l-form-wrap">
          <div class="summary-pill" id="l-summary"></div>
          <p class="muted" id="l-hint" style="margin:-4px 0 14px;"></p>
          <form id="l-form" novalidate>
            <input type="text" name="website" value="" hidden tabindex="-1" autocomplete="off">
            <div class="field">
              <label for="l-name">Имя</label>
              <input type="text" id="l-name" name="name" required autocomplete="given-name" placeholder="Александр">
            </div>
            <div class="field">
              <label for="l-phone">Телефон</label>
              <input type="tel" id="l-phone" name="phone" required autocomplete="tel" inputmode="tel" placeholder="+7 (900) 000-00-00">
            </div>
            <label class="consent">
              <input type="checkbox" id="l-consent" name="consent" checked required>
              <span>Согласен на <a href="/soglasie/" target="_blank" rel="noopener">обработку персональных данных</a> (152-ФЗ)</span>
            </label>
            <div class="err" id="l-err"></div>
            <button type="submit" class="btn" id="l-submit">Отправить смету в MAX</button>
          </form>
        </div>
        <div id="l-ok-wrap" class="ok-box" style="display:none;">
          <div class="ok-ico"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></div>
          <h2>Заявка отправлена</h2>
          <p class="muted" id="l-ok-text" style="margin:8px 0 18px;font-size:14px;color:var(--ink-2);"></p>
          <button type="button" class="btn btn--soft" id="l-done">Вернуться к проектам</button>
        </div>
      </div>
    </div>
  </div>

  <!-- ПЛАВАЮЩИЙ СТЕКЛЯННЫЙ ТАББАР -->
  <nav class="tabbar" aria-label="Разделы">
    <div class="tabbar__in">
      <button type="button" class="tab is-on" data-go="home">
        <svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/></svg>
        <span>Главная</span>
      </button>
      <button type="button" class="tab" data-go="calc">
        <svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="10" y2="17"/><line x1="14" y1="17" x2="16" y2="17"/></svg>
        <span>Расчёт</span>
      </button>
      <button type="button" class="tab" data-go="projects">
        <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8"/></svg>
        <span>Проекты</span>
      </button>
      <button type="button" class="tab" data-go="cases">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m21 16-5-5-6 6-3-3-4 4"/></svg>
        <span>Построено</span>
      </button>
    </div>
  </nav>

  <script>
    const DATA = ${JSON.stringify(appData).replace(/</g, '\\u003c')};
    const WA = window.WebApp || null;
    const isMaxEnv = Boolean(WA && WA.initData);
    const haptic = (lvl = 'light') => { try { WA && WA.HapticFeedback && WA.HapticFeedback.impactOccurred(lvl); } catch (_) {} };
    const money = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n)) + ' ₽';

    function bedLabel(n) {
      const x = Math.abs(Number(n)) % 100, y = x % 10;
      if (x > 10 && x < 20) return n + ' спален';
      if (y === 1) return n + ' спальня';
      if (y >= 2 && y <= 4) return n + ' спальни';
      return n + ' спален';
    }
    function projWord(n) {
      const x = Math.abs(n) % 100, y = x % 10;
      if (x > 10 && x < 20) return n + ' проектов';
      if (y === 1) return n + ' проект';
      if (y >= 2 && y <= 4) return n + ' проекта';
      return n + ' проектов';
    }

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
        const p = new URLSearchParams(new TextDecoder().decode(bytes));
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
      utm_source: qs.get('utm_source') || fromStart.utm_source || (isMaxEnv ? 'max' : ''),
      utm_medium: qs.get('utm_medium') || fromStart.utm_medium || (isMaxEnv ? 'miniapp' : ''),
      utm_campaign: qs.get('utm_campaign') || fromStart.utm_campaign || (startRaw && !startRaw.startsWith('t_') ? startRaw : ''),
      utm_content: qs.get('utm_content') || fromStart.utm_content || '',
      utm_term: qs.get('utm_term') || fromStart.utm_term || '',
    };

    function reachGoal(name, params) {
      try { if (typeof window.ym === 'function') window.ym(DATA.metrikaId, 'reachGoal', name, params || {}); } catch (_) {}
    }

    /* ---------- MAX Bridge ---------- */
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

    /* ---------- Навигация и состояние липкой плашки ---------- */
    let currentTab = 'home';
    const calcDock = document.getElementById('calc-dock');
    function syncChrome() {
      const sheetOpen = document.getElementById('detail-bg').classList.contains('is-open')
        || document.getElementById('lead-bg').classList.contains('is-open');
      document.body.classList.toggle('sheet-open', sheetOpen);
      calcDock.classList.toggle('is-visible', currentTab === 'calc' && !sheetOpen);
      try {
        if (WA && WA.BackButton) {
          (currentTab !== 'home' || sheetOpen) ? WA.BackButton.show() : WA.BackButton.hide();
        }
      } catch (_) {}
    }

    function goTab(name) {
      currentTab = name;
      haptic('light');
      document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('is-active', s.id === 'scr-' + name));
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('is-on', t.dataset.go === name));
      window.scrollTo({ top: 0, behavior: 'instant' });
      syncChrome();
    }
    document.querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => goTab(el.dataset.go)));

    /* ---------- Цены и честные подписи проектов ---------- */
    function projBasePrice(p) {
      return (p.prices && p.prices.kontur) || p.price || p.priceFrom || Math.round(p.area * DATA.pricing.ratePerM2.standart);
    }
    function projTopPrice(p) {
      return (p.prices && p.prices.pod_kluch) || Math.round(p.area * DATA.pricing.ratePerM2.pod_kluch);
    }
    function projPriceKind(p) {
      if (p.packages && p.packages.length) return 'С сетями и ремонтом';
      if (p.priceNote && /коммуникац/i.test(p.priceNote)) return 'С коммуникациями';
      if (p.priceNote) return 'По договору';
      return 'Тёплый контур';
    }
    function projTerm(p) {
      if (p.term) return p.term;
      const hit = DATA.pricing.terms.find((t) => p.area <= t.maxArea);
      return hit ? hit.text : '2–3 месяца';
    }

    /* ---------- Главная: Hero-бейдж, ленты и кнопка просмотра ---------- */
    document.getElementById('hero-case-btn').addEventListener('click', () => {
      const hit = DATA.cases.find((c) => c.slug === DATA.heroCaseSlug) || DATA.cases[0];
      if (hit) openCase(hit);
    });
    document.getElementById('home-visit-btn').addEventListener('click', () => {
      openLead(
        'Запись на просмотр стройки в выходные',
        'Просмотр живого строящегося дома в Тверской области в субботу или воскресенье',
        'visit'
      );
    });

    function renderRailProject(p) {
      const d = document.createElement('article');
      d.className = 'rail-card';
      d.innerHTML =
        '<div class="rail-card__media">'
        + '<img src="' + (p.viz[0] || '') + '" alt="" loading="lazy">'
        + '<span class="badge-area tnum">' + String(p.area).replace('.', ',') + ' м²</span>'
        + '</div>'
        + '<div class="rail-card__body">'
        + '<div class="rail-card__title">' + p.name + '</div>'
        + '<div class="rail-card__meta">' + p.size + ' м · ' + bedLabel(p.bedrooms) + '</div>'
        + '<div class="rail-card__price tnum">' + (p.price && !(p.packages && p.packages.length) ? '' : 'от ') + money(projBasePrice(p)) + '</div>'
        + '<div class="rail-card__note">' + projPriceKind(p) + '</div>'
        + '</div>';
      d.addEventListener('click', () => openProject(p));
      return d;
    }
    const homeProjs = document.getElementById('home-projects');
    DATA.projects.forEach((p) => homeProjs.appendChild(renderRailProject(p)));

    const homeCases = document.getElementById('home-cases');
    DATA.cases.slice(0, 6).forEach((c) => {
      const d = document.createElement('article');
      d.className = 'rail-card';
      d.innerHTML =
        '<div class="rail-card__media">'
        + '<img src="' + (c.photos[0] || '') + '" alt="" loading="lazy">'
        + (c.area ? '<span class="badge-area tnum">' + c.area + ' м²</span>' : '')
        + '</div>'
        + '<div class="rail-card__body">'
        + '<div class="rail-card__title">' + c.title + '</div>'
        + '<div class="rail-card__meta" style="margin-bottom:0;">' + c.place + '</div>'
        + '</div>';
      d.addEventListener('click', () => openCase(c));
      homeCases.appendChild(d);
    });

    /* ---------- Калькулятор с липкой плашкой ---------- */
    const tierNotes = {
      standart: 'Каркас, утепление, фасад, кровля, окна',
      komfort: 'Плюс сети и черновая отделка',
      pod_kluch: 'С сетями и чистовым ремонтом',
    };
    const stageColors = ['#193B29', '#25533A', '#356E4E', '#4F8766', '#8F601C', '#B6863E'];

    const calcState = {
      area: 100,
      floor: '1',
      tier: 'komfort',
      found: 'svai',
      extras: new Set(['terrace']),
      region: 'Тверь и Тверская область',
      interacted: false,
    };

    const areaSlider = document.getElementById('c-area');
    const areaPresets = document.getElementById('c-area-presets');
    DATA.pricing.examples.forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'preset-btn tnum';
      b.textContent = a + ' м²';
      b.dataset.a = a;
      b.addEventListener('click', () => {
        calcState.area = a;
        areaSlider.value = a;
        calcState.interacted = true;
        haptic('light');
        updateCalc(true);
      });
      areaPresets.appendChild(b);
    });
    areaSlider.addEventListener('input', (e) => {
      calcState.area = Number(e.target.value);
      calcState.interacted = true;
      updateCalc(true);
    });

    const floorsEl = document.getElementById('c-floors');
    DATA.pricing.floors.forEach((fl) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg__btn';
      b.textContent = fl.name;
      b.dataset.fl = fl.id;
      b.addEventListener('click', () => { calcState.floor = fl.id; calcState.interacted = true; haptic('light'); updateCalc(true); });
      floorsEl.appendChild(b);
    });

    const tiersEl = document.getElementById('c-tiers');
    DATA.pricing.tiers.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tier-btn';
      b.dataset.tier = t.id;
      b.innerHTML =
        '<div><div class="tier-btn__name">' + t.name + '</div><div class="tier-btn__note">' + (tierNotes[t.id] || t.note) + '</div></div>'
        + '<div class="tier-btn__r"><span class="tier-btn__rate tnum">' + (DATA.pricing.ratePerM2[t.id] / 1000) + ' тыс./м²</span><span class="radio-dot"></span></div>';
      b.addEventListener('click', () => { calcState.tier = t.id; calcState.interacted = true; haptic('light'); updateCalc(true); });
      tiersEl.appendChild(b);
    });

    const foundEl = document.getElementById('c-found');
    const foundShort = { svai: 'ж/б', lenta: 'МЗЛФ', plita: 'под тёплый пол' };
    DATA.pricing.foundations.forEach((f) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg__btn';
      b.dataset.found = f.id;
      b.innerHTML = f.name + '<small>' + (foundShort[f.id] || f.note) + '</small>';
      b.addEventListener('click', () => { calcState.found = f.id; calcState.interacted = true; haptic('light'); updateCalc(true); });
      foundEl.appendChild(b);
    });

    const extrasEl = document.getElementById('c-extras');
    DATA.pricing.extras.forEach((ex) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-tile';
      b.dataset.ex = ex.id;
      const priceTxt = ex.fixed ? ('+' + Math.round(ex.fixed / 1000) + ' тыс. ₽') : ('+' + new Intl.NumberFormat('ru-RU').format(ex.perM2) + ' ₽/м²');
      b.innerHTML =
        '<span class="opt-tile__name">' + ex.name + '</span>'
        + '<span class="opt-tile__price tnum">' + priceTxt + '</span>'
        + '<span class="opt-tile__chk"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></span>';
      b.addEventListener('click', () => {
        calcState.extras.has(ex.id) ? calcState.extras.delete(ex.id) : calcState.extras.add(ex.id);
        calcState.interacted = true;
        haptic('light');
        updateCalc(true);
      });
      extrasEl.appendChild(b);
    });

    document.querySelectorAll('#c-region .seg__btn').forEach((b) => b.addEventListener('click', () => {
      calcState.region = b.dataset.reg;
      document.querySelectorAll('#c-region .seg__btn').forEach((x) => x.classList.toggle('is-on', x === b));
      haptic('light');
      updateCalc(true);
    }));

    const stagesCard = document.getElementById('c-stages-card');
    const stagesToggle = document.getElementById('c-stages-toggle');
    stagesToggle.addEventListener('click', () => {
      const open = stagesCard.classList.toggle('is-open');
      stagesToggle.setAttribute('aria-expanded', String(open));
      haptic('light');
    });

    document.getElementById('c-dock-info').addEventListener('click', () => {
      stagesCard.classList.add('is-open');
      stagesToggle.setAttribute('aria-expanded', 'true');
      stagesCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      haptic('light');
    });

    let calcGoalSent = false;
    let bumpTimer = null;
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

    function updateCalc(bump) {
      const pct = ((calcState.area - 50) / (220 - 50)) * 100;
      areaSlider.style.setProperty('--pct', pct + '%');
      document.getElementById('c-area-val').textContent = calcState.area + ' м²';
      areaPresets.querySelectorAll('.preset-btn').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.a) === calcState.area));
      floorsEl.querySelectorAll('.seg__btn').forEach((b) => b.classList.toggle('is-on', b.dataset.fl === calcState.floor));
      tiersEl.querySelectorAll('.tier-btn').forEach((b) => b.classList.toggle('is-on', b.dataset.tier === calcState.tier));
      foundEl.querySelectorAll('.seg__btn').forEach((b) => b.classList.toggle('is-on', b.dataset.found === calcState.found));
      extrasEl.querySelectorAll('.opt-tile').forEach((b) => b.classList.toggle('is-on', calcState.extras.has(b.dataset.ex)));

      const r = calcNumbers();
      const totalEl = document.getElementById('c-total');
      totalEl.textContent = '≈ ' + money(r.sum);
      if (bump) {
        totalEl.classList.add('is-bump');
        clearTimeout(bumpTimer);
        bumpTimer = setTimeout(() => totalEl.classList.remove('is-bump'), 260);
      }
      document.getElementById('c-meta').textContent = calcState.area + ' м² · ' + r.tierObj.short + ' · этапы ▾';

      const activeStages = DATA.pricing.stages.filter((s) => (s.share[calcState.tier] || 0) > 0);
      document.getElementById('c-stages-sub').textContent = activeStages.length + ' этапов · ' + r.term;
      const barEl = document.getElementById('c-stages-bar');
      const stEl = document.getElementById('c-stages');
      barEl.innerHTML = '';
      stEl.innerHTML = '';
      activeStages.forEach((s, i) => {
        const sh = s.share[calcState.tier] || 0;
        const seg = document.createElement('span');
        seg.style.flex = String(sh);
        seg.style.background = stageColors[i % stageColors.length];
        barEl.appendChild(seg);
        const row = document.createElement('div');
        row.className = 'stage-row';
        row.innerHTML = '<span>' + s.name + '</span><span class="stage-row__r"><span class="stage-row__pct tnum">' + Math.round(sh * 100) + '%</span><span class="stage-row__val tnum">' + money(r.sum * sh) + '</span></span>';
        stEl.appendChild(row);
      });

      const simEl = document.getElementById('c-similar');
      simEl.innerHTML = '';
      DATA.projects.slice().sort((a, b) => Math.abs(a.area - calcState.area) - Math.abs(b.area - calcState.area)).slice(0, 3)
        .forEach((p) => simEl.appendChild(renderRailProject(p)));

      if (calcState.interacted && !calcGoalSent) {
        calcGoalSent = true;
        reachGoal('maxapp_calc_done', { area: calcState.area, tier: calcState.tier });
      }
    }
    updateCalc(false);

    document.getElementById('c-send').addEventListener('click', () => {
      const r = calcNumbers();
      const summary = calcState.area + ' м² · ' + r.fl.name + ' · ' + r.tierObj.name + ' · ' + r.fnd.name.toLowerCase()
        + (r.extraNames.length ? ' · ' + r.extraNames.join(', ') : '')
        + ' · ' + calcState.region + ' · ≈ ' + money(r.sum);
      openLead('Калькулятор MAX · ' + calcState.area + ' м² (' + r.tierObj.name + ')', summary, 'calc');
    });

    /* ---------- Каталог проектов ---------- */
    function renderProjects(filter = 'all') {
      const box = document.getElementById('projects-list');
      box.innerHTML = '';
      const list = DATA.projects.filter((p) => {
        if (filter === 's') return p.area < 100;
        if (filter === 'm') return p.area >= 100 && p.area <= 120;
        if (filter === 'l') return p.area > 120;
        if (filter === 'terrace') return p.terrace;
        return true;
      });
      document.getElementById('p-count').textContent = projWord(list.length);
      list.forEach((p) => {
        const baseP = projBasePrice(p);
        const perM = Math.round(baseP / p.area / 1000) * 1000;
        const specs = [p.size + ' м', bedLabel(p.bedrooms), p.terrace ? 'терраса' : null, projTerm(p)].filter(Boolean).join(' · ');
        const el = document.createElement('article');
        el.className = 'proj-card';
        el.innerHTML =
          '<div class="proj-card__media">'
          + '<img src="' + (p.viz[0] || '') + '" alt="" loading="lazy">'
          + '<span class="badge-area tnum">' + String(p.area).replace('.', ',') + ' м²</span>'
          + (p.packages.length > 1 ? '<span class="badge-pack">' + p.packages.length + ' комплектации</span>' : '')
          + '</div>'
          + '<div class="proj-card__body">'
          + '<div class="proj-card__top"><h3>' + p.name + '</h3><span class="proj-card__code">' + p.code + '</span></div>'
          + '<div class="proj-card__specs">' + specs + '</div>'
          + '<div class="proj-card__foot">'
          + '<div><div class="proj-card__price tnum">' + (p.price && !p.packages.length ? '' : 'от ') + money(baseP) + '</div>'
          + '<div class="proj-card__pnote">' + projPriceKind(p) + ' · ≈ ' + new Intl.NumberFormat('ru-RU').format(perM) + ' ₽/м²</div></div>'
          + '<span class="go-circle" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span>'
          + '</div></div>';
        el.addEventListener('click', () => openProject(p));
        box.appendChild(el);
      });
    }
    renderProjects('all');
    document.querySelectorAll('#p-filter .pill').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#p-filter .pill').forEach((x) => x.classList.toggle('is-on', x === b));
      haptic('light');
      renderProjects(b.dataset.pf);
    }));

    /* ---------- Построенные дома ---------- */
    const casesBox = document.getElementById('cases-list');
    DATA.cases.forEach((c) => {
      const el = document.createElement('article');
      el.className = 'proj-card';
      el.innerHTML =
        '<div class="proj-card__media">'
        + '<img src="' + (c.photos[0] || '') + '" alt="" loading="lazy">'
        + (c.area ? '<span class="badge-area tnum">' + c.area + ' м²</span>' : '')
        + '<span class="badge-photos tnum"><svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' + c.photos.length + '</span>'
        + '</div>'
        + '<div class="proj-card__body">'
        + '<h3>' + c.title + '</h3>'
        + '<div class="proj-card__specs" style="color:var(--muted);">' + c.place + (c.term ? ' · срок ' + c.term : '') + '</div>'
        + (c.lead ? '<p class="case-lead">' + c.lead + '</p>' : '')
        + '</div>';
      el.addEventListener('click', () => openCase(c));
      casesBox.appendChild(el);
    });

    /* ---------- Шторка деталей со свайп-галереей и табами комплектаций ---------- */
    let activeDetailPayload = { project: '', summary: '', kind: 'project' };
    const galTrack = document.getElementById('d-gallery');
    const galCounter = document.getElementById('d-gal-counter');
    const galSwitch = document.getElementById('d-gal-switch');
    let galTotal = 1;
    let galHasPlan = false;

    function syncGalControls() {
      const w = galTrack.clientWidth || 1;
      const idx = Math.min(galTotal - 1, Math.max(0, Math.round(galTrack.scrollLeft / w)));
      galCounter.textContent = (idx + 1) + ' / ' + galTotal;
      if (galHasPlan) {
        const onPlan = idx === galTotal - 1;
        galSwitch.querySelector('[data-gmode="photo"]').classList.toggle('is-on', !onPlan);
        galSwitch.querySelector('[data-gmode="plan"]').classList.toggle('is-on', onPlan);
      }
    }
    galTrack.addEventListener('scroll', syncGalControls, { passive: true });
    galSwitch.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => {
      const w = galTrack.clientWidth || 1;
      const target = btn.dataset.gmode === 'plan' ? (galTotal - 1) * w : 0;
      galTrack.scrollLeft = target;
      syncGalControls();
      haptic('light');
    }));

    function setGallery(photos, plan) {
      const slides = photos.map((src) => '<div class="gal-slide"><img src="' + src + '" alt=""></div>');
      galHasPlan = Boolean(plan);
      if (plan) slides.push('<div class="gal-slide gal-slide--plan"><img src="' + plan + '" alt="Планировка"></div>');
      galTotal = Math.max(1, slides.length);
      galTrack.innerHTML = slides.join('');
      galTrack.scrollLeft = 0;
      galSwitch.style.display = galHasPlan ? 'inline-flex' : 'none';
      galCounter.textContent = '1 / ' + galTotal;
      if (galHasPlan) {
        galSwitch.querySelector('[data-gmode="photo"]').classList.add('is-on');
        galSwitch.querySelector('[data-gmode="plan"]').classList.remove('is-on');
      }
    }

    function openProject(p) {
      haptic('light');
      reachGoal('maxapp_project_view', { project: p.slug });
      document.getElementById('d-title').textContent = p.name + ' · ' + p.code;
      document.getElementById('d-scroll').scrollTop = 0;

      const priceBox = document.getElementById('d-price-box');
      const ctaBtn = document.getElementById('d-cta');
      priceBox.style.display = 'block';
      ctaBtn.classList.remove('sheet__cta--full');
      ctaBtn.textContent = isMaxEnv ? 'Смета в MAX' : 'Получить смету';

      // Формируем список комплектаций для переключения
      let variants = [];
      if (p.packages && p.packages.length) {
        variants = p.packages.map((k) => ({
          name: k.name,
          size: k.size || p.size,
          price: k.price,
          prefix: '',
          lbl: 'С сетями и ремонтом',
          note: k.note || p.note,
          includes: k.includes || [],
          viz: k.viz && k.viz.length ? k.viz : p.viz,
          plan: k.plan || p.plan,
        }));
      } else if (!p.priceNote) {
        variants = [
          {
            name: 'Тёплый контур',
            size: p.size,
            price: projBasePrice(p),
            prefix: 'от ',
            lbl: 'Коробка, фасад, кровля, окна',
            note: p.note,
            includes: ['Фундамент и обвязка', 'Каркас из сухой доски, кровля', 'Утепление, мембраны, окна и входная дверь', 'Наружная отделка фасада'],
            viz: p.viz,
            plan: p.plan,
          },
          {
            name: 'Под ключ',
            size: p.size,
            price: projTopPrice(p),
            prefix: 'от ',
            lbl: 'С сетями и чистовым ремонтом',
            note: p.note,
            includes: ['Полный тёплый контур', 'Электрика, отопление, водоснабжение и канализация', 'Чистовая отделка стен, потолков, полов и санузла', 'Межкомнатные двери и уборка после сдачи'],
            viz: p.viz,
            plan: p.plan,
          },
        ];
      } else {
        variants = [{
          name: projPriceKind(p),
          size: p.size,
          price: projBasePrice(p),
          prefix: '',
          lbl: p.priceNote,
          note: p.note,
          includes: p.points || [],
          viz: p.viz,
          plan: p.plan,
        }];
      }

      const body = document.getElementById('d-body');
      function renderVariant(idx) {
        const v = variants[idx] || variants[0];
        setGallery(v.viz, v.plan);
        const tabsHtml = variants.length > 1
          ? '<div class="pkg-tabs">' + variants.map((x, i) => '<button type="button" class="pkg-tab' + (i === idx ? ' is-on' : '') + '" data-vi="' + i + '">' + x.name + '</button>').join('') + '</div>'
          : '';
        const incHtml = v.includes.length
          ? '<ul class="inc-list">' + v.includes.map((s) => '<li>' + s + '</li>').join('') + '</ul>'
          : '';
        body.innerHTML =
          '<div class="spec-bar">'
          + '<div class="spec-bar__item"><span class="spec-bar__lbl">Площадь</span><span class="spec-bar__val tnum">' + String(p.area).replace('.', ',') + ' м²</span></div>'
          + '<div class="spec-bar__item"><span class="spec-bar__lbl">Габарит</span><span class="spec-bar__val tnum">' + v.size + ' м</span></div>'
          + '<div class="spec-bar__item"><span class="spec-bar__lbl">Срок</span><span class="spec-bar__val">' + projTerm(p) + '</span></div>'
          + '</div>'
          + tabsHtml
          + '<p style="font-size:14px;color:var(--ink-2);line-height:1.48;">' + v.note + '</p>'
          + incHtml;

        body.querySelectorAll('.pkg-tab').forEach((btn) => btn.addEventListener('click', () => {
          haptic('light');
          renderVariant(Number(btn.dataset.vi));
        }));

        document.getElementById('d-foot-price').textContent = v.prefix + money(v.price);
        document.getElementById('d-foot-lbl').textContent = v.lbl;
        activeDetailPayload = {
          project: 'Проект «' + p.name + '» (' + p.code + ', ' + v.name + ')',
          summary: 'Проект «' + p.name + '» · ' + String(p.area).replace('.', ',') + ' м² · ' + v.name + ' · ' + v.prefix + money(v.price),
          kind: 'project',
        };
      }
      renderVariant(0);
      document.getElementById('detail-bg').classList.add('is-open');
      syncChrome();
    }

    function openCase(c) {
      haptic('light');
      reachGoal('maxapp_project_view', { object: c.slug });
      document.getElementById('d-title').textContent = c.title;
      document.getElementById('d-scroll').scrollTop = 0;
      setGallery(c.photos, '');

      const specItems = [];
      if (c.area) specItems.push(['Площадь', c.area + ' м²']);
      if (c.term) specItems.push(['Срок', c.term]);
      specItems.push(['Локация', c.place.split(',')[0]]);

      const seenHtml = c.seen.length ? '<ul class="inc-list">' + c.seen.map((s) => '<li>' + s + '</li>').join('') + '</ul>' : '';
      document.getElementById('d-body').innerHTML =
        '<div class="spec-bar" style="grid-template-columns:repeat(' + specItems.length + ',1fr);">'
        + specItems.map(([l, v]) => '<div class="spec-bar__item"><span class="spec-bar__lbl">' + l + '</span><span class="spec-bar__val">' + v + '</span></div>').join('')
        + '</div>'
        + '<p style="font-size:13px;color:var(--muted);margin-bottom:6px;">' + c.place + '</p>'
        + '<p style="font-size:14.5px;color:var(--ink-2);line-height:1.48;">' + c.lead + '</p>'
        + seenHtml;

      document.getElementById('d-price-box').style.display = 'none';
      const ctaBtn = document.getElementById('d-cta');
      ctaBtn.classList.add('sheet__cta--full');
      ctaBtn.textContent = 'Посчитать такой же дом';
      activeDetailPayload = {
        project: 'Построенный дом: ' + c.title,
        summary: 'Расчёт аналогичного дома: ' + c.title + ' (' + c.place + ')',
        kind: 'case',
      };
      document.getElementById('detail-bg').classList.add('is-open');
      syncChrome();
    }

    function closeDetail() { document.getElementById('detail-bg').classList.remove('is-open'); syncChrome(); }
    document.getElementById('d-close').addEventListener('click', closeDetail);
    document.getElementById('detail-bg').addEventListener('click', (e) => { if (e.target.id === 'detail-bg') closeDetail(); });
    document.getElementById('d-cta').addEventListener('click', () => {
      closeDetail();
      openLead(activeDetailPayload.project, activeDetailPayload.summary, activeDetailPayload.kind);
    });

    /* ---------- Шторка заявки (152-ФЗ) ---------- */
    let leadContext = { project: '', summary: '', kind: 'calc' };
    function openLead(project, summary, kind = 'calc') {
      leadContext = { project, summary, kind };
      const isVisit = kind === 'visit';
      document.getElementById('l-title').textContent = isVisit
        ? 'Запись на просмотр стройки'
        : (isMaxEnv ? 'Отправим смету в MAX' : 'Подготовим точную смету');
      document.getElementById('l-summary').textContent = summary;
      document.getElementById('l-hint').textContent = isVisit
        ? 'Подберём ближайший строящийся дом в Тверской области на субботу или воскресенье.'
        : (isMaxEnv ? 'Расчёт придёт в этот чат сразу. Инженер уточнит детали по участку.' : 'Инженер проверит параметры под ваш участок и свяжется с вами.');
      document.getElementById('l-submit').textContent = isVisit
        ? 'Записаться на просмотр'
        : (isMaxEnv ? 'Отправить смету в MAX' : 'Получить смету');
      document.getElementById('l-form-wrap').style.display = 'block';
      document.getElementById('l-ok-wrap').style.display = 'none';
      document.getElementById('l-err').style.display = 'none';
      document.getElementById('lead-bg').classList.add('is-open');
      syncChrome();
    }
    function closeLead() { document.getElementById('lead-bg').classList.remove('is-open'); syncChrome(); }
    document.getElementById('l-close').addEventListener('click', closeLead);
    document.getElementById('l-done').addEventListener('click', () => { closeLead(); goTab('projects'); });
    document.getElementById('lead-bg').addEventListener('click', (e) => { if (e.target.id === 'lead-bg') closeLead(); });

    // Мягкая маска телефона без поломки вставки
    const phoneInput = document.getElementById('l-phone');
    phoneInput.addEventListener('input', () => {
      let d = phoneInput.value.replace(/\\D+/g, '');
      if (!d) { phoneInput.value = ''; return; }
      if (d[0] === '8') d = '7' + d.slice(1);
      if (d[0] !== '7') d = '7' + d;
      d = d.slice(0, 11);
      let out = '+7';
      if (d.length > 1) out += ' (' + d.slice(1, 4);
      if (d.length >= 4) out += ') ' + d.slice(4, 7);
      if (d.length >= 7) out += '-' + d.slice(7, 9);
      if (d.length >= 9) out += '-' + d.slice(9, 11);
      phoneInput.value = out;
    });

    document.getElementById('l-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('l-err');
      errEl.style.display = 'none';
      const name = document.getElementById('l-name').value.trim();
      const phone = phoneInput.value.trim();
      const consent = document.getElementById('l-consent').checked;
      const digits = phone.replace(/\\D+/g, '');
      if (name.length < 2) { errEl.textContent = 'Напишите, как к вам обращаться'; errEl.style.display = 'block'; return; }
      if (digits.length < 11) { errEl.textContent = 'Проверьте номер телефона (нужно 11 цифр)'; errEl.style.display = 'block'; return; }
      if (!consent) { errEl.textContent = 'Отметьте согласие на обработку данных'; errEl.style.display = 'block'; return; }

      const btn = document.getElementById('l-submit');
      const prevTxt = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Отправляем…';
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
        const isVisit = leadContext.kind === 'visit';
        document.getElementById('l-ok-text').textContent = isVisit
          ? 'Передали заявку инженеру. Он свяжется по номеру ' + phone + ', согласует время в выходные и пришлёт точку на карте.'
          : (j.max_reply
              ? 'Расчёт уже в вашем чате MAX. Инженер посмотрит параметры и свяжется по номеру ' + phone + ', чтобы уточнить детали по участку.'
              : 'Инженер получил ваш расчёт и свяжется по номеру ' + phone + ', чтобы уточнить детали по участку и подготовить смету.');
        document.getElementById('l-form-wrap').style.display = 'none';
        document.getElementById('l-ok-wrap').style.display = 'block';
      } catch (err) {
        errEl.textContent = err.message || 'Не получилось отправить. Позвоните нам: 8 (920) 171-69-69';
        errEl.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = prevTxt;
      }
    });
  </script>
</body>
</html>
`;

  /* ============================================================
     2. СМАРТ-МОСТ ДЛЯ ЯНДЕКС ДИРЕКТА (/go-max/index.html)
     Единая светлая архитектурная тема с реальным фото дома
     ============================================================ */
  const goMaxHtml = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <title>Посчитайте стоимость каркасного дома — Каркас Комфорт</title>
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
      margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center;
      padding: 16px 14px; background: #F5F6F2; color: #141815;
      font: 400 15px/1.45 'Onest', -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .bridge {
      width: 100%; max-width: 440px; background: #FFFFFF;
      border: 1px solid rgba(20,24,21,0.08); border-radius: 22px; overflow: hidden;
      box-shadow: 0 14px 36px -14px rgba(20,24,21,0.18), 0 1px 3px rgba(20,24,21,0.06);
    }
    .bridge__media { position: relative; aspect-ratio: 16 / 9; background: #ECEFE9; overflow: hidden; }
    .bridge__media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .bridge__brand {
      position: absolute; top: 12px; left: 12px;
      display: inline-flex; align-items: center; gap: 8px;
      padding: 6px 12px 6px 8px; border-radius: 999px;
      background: rgba(255,255,255,0.92); backdrop-filter: blur(8px);
      font-size: 12.5px; font-weight: 700; color: #141815;
    }
    .bridge__brand img { width: 20px; height: 20px; }
    .bridge__body { padding: 20px 18px 22px; }
    h1 { font-size: 23px; line-height: 1.15; letter-spacing: -0.02em; margin: 0 0 8px; }
    .sub { font-size: 14px; color: #3F4640; margin: 0 0 16px; line-height: 1.45; }
    .facts {
      display: grid; grid-template-columns: repeat(3, 1fr);
      background: #ECEFE9; border-radius: 12px; margin-bottom: 18px;
    }
    .facts div { padding: 10px 6px; text-align: center; }
    .facts div + div { border-left: 1px solid rgba(20,24,21,0.08); }
    .facts b { display: block; font-size: 13px; color: #141815; }
    .facts span { display: block; font-size: 11px; color: #5C645D; margin-top: 2px; }
    .btn {
      display: flex; align-items: center; justify-content: center; width: 100%;
      min-height: 50px; padding: 12px 16px; border-radius: 12px;
      font-size: 15px; font-weight: 700; text-decoration: none; margin-bottom: 10px;
      transition: transform 150ms cubic-bezier(0.22,1,0.36,1);
    }
    .btn:active { transform: scale(0.98); }
    .btn--main { background: #193B29; color: #FFFFFF; }
    .btn--alt { background: #ECEFE9; color: #141815; border: 1px solid rgba(20,24,21,0.12); font-weight: 600; margin-bottom: 6px; }
    .hint { font-size: 12px; color: #5C645D; text-align: center; margin: 0 0 14px; }
    .legal { font-size: 11.5px; color: #5C645D; text-align: center; line-height: 1.45; padding-top: 12px; border-top: 1px solid rgba(20,24,21,0.08); }
    .legal a { color: #3F4640; }
  </style>
</head>
<body>
  <main class="bridge">
    <div class="bridge__media">
      <img src="${heroPhoto}" alt="Каркасный дом Каркас Комфорт">
      <div class="bridge__brand">
        <img src="/assets/img/favicon.svg" alt="">
        <span>Каркас Комфорт · Тверь и МО</span>
      </div>
    </div>
    <div class="bridge__body">
      <h1>Посчитайте стоимость каркасного дома</h1>
      <p class="sub">Выберите, где удобнее открыть калькулятор сметы и 8 готовых проектов с планировками.</p>
      <div class="facts">
        <div><b>От 57 тыс./м²</b><span>тёплый контур</span></div>
        <div><b>По договору</b><span>фикс. смета</span></div>
        <div><b>5 лет</b><span>гарантия</span></div>
      </div>
      <a class="btn btn--main" id="btn-max" href="/max-app/">Открыть расчёт в MAX</a>
      <a class="btn btn--alt" id="btn-web" href="/max-app/">Посчитать в браузере</a>
      <p class="hint">Если приложение MAX не установлено — откроется сразу здесь</p>
      <div class="legal">
        ООО «Каркас Комфорт» · ИНН 6950240202 · ОГРН 1206900005894<br>
        <a href="/politika/">Политика конфиденциальности</a> · <a href="/">На основной сайт</a>
      </div>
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
