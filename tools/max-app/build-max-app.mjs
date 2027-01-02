/* Генератор MAX Mini App (/max-app/) и смарт-моста (/go-max/) для Яндекс Директа.
 *
 * Версия 2.5 («Архитектурное досье»):
 * - Интерактивные карточки проектов в каталоге: встроенная свайп-галерея «Фасады + Планировка»
 *   с переключателем «Фото | План» прямо в ленте, штамп 4 ключевых параметров (кухня-гостиная,
 *   спальни/санузлы, терраса, срок), архитектурные бейджи, расчёт 1-го этапа и ставки за м².
 * - Полное досье проекта в шторке: 3 режима медиа («Виды», «Планировка», «Чертежи и разрез» с
 *   подписями листов и полноэкранным зумом), карточки комплектаций, ТЭП + шифр проекта,
 *   визуальная экспликация всех комнат со шкалами м², табы «Что входит / Конструктив и пирог»,
 *   поэтапная разбивка оплаты в рублях, перекрёстная ссылка на живой построенный дом и
 *   перенос параметров проекта в калькулятор в 1 тап.
 * - Интерактивные карточки построенных объектов: свайп-превью по разным зонам дома (фасад,
 *   гостиная, санузел, котельная), фильтр объектов, навигация по зонам съёмки (c.groups) с
 *   мгновенным переходом к нужной комнате и привязка к типовому проекту.
 *
 * Сохраняет всю логику MAX Bridge (WebApp.ready, BackButton, HapticFeedback, initData),
 * сквозную аналитику Яндекс Метрики (113852042: startapp -> yclid/ym_uid/UTM) и 152-ФЗ.
 */

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

export function buildMaxApp({ projects, cases, pricing, site, outDir, leadEndpoint = '/api/lead.php' }) {
  const metrikaId = String(site.metrika || '113852042');
  const avitoPixel = site.avitoPixel ? Number(site.avitoPixel) : 0;
  const maxBot = String(site.maxBot || '').replace(/^@/, '').trim();
  const maxDmUrl = String(site.max || 'https://max.ru/u/f9LHodD0cOKKcpdE46yYjXMR_UssPlZ4D6zTfEXc15ZJ8GN385ht40KzJFs').trim();
  const maxFallback = maxDmUrl;

  // Подготовка чистых рендеров (включая -800.jpg и рендеры пакетов k.viz) без водяных знаков
  const cleanOut = `${outDir}/assets/img/clean`;
  mkdirSync(cleanOut, { recursive: true });

  function smallName(file) {
    if (!file) return '';
    const alt = file.replace(/\.(jpe?g|png|webp)$/i, '-800.$1');
    return existsSync(`assets/img/photos/${alt}`) ? alt : file;
  }

  function ensureClean(file) {
    if (!file) return { sm: '', full: '' };
    const sm = smallName(file);
    for (const fn of new Set([file, sm])) {
      const src = `assets/img/photos/${fn}`;
      const dst = `${cleanOut}/${fn}`;
      if (existsSync(src) && !existsSync(dst)) cpSync(src, dst);
    }
    return {
      sm: `/assets/img/clean/${sm}`,
      full: `/assets/img/clean/${file}`,
    };
  }

  function photoPair(file) {
    if (!file) return { sm: '', full: '' };
    const sm = smallName(file);
    return {
      sm: `/assets/img/photos/${sm}`,
      full: `/assets/img/photos/${file}`,
    };
  }

  function parseArea(str) {
    const n = parseFloat(String(str || '0').replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
  }

  // Приоритетный порядок построенных объектов: флагманы с полным интерьером и ТЭП сверху
  const caseRank = {
    'obekt-4': 1,
    'obekt-5': 2,
    'obekt-1': 3,
    'obekt-3': 4,
    'obekt-2': 5,
    'obekt-8': 6,
    'obekt-7': 7,
    'obekt-10': 8,
    'obekt-9': 9,
    'obekt-6': 10,
    'obekt-11': 11,
  };

  const normalizedCases = cases
    .filter((c) => c.photos && c.photos.length)
    .slice()
    .sort((a, b) => (caseRank[a.slug] || 99) - (caseRank[b.slug] || 99))
    .map((c) => {
      const numMatch = String(c.slug || '').match(/(\d+)$/);
      const objNum = numMatch ? `Объект ${numMatch[1]}` : '';
      const rawPhotos = c.photos || [];
      const photos = rawPhotos.map((f) => photoPair(f));
      const coverFile = c.cover && rawPhotos.includes(c.cover) ? c.cover : rawPhotos[0];
      const coverIndex = Math.max(0, rawPhotos.indexOf(coverFile));

      // Разметка фото по реальным зонам из c.groups
      const groups = [];
      let cursor = 0;
      for (const g of c.groups || []) {
        const cnt = Math.max(0, Math.min(Number(g.count) || 0, photos.length - cursor));
        if (cnt > 0) {
          groups.push({ title: g.title, count: cnt, start: cursor, end: cursor + cnt - 1 });
          cursor += cnt;
        }
      }
      if (!groups.length && photos.length) {
        groups.push({
          title: c.photoStage === 'construction' ? 'Стройка' : 'Снаружи',
          count: photos.length,
          start: 0,
          end: photos.length - 1,
        });
      }

      // Собираем до 4 разнообразных превью-кадров для карточки списка (обложка + по 1 кадру из разных зон)
      const previewSlides = [];
      const usedIdx = new Set();
      const firstGroup = groups.find((g) => coverIndex >= g.start && coverIndex <= g.end) || groups[0];
      if (photos[coverIndex]) {
        previewSlides.push({
          src: photos[coverIndex].sm,
          label: firstGroup ? firstGroup.title : 'Фасад',
          jump: coverIndex,
        });
        usedIdx.add(coverIndex);
      }
      for (const g of groups) {
        if (previewSlides.length >= 4) break;
        if (!usedIdx.has(g.start) && photos[g.start]) {
          // Если это первая зона, где уже взята обложка, пропускаем её, чтобы показать интерьер/узлы
          if (firstGroup && g.start === firstGroup.start && groups.length > 1) continue;
          previewSlides.push({ src: photos[g.start].sm, label: g.title, jump: g.start });
          usedIdx.add(g.start);
        }
      }
      for (let i = 0; i < photos.length && previewSlides.length < Math.min(4, photos.length); i++) {
        if (!usedIdx.has(i)) {
          const grp = groups.find((g) => i >= g.start && i <= g.end) || groups[0];
          previewSlides.push({ src: photos[i].sm, label: grp ? grp.title : 'Фото', jump: i });
          usedIdx.add(i);
        }
      }

      const hasInterior = groups.some((g) => /гостин|кухн|комнат|сануз|котельн|коридор|тёплый пол/i.test(g.title));
      const hasTerrace = Boolean(
        /террас/i.test(c.title || '') ||
        /террас/i.test(c.lead || '') ||
        groups.some((g) => /террас/i.test(g.title))
      );

      return {
        slug: c.slug,
        objNum,
        title: c.title,
        place: c.place || (c.photoStage === 'construction' ? 'Тверская область · этап стройки' : 'Тверская область'),
        area: c.area || null,
        size: c.size || '',
        term: c.term || '',
        tier: c.tier || '',
        photoStage: c.photoStage || 'done',
        project: c.project || '',
        lead: c.lead || '',
        seen: c.seen || [],
        cover: photoPair(coverFile).sm,
        coverIndex,
        hasInterior,
        hasTerrace,
        groups,
        previewSlides,
        photos,
      };
    });

  const normalizedProjects = projects.map((p) => {
    const rooms = (p.rooms || []).map((r) => {
      const num = parseArea(r.area);
      let kind = 'aux';
      if (/террас|крыльц/i.test(r.name)) kind = 'outdoor';
      else if (/кухн|гостин|спальн|кабинет|детск/i.test(r.name)) kind = 'living';
      return { name: r.name, area: String(r.area), num, kind };
    });

    const kitchenRoom = rooms.find((r) => /кухн|гостин/i.test(r.name));
    const terraceRoom = rooms.find((r) => /террас/i.test(r.name));
    const porchRoom = rooms.find((r) => /крыльц/i.test(r.name));
    const bathsCount = Math.max(1, rooms.filter((r) => /сан\.?\s*узел|санузел/i.test(r.name)).length);
    const hasWardrobe = rooms.some((r) => /гардероб/i.test(r.name)) || (p.points || []).some((s) => /гардероб/i.test(s));
    const hasBoiler = rooms.some((r) => /котельн|тех\.\s*помещ/i.test(r.name)) || (p.points || []).some((s) => /котельн/i.test(s));
    const hasSecondLight =
      rooms.some((r) => /второй свет/i.test(r.name)) ||
      (p.points || []).some((s) => /второй свет|двойным светом/i.test(s)) ||
      /вторым светом|двойным светом/i.test(p.note || '');
    const isBarn = /барн/i.test(p.note || '') || (p.points || []).some((s) => /барн/i.test(s));

    // Честный бейдж архитектурной особенности проекта
    let featureTag = '';
    if (hasSecondLight) featureTag = 'Второй свет';
    else if (isBarn) featureTag = 'Барнхаус';
    else if ((p.packages || []).length > 1) featureTag = `${p.packages.length} варианта`;
    else if (p.bedrooms >= 4) featureTag = '4 спальни';
    else if (terraceRoom) featureTag = `Терраса ${terraceRoom.area} м²`;

    // Подпись уличной зоны для штампа карточки
    let outdoorVal = 'Крыльцо';
    if (terraceRoom) outdoorVal = `${terraceRoom.area} м²`;
    else if ((p.packages || []).some((k) => /террас/i.test(k.name) || /террас/i.test(k.note || ''))) outdoorVal = 'до 15,7 м²';
    else if (porchRoom) outdoorVal = `крыльцо ${porchRoom.area} м²`;

    // Короткие фактологические чипы преимуществ
    const chips = [];
    if (hasSecondLight) chips.push('Второй свет');
    if (bathsCount >= 2) chips.push(`${bathsCount} санузла`);
    if (hasWardrobe) chips.push('Гардеробная');
    if (hasBoiler) chips.push('Котельная');
    if ((p.layers || []).some((l) => (l.items || []).some((it) => /стяжка\s*—?\s*70/i.test(it)))) chips.push('Стяжка 70 мм');
    if ((p.packages || []).length > 1) chips.push(`${p.packages.length} комплектации`);

    const builtCase = normalizedCases.find((c) => c.project === p.slug) || null;

    const baseDrawings = [
      ...(p.drawings || []).map((d) => ({ ...photoPair(d.file), title: d.title || 'Чертёж' })),
      ...(p.section ? [{ ...photoPair(p.section.file), title: p.section.title || 'Разрез' }] : []),
    ];

      const effFloors = (p.points || []).some((s) => /полтора этажа/i.test(s)) ? 1.5 : p.floors;
      return {
      code: p.code,
      slug: p.slug,
      name: p.name,
      area: p.area,
      size: p.size,
      floors: effFloors,
      bedrooms: p.bedrooms || 0,
      bathsCount,
      terrace: Boolean(p.terrace),
      term: p.term || '',
      price: p.price || null,
      priceFrom: p.priceFrom || null,
      priceNote: p.priceNote || '',
      prices: p.prices || null,
      featureTag,
      kitchenArea: kitchenRoom ? `${kitchenRoom.area} м²` : '—',
      outdoorLbl: terraceRoom || (p.packages || []).some((k) => /террас/i.test(k.name)) ? 'Терраса' : 'Вход',
      outdoorVal,
      chips: chips.slice(0, 4),
      builtCaseSlug: builtCase ? builtCase.slug : '',
      builtCasePhotos: builtCase ? builtCase.photos.length : 0,
      builtCaseTitle: builtCase ? builtCase.title : '',
      docs: p.docs || '',
      tep: p.tep || [],
      roomsTotal: p.roomsTotal ? String(p.roomsTotal) : '',
      rooms,
      structure: p.structure || [],
      layers: p.layers || [],
      packages: (p.packages || []).map((k) => ({
        name: k.name,
        size: k.size || p.size,
        price: k.price,
        note: k.note || '',
        includes: k.includes || [],
        viz: (k.viz || []).slice(0, 4).map((f) => ensureClean(f)),
        plan: k.plan ? photoPair(k.plan) : null,
        drawings: (k.drawings || []).map((d) => ({ ...photoPair(d.file), title: d.title || 'Фасад' })),
      })),
      note: p.note || '',
      points: p.points || [],
      viz: (p.viz || []).slice(0, 4).map((f) => ensureClean(f)),
      plan: p.plan ? photoPair(p.plan) : null,
      drawings: baseDrawings,
    };
  });

  // Реальное фото построенного дома для Hero без водяного знака (Олбово 140 м² или Гришкино 117 м²)
  const rawHeroCase =
    cases.find((c) => c.slug === 'obekt-4') ||
    cases.find((c) => c.slug === 'obekt-5') ||
    cases[0] ||
    null;
  const heroClean = rawHeroCase && rawHeroCase.photos && rawHeroCase.photos[0]
    ? ensureClean(rawHeroCase.cover || rawHeroCase.photos[0]).full
    : (normalizedProjects[0] && normalizedProjects[0].viz[0] && normalizedProjects[0].viz[0].full) || '/assets/img/clean/olbovo-viz-01.jpg';

  const heroCase =
    normalizedCases.find((c) => c.slug === 'obekt-4') ||
    normalizedCases.find((c) => c.slug === 'obekt-5') ||
    normalizedCases[0] ||
    null;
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
     1. MAX MINI APP 2.5 (/max-app/index.html)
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
      --paper:        #FAFBF8;
      --ink:          #141815;
      --ink-2:        #3A413B;
      --muted:        #576058;
      --brand:        #193B29;
      --brand-press:  #122C1E;
      --brand-soft:   #E4ECE6;
      --accent:       #8A5A17;
      --accent-soft:  #F5EFE4;
      --danger:       #A62B20;
      --line:         rgba(20, 24, 21, 0.08);
      --line-strong:  rgba(20, 24, 21, 0.16);
      --glass:        rgba(255, 255, 255, 0.89);
      --scrim:        linear-gradient(180deg, rgba(20,24,21,0.18) 0%, rgba(20,24,21,0.03) 36%, rgba(20,24,21,0.68) 72%, rgba(20,24,21,0.90) 100%);
      --sh-card:      0 1px 2px rgba(20,24,21,0.04), 0 12px 28px -18px rgba(20,24,21,0.22);
      --sh-float:     0 10px 30px -8px rgba(20,24,21,0.18), 0 1px 3px rgba(20,24,21,0.08);
      --r-card:       20px;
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

    .topbar__actions {
      display: flex; align-items: center; gap: 6px; flex-shrink: 0;
    }
    .dm-top-btn {
      display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0;
      min-height: 40px; padding: 0 13px; border-radius: var(--r-pill);
      background: var(--brand); border: 1px solid var(--brand);
      color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 700;
      box-shadow: 0 4px 12px -4px rgba(25, 59, 41, 0.38);
      transition: transform 150ms var(--ease), background 150ms var(--ease);
    }
    .dm-top-btn:active { transform: scale(0.96); background: var(--brand-press); }
    .dm-top-btn svg { width: 15px; height: 15px; fill: currentColor; flex-shrink: 0; }

    .call-btn {
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      width: 40px; height: 40px; border-radius: 50%;
      background: var(--surface); border: 1px solid var(--line-strong);
      color: var(--ink); text-decoration: none;
      transition: transform 150ms var(--ease), background 150ms var(--ease);
    }
    .call-btn:active { transform: scale(0.95); background: var(--surface-2); }
    .call-btn svg { width: 16px; height: 16px; stroke: var(--brand); fill: none; stroke-width: 1.85; }

    /* Главный контейнер */
    .app {
      max-width: 560px; margin: 0 auto;
      padding: 12px 14px calc(96px + var(--safe-b));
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
    h3 { font-size: 18px; font-weight: 700; line-height: 1.2; letter-spacing: -0.015em; margin: 0; }
    p { margin: 0; }
    .screen-sub { font-size: 13.5px; color: var(--muted); margin: 4px 0 12px; }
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
    .btn--outline {
      background: var(--surface); color: var(--ink); font-weight: 600;
      border: 1px solid var(--line-strong);
    }
    .btn--outline:active { background: var(--surface-2); }
    .btn svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 1.8; flex-shrink: 0; }

    /* ===== ЭКРАН 1: ГЛАВНАЯ ===== */
    .hero {
      position: relative; border-radius: 20px; overflow: hidden;
      height: clamp(366px, 52dvh, 444px);
      background: #222924; box-shadow: var(--sh-card); margin-bottom: 12px;
    }
    .hero__img { width: 100%; height: 100%; object-fit: cover; object-position: center 42%; }
    .hero::after { content: ''; position: absolute; inset: 0; background: var(--scrim); pointer-events: none; }
    .hero__badge {
      position: absolute; top: 14px; left: 14px; z-index: 2;
      min-height: 34px; padding: 6px 12px; border-radius: var(--r-pill); border: 0;
      background: rgba(20, 24, 21, 0.58); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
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

    /* Горизонтальные витрины на Главной */
    .hscroll {
      display: flex; gap: 12px; overflow-x: auto;
      margin: 0 -14px 22px; padding: 2px 14px 8px;
      scroll-snap-type: x mandatory; scroll-padding-left: 14px;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .hscroll::-webkit-scrollbar { display: none; }
    .rail-card {
      flex: 0 0 266px; scroll-snap-align: start;
      background: var(--surface); border: 1px solid var(--line); border-radius: 18px;
      overflow: hidden; box-shadow: var(--sh-card); cursor: pointer;
      display: flex; flex-direction: column;
      transition: transform 160ms var(--ease);
    }
    .rail-card:active { transform: scale(0.985); }
    .rail-card__media { position: relative; aspect-ratio: 16 / 10; background: var(--surface-2); overflow: hidden; }
    .rail-card__media img { width: 100%; height: 100%; object-fit: cover; }
    .rail-card__body { padding: 12px 14px 14px; display: flex; flex-direction: column; flex: 1; }
    .rail-card__top { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; margin-bottom: 3px; }
    .rail-card__title { font-size: 16px; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rail-card__code { font-size: 11.5px; color: var(--muted); flex-shrink: 0; }
    .rail-card__meta { font-size: 12.5px; color: var(--ink-2); margin-bottom: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rail-card__foot {
      margin-top: auto; padding-top: 9px; border-top: 1px solid var(--line);
      display: flex; align-items: flex-end; justify-content: space-between; gap: 8px;
    }
    .rail-card__price { font-size: 16.5px; font-weight: 800; color: var(--brand); line-height: 1.12; }
    .rail-card__note { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
    .rail-card__arr {
      width: 30px; height: 30px; border-radius: 50%; background: var(--surface-2); color: var(--ink);
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .rail-card__arr svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 1.9; }

    /* Бейджи на карточках */
    .badge-area {
      position: absolute; top: 10px; left: 10px; z-index: 2;
      padding: 4px 10px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.74); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      color: #FFFFFF; font-size: 12px; font-weight: 700; pointer-events: none;
    }
    .badge-feat {
      position: absolute; top: 10px; right: 10px; z-index: 2;
      padding: 4px 10px; border-radius: var(--r-pill);
      background: rgba(255, 255, 255, 0.93); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      color: var(--ink); font-size: 11.5px; font-weight: 700; pointer-events: none;
      box-shadow: 0 2px 8px rgba(20, 24, 21, 0.12);
    }
    .badge-feat--live {
      background: rgba(25, 59, 41, 0.92); color: #FFFFFF;
      display: inline-flex; align-items: center; gap: 5px;
    }
    .badge-feat--live::before {
      content: ''; width: 6px; height: 6px; border-radius: 50%; background: #8CE0A9;
    }
    .badge-photos {
      position: absolute; right: 10px; bottom: 10px; z-index: 2;
      padding: 4px 9px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.74); backdrop-filter: blur(6px); color: #FFFFFF;
      font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 5px;
      pointer-events: none;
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
    .stages-bar { display: flex; gap: 3px; height: 7px; border-radius: 99px; overflow: hidden; margin-bottom: 14px; }
    .stage-row {
      display: flex; align-items: baseline; justify-content: space-between; gap: 10px;
      padding: 8px 0; border-top: 1px solid var(--line); font-size: 13.5px;
    }
    .stage-row:first-of-type { border-top: 0; padding-top: 0; }
    .stage-row__l { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .stage-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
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

    /* ===== ЭКРАН 3 и 4: ИНТЕРАКТИВНЫЕ КАРТОЧКИ ПРОЕКТОВ И ОБЪЕКТОВ ===== */
    .filter-strip {
      display: flex; flex-wrap: nowrap; gap: 8px; overflow-x: auto;
      margin: 10px -14px 14px; padding: 2px 14px;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .filter-strip::-webkit-scrollbar { display: none; }
    .pill {
      flex: 0 0 auto; min-height: 44px; padding: 0 15px;
      border-radius: var(--r-pill); border: 1px solid var(--line-strong);
      background: var(--surface); color: var(--ink-2); font-size: 13.5px; font-weight: 600;
      white-space: nowrap; cursor: pointer;
      transition: background 150ms var(--ease), color 150ms var(--ease), border-color 150ms var(--ease);
    }
    .pill.is-on { background: var(--ink); border-color: var(--ink); color: #FFFFFF; }

    .card-list { display: grid; gap: 16px; }
    .pcard {
      background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-card);
      overflow: hidden; box-shadow: var(--sh-card);
    }
    .pcard__media {
      position: relative; aspect-ratio: 16 / 10.4;
      background: var(--surface-2); overflow: hidden;
    }
    .pcard__track {
      display: flex; width: 100%; height: 100%;
      overflow-x: auto; scroll-snap-type: x mandatory;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .pcard__track::-webkit-scrollbar { display: none; }
    .pcard__slide {
      flex: 0 0 100%; width: 100%; height: 100%;
      scroll-snap-align: start; scroll-snap-stop: always;
      position: relative; cursor: pointer;
    }
    .pcard__slide img { width: 100%; height: 100%; object-fit: cover; }
    .pcard__slide--plan {
      background: var(--paper);
      background-image: radial-gradient(rgba(20, 24, 21, 0.08) 1px, transparent 1px);
      background-size: 14px 14px;
      padding: 12px 14px 36px;
    }
    .pcard__slide--plan img { object-fit: contain; mix-blend-mode: multiply; }
    /* Единый левый нижний индикатор (точки + подпись слайда без наездов на 320-360px) */
    .pcard__hud-l {
      position: absolute; left: 10px; bottom: 10px; z-index: 2;
      max-width: calc(100% - 118px);
      display: inline-flex; align-items: center; gap: 7px;
      padding: 5px 10px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.66); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      color: #FFFFFF; font-size: 11.5px; font-weight: 600;
      pointer-events: none;
    }
    .pcard__dots {
      display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;
    }
    .pcard__dot {
      width: 5px; height: 5px; border-radius: 50%;
      background: rgba(255, 255, 255, 0.45);
      transition: width 180ms var(--ease), background 180ms var(--ease);
    }
    .pcard__dot.is-on { width: 13px; border-radius: 99px; background: #FFFFFF; }
    .pcard__hud-lbl {
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      line-height: 1.15;
    }
    .pcard__hud-lbl:empty { display: none; }
    .pcard__plan-btn {
      position: absolute; right: 10px; bottom: 9px; z-index: 3;
      min-height: 32px; padding: 0 11px; border-radius: var(--r-pill); border: 0;
      background: rgba(255, 255, 255, 0.94); backdrop-filter: blur(8px);
      color: var(--ink); font-size: 11.5px; font-weight: 700; cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px;
      box-shadow: 0 2px 8px rgba(20, 24, 21, 0.16);
    }
    .pcard__plan-btn svg { width: 13px; height: 13px; stroke: var(--brand); fill: none; stroke-width: 1.9; }
    .pcard__plan-btn.is-on { background: var(--ink); color: #FFFFFF; }
    .pcard__plan-btn.is-on svg { stroke: #FFFFFF; }

    .pcard__body { padding: 14px 16px 16px; cursor: pointer; }
    .pcard__head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .pcard__meta-code { font-size: 12.5px; color: var(--muted); flex-shrink: 0; }

    /* Архитектурный штамп 4 параметров */
    .pcard__grid {
      display: grid; grid-template-columns: repeat(4, 1fr);
      background: var(--paper); border: 1px solid var(--line);
      border-radius: 13px; margin-top: 11px; overflow: hidden;
    }
    .pcard__cell { padding: 8px 6px; text-align: center; min-width: 0; }
    .pcard__cell + .pcard__cell { border-left: 1px solid var(--line); }
    .pcard__clbl {
      display: block; font-size: 10.5px; color: var(--muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .pcard__cval {
      display: block; font-size: 13px; font-weight: 700; color: var(--ink);
      margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    /* Чипы фишек и зон */
    .chip-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .chip {
      padding: 4px 9px; border-radius: 8px;
      background: var(--surface-2); color: var(--ink-2);
      font-size: 11.5px; font-weight: 600; line-height: 1.25;
    }
    .chip--accent { background: var(--accent-soft); color: var(--accent); }
    .chip--brand { background: var(--brand-soft); color: var(--brand); }
    .zone-chip-btn {
      padding: 5px 10px; min-height: 30px; border-radius: 9px;
      border: 1px solid var(--line-strong); background: var(--surface);
      color: var(--ink-2); font-size: 12px; font-weight: 600; cursor: pointer;
      display: inline-flex; align-items: center; gap: 4px;
    }
    .zone-chip-btn b { color: var(--brand); font-weight: 700; }
    .zone-chip-btn:active { background: var(--brand-soft); border-color: var(--brand); }

    /* Подвал карточки с ценой, ставкой за м² и 1-м этапом */
    .pcard__foot {
      margin-top: 13px; padding-top: 12px; border-top: 1px solid var(--line);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    .pcard__price-row { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
    .pcard__price { font-size: 19.5px; font-weight: 800; color: var(--brand); letter-spacing: -0.02em; line-height: 1.1; }
    .pcard__tier {
      font-size: 11.5px; font-weight: 700; color: var(--ink-2);
      background: var(--surface-2); padding: 2px 8px; border-radius: 6px;
    }
    .pcard__subprice { font-size: 12px; color: var(--muted); margin-top: 3px; line-height: 1.35; }
    .pcard__cta-pill {
      min-height: 40px; padding: 0 13px; border-radius: 11px;
      background: var(--brand-soft); color: var(--brand);
      font-size: 13px; font-weight: 700; white-space: nowrap; flex-shrink: 0;
      display: inline-flex; align-items: center; gap: 5px;
    }
    .pcard__cta-pill svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2; }

    .case-lead {
      font-size: 13.5px; color: var(--ink-2); margin-top: 8px; line-height: 1.44;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }

    /* ===== ШТОРКИ (BOTTOM SHEETS — АРХИТЕКТУРНОЕ ДОСЬЕ) ===== */
    .sheet-bg {
      position: fixed; inset: 0; z-index: 60;
      background: rgba(20, 24, 21, 0.50); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
      display: flex; align-items: flex-end; justify-content: center;
      opacity: 0; visibility: hidden; pointer-events: none;
      transition: opacity 220ms var(--ease), visibility 220ms;
    }
    .sheet-bg.is-open { opacity: 1; visibility: visible; pointer-events: auto; }
    .sheet {
      width: 100%; max-width: 560px; max-height: 93dvh;
      background: var(--bg); border-radius: var(--r-sheet) var(--r-sheet) 0 0;
      display: flex; flex-direction: column; overflow: hidden;
      transform: translateY(100%); transition: transform 320ms var(--ease);
    }
    .sheet-bg.is-open .sheet { transform: translateY(0); }
    @media (prefers-reduced-motion: reduce) {
      .sheet-bg, .sheet, .calc-dock { transition: none; }
    }
    .sheet__top {
      padding: 10px 14px 10px 16px; background: var(--surface);
      border-bottom: 1px solid var(--line); flex-shrink: 0;
    }
    .sheet__bar { width: 38px; height: 4px; border-radius: 99px; background: var(--line-strong); margin: 0 auto 9px; }
    .sheet__hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .sheet__sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
    .sheet__close {
      width: 44px; height: 44px; border-radius: 50%; border: 0; flex-shrink: 0;
      background: var(--surface-2); color: var(--ink); cursor: pointer;
      display: flex; align-items: center; justify-content: center;
    }
    .sheet__close svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 1.8; }
    .sheet__scroll { flex: 1; overflow-y: auto; padding: 14px 14px 22px; -webkit-overflow-scrolling: touch; }
    .sheet__foot {
      flex-shrink: 0; border-top: 1px solid var(--line); background: var(--surface);
      padding: 11px 14px calc(11px + var(--safe-b));
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    .sheet__foot-actions {
      display: flex; align-items: center; gap: 8px; flex-shrink: 0;
    }
    .sheet__foot-actions--full { width: 100%; }
    .sheet__dm {
      width: 48px; height: 48px; border-radius: var(--r-ctrl);
      background: var(--brand-soft); border: 1px solid rgba(25, 59, 41, 0.16);
      color: var(--brand); text-decoration: none; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      transition: transform 150ms var(--ease), background 150ms var(--ease);
    }
    .sheet__dm:active { transform: scale(0.96); background: #D7E3DA; }
    .sheet__dm svg { width: 19px; height: 19px; fill: currentColor; }
    .sheet__price { font-size: 18.5px; font-weight: 800; color: var(--ink); line-height: 1.1; }
    .sheet__plbl { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
    .sheet__cta {
      min-height: 48px; padding: 0 16px; border-radius: var(--r-ctrl); border: 0;
      background: var(--brand); color: #FFFFFF; font-size: 14.5px; font-weight: 700;
      white-space: nowrap; cursor: pointer; flex-shrink: 0;
    }
    .sheet__cta--full { flex: 1; width: auto; }

    .dm-lead-link {
      margin-top: 10px; width: 100%; min-height: 46px; padding: 10px 14px;
      border-radius: var(--r-ctrl); border: 1px solid rgba(25, 59, 41, 0.18);
      background: var(--brand-soft); color: var(--brand); text-decoration: none;
      font-size: 13.5px; font-weight: 700;
      display: flex; align-items: center; justify-content: center; gap: 8px;
      transition: transform 150ms var(--ease), background 150ms var(--ease);
    }
    .dm-lead-link:active { transform: scale(0.98); background: #D7E3DA; }
    .dm-lead-link svg { width: 17px; height: 17px; fill: currentColor; flex-shrink: 0; }

    /* Мультирежимная галерея в досье */
    .gal-wrap {
      position: relative; border-radius: 18px; overflow: hidden;
      background: var(--surface); border: 1px solid var(--line);
      box-shadow: var(--sh-card); margin-bottom: 10px;
    }
    .gal-track {
      display: flex; overflow-x: auto; scroll-snap-type: x mandatory;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .gal-track::-webkit-scrollbar { display: none; }
    .gal-slide {
      flex: 0 0 100%; aspect-ratio: 4 / 3; scroll-snap-align: start; scroll-snap-stop: always;
      background: var(--surface-2); position: relative; cursor: zoom-in;
    }
    .gal-slide img { width: 100%; height: 100%; object-fit: cover; }
    .gal-slide--sheet {
      background: #FFFFFF;
      background-image: radial-gradient(rgba(20, 24, 21, 0.07) 1px, transparent 1px);
      background-size: 14px 14px;
      padding: 12px 12px 42px;
    }
    .gal-slide--sheet img { object-fit: contain; mix-blend-mode: multiply; }
    .gal-caption {
      position: absolute; left: 10px; bottom: 10px; z-index: 2; max-width: calc(100% - 110px);
      padding: 5px 11px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.74); backdrop-filter: blur(8px);
      color: #FFFFFF; font-size: 12px; font-weight: 600;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none;
    }
    .gal-counter {
      position: absolute; right: 10px; bottom: 10px; z-index: 2;
      padding: 5px 10px; border-radius: var(--r-pill);
      background: rgba(20, 24, 21, 0.74); backdrop-filter: blur(8px);
      color: #FFFFFF; font-size: 12px; font-weight: 600; pointer-events: none;
    }
    .gal-zoom-btn {
      position: absolute; top: 10px; right: 10px; z-index: 3;
      width: 38px; height: 38px; border-radius: 50%; border: 0;
      background: rgba(255, 255, 255, 0.92); backdrop-filter: blur(8px);
      color: var(--ink); cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 2px 10px rgba(20, 24, 21, 0.16);
    }
    .gal-zoom-btn svg { width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 1.9; }

    /* Навигация по режимам галереи / зонам объекта */
    .gal-modes {
      display: flex; gap: 6px; overflow-x: auto;
      margin: 0 -14px 14px; padding: 2px 14px;
      scrollbar-width: none; -webkit-overflow-scrolling: touch;
    }
    .gal-modes::-webkit-scrollbar { display: none; }
    .gmode-btn {
      flex: 0 0 auto; min-height: 38px; padding: 0 13px; border-radius: var(--r-pill);
      border: 1px solid var(--line-strong); background: var(--surface);
      color: var(--ink-2); font-size: 12.5px; font-weight: 600; white-space: nowrap; cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px;
    }
    .gmode-btn small { font-size: 11.5px; opacity: 0.75; font-weight: 600; }
    .gmode-btn.is-on { background: var(--ink); border-color: var(--ink); color: #FFFFFF; }

    /* Секции досье */
    .d-box {
      background: var(--surface); border: 1px solid var(--line);
      border-radius: 18px; padding: 15px; margin-bottom: 12px;
      box-shadow: var(--sh-card);
    }
    .d-box__hdr {
      display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
      margin-bottom: 11px;
    }
    .d-box__title { font-size: 15.5px; font-weight: 700; color: var(--ink); letter-spacing: -0.01em; }
    .d-box__sub { font-size: 12px; color: var(--muted); }

    /* Карточки выбора комплектации в проекте */
    .var-rail {
      display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; margin-bottom: 12px;
    }
    .var-card {
      width: 100%; min-width: 0; padding: 11px 13px; border-radius: 14px;
      border: 1.5px solid var(--line); background: var(--surface);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      text-align: left; cursor: pointer;
      transition: border-color 150ms var(--ease), background 150ms var(--ease);
    }
    .var-card__name { font-size: 14px; font-weight: 700; color: var(--ink); }
    .var-card__sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
    .var-card__r { text-align: right; flex-shrink: 0; }
    .var-card__price { font-size: 15px; font-weight: 800; color: var(--brand); }
    .var-card__rate { font-size: 11.5px; color: var(--muted); margin-top: 1px; }
    .var-card.is-on { border-color: var(--brand); background: var(--brand-soft); }

    /* Сетка ТЭП 2x2 */
    .tep-grid {
      display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;
    }
    .tep-cell {
      background: var(--paper); border: 1px solid var(--line);
      border-radius: 12px; padding: 10px 12px;
    }
    .tep-cell__lbl { display: block; font-size: 11.5px; color: var(--muted); line-height: 1.25; }
    .tep-cell__val { display: block; font-size: 15px; font-weight: 700; color: var(--ink); margin-top: 3px; }
    .docs-stamp {
      margin-top: 10px; padding: 9px 11px; border-radius: 11px;
      background: var(--surface-2); color: var(--ink-2);
      font-size: 12px; line-height: 1.35; display: flex; align-items: center; gap: 8px;
    }
    .docs-stamp svg { width: 16px; height: 16px; stroke: var(--brand); fill: none; stroke-width: 1.8; flex-shrink: 0; }

    /* Визуальная экспликация помещений со шкалами */
    .room-list { display: grid; gap: 9px; }
    .room-row { display: grid; gap: 4px; }
    .room-row.is-hidden { display: none; }
    .room-row__top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 13.5px; }
    .room-row__name { color: var(--ink-2); font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .room-row__area { font-weight: 700; color: var(--ink); flex-shrink: 0; }
    .room-bar { height: 6px; border-radius: 99px; background: var(--surface-2); overflow: hidden; }
    .room-bar__fill { height: 100%; border-radius: 99px; background: var(--brand); }
    .room-bar__fill--outdoor { background: var(--accent); }
    .room-bar__fill--aux { background: #6C8A78; }
    .more-btn {
      width: 100%; min-height: 40px; margin-top: 10px; border-radius: 10px;
      border: 1px solid var(--line-strong); background: var(--paper);
      color: var(--ink-2); font-size: 13px; font-weight: 600; cursor: pointer;
    }

    /* Табы Конструктив / Пирог / Что входит */
    .spec-tabs {
      display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px;
      padding: 4px; background: var(--surface-2); border-radius: 11px; margin-bottom: 12px;
    }
    .spec-tab {
      min-height: 38px; border: 0; border-radius: 8px; background: transparent;
      color: var(--ink-2); font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .spec-tab.is-on { background: var(--surface); color: var(--ink); font-weight: 700; box-shadow: 0 1px 2px rgba(20,24,21,0.08); }
    .spec-pane { display: none; }
    .spec-pane.is-on { display: block; }

    .inc-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
    .inc-list li {
      position: relative; padding-left: 22px; font-size: 13.5px; color: var(--ink-2); line-height: 1.42;
    }
    .inc-list li::before {
      content: '✓'; position: absolute; left: 0; top: 0; color: var(--brand); font-weight: 800;
    }
    .inc-list li.is-opt { color: var(--muted); }
    .inc-list li.is-opt::before { content: '○'; color: var(--muted); font-weight: 600; }

    .struct-table { display: grid; gap: 7px; }
    .struct-row {
      display: flex; justify-content: space-between; gap: 12px;
      padding-bottom: 7px; border-bottom: 1px solid var(--line); font-size: 13px;
    }
    .struct-row:last-child { border-bottom: 0; padding-bottom: 0; }
    .struct-row__k { color: var(--muted); flex: 0 0 38%; }
    .struct-row__v { color: var(--ink); font-weight: 600; text-align: right; }

    .layer-pills { display: flex; gap: 6px; margin: 12px 0 10px; overflow-x: auto; scrollbar-width: none; }
    .layer-pills::-webkit-scrollbar { display: none; }
    .layer-pill {
      flex: 0 0 auto; min-height: 34px; padding: 0 12px; border-radius: var(--r-pill);
      border: 1px solid var(--line-strong); background: var(--paper);
      color: var(--ink-2); font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    .layer-pill.is-on { background: var(--brand); border-color: var(--brand); color: #FFFFFF; }
    .layer-stack { display: grid; gap: 6px; }
    .layer-step {
      display: flex; align-items: center; gap: 10px;
      padding: 7px 10px; border-radius: 10px; background: var(--paper); border: 1px solid var(--line);
      font-size: 13px; color: var(--ink-2);
    }
    .layer-step__n {
      width: 20px; height: 20px; border-radius: 50%; background: var(--brand-soft); color: var(--brand);
      font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    }

    /* Перекрёстная карточка связи Проект <-> Построенный дом */
    .cross-card {
      width: 100%; padding: 11px 13px; border-radius: 16px; margin-bottom: 12px;
      border: 1px solid rgba(25, 59, 41, 0.20); background: var(--brand-soft);
      display: flex; align-items: center; gap: 12px; text-align: left; cursor: pointer;
    }
    .cross-card img { width: 58px; height: 46px; border-radius: 10px; object-fit: cover; flex-shrink: 0; }
    .cross-card__txt { flex: 1; min-width: 0; }
    .cross-card__eyebrow { display: block; font-size: 11px; font-weight: 700; color: var(--brand); }
    .cross-card__title { display: block; font-size: 13.5px; font-weight: 700; color: var(--ink); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cross-card svg { width: 18px; height: 18px; stroke: var(--brand); fill: none; stroke-width: 2; flex-shrink: 0; }

    /* Полноэкранный лайтбокс чертежей и фото */
    .zoom-bg {
      position: fixed; inset: 0; z-index: 90;
      background: rgba(16, 19, 17, 0.96);
      display: flex; flex-direction: column;
      opacity: 0; visibility: hidden; pointer-events: none;
      transition: opacity 200ms var(--ease), visibility 200ms;
    }
    .zoom-bg.is-open { opacity: 1; visibility: visible; pointer-events: auto; }
    .zoom-top {
      padding: calc(10px + var(--safe-t)) 14px 10px;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      color: #FFFFFF;
    }
    .zoom-title { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .zoom-close {
      width: 44px; height: 44px; border-radius: 50%; border: 0;
      background: rgba(255, 255, 255, 0.14); color: #FFFFFF; cursor: pointer;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .zoom-close svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 2; }
    .zoom-stage {
      flex: 1; display: flex; align-items: center; justify-content: center;
      overflow: auto; padding: 8px 10px; touch-action: pan-x pan-y pinch-zoom;
    }
    .zoom-stage img {
      max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 10px;
      background: #FFFFFF;
    }
    .zoom-nav {
      padding: 10px 16px calc(16px + var(--safe-b));
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .zoom-btn {
      min-height: 44px; padding: 0 18px; border-radius: var(--r-pill); border: 0;
      background: rgba(255, 255, 255, 0.14); color: #FFFFFF; font-size: 13.5px; font-weight: 600; cursor: pointer;
    }
    .zoom-count { color: rgba(255, 255, 255, 0.78); font-size: 13px; font-weight: 600; }

    /* Форма заявки */
    .summary-pill {
      background: var(--surface-2); border-radius: 12px; padding: 11px 13px;
      font-size: 13px; color: var(--ink-2); line-height: 1.4; margin-bottom: 14px;
    }
    .field { display: grid; gap: 6px; margin-bottom: 12px; }
    .field__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .field label { font-size: 13.5px; font-weight: 600; color: var(--ink-2); }
    .phone-max-btn {
      min-height: 30px; padding: 4px 10px; border-radius: var(--r-pill);
      border: 1px solid rgba(25, 59, 41, 0.22); background: var(--brand-soft);
      color: var(--brand); font-size: 12px; font-weight: 700; cursor: pointer;
      display: none; align-items: center; gap: 5px;
      transition: transform 140ms var(--ease), background 140ms var(--ease);
    }
    .phone-max-btn.is-visible { display: inline-flex; }
    .phone-max-btn:active { transform: scale(0.96); background: #D7E3DA; }
    .phone-max-btn svg { width: 13px; height: 13px; fill: currentColor; flex-shrink: 0; }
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

    .legal { font-size: 11.5px; color: var(--muted); text-align: center; padding: 14px 8px 4px; line-height: 1.5; }
    .legal a { color: var(--muted); }

    /* Плавающий стеклянный таббар */
    .tabbar {
      position: fixed; left: 12px; right: 12px; bottom: calc(10px + var(--safe-b));
      max-width: 536px; margin: 0 auto; z-index: 40;
      background: var(--glass); backdrop-filter: blur(18px) saturate(160%); -webkit-backdrop-filter: blur(18px) saturate(160%);
      border: 1px solid var(--line); border-radius: 22px; box-shadow: var(--sh-float);
      padding: 5px;
    }
    .tabbar__in { display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px; }
    .tab {
      min-height: 52px; border: 0; background: transparent; border-radius: 17px;
      color: var(--muted); display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 3px; font-size: 10.5px; font-weight: 600; cursor: pointer; padding: 0 2px;
      transition: background 180ms var(--ease), color 180ms var(--ease), transform 140ms var(--ease);
    }

    /* ===== ЭКРАН 5: ИИ-КОНСУЛЬТАНТ ===== */
    #scr-ai { padding-bottom: 84px; }
    .trust-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      margin: -8px 0 14px; padding: 9px 13px; border-radius: 13px;
      background: rgba(25, 59, 41, 0.07); border: 1px solid rgba(25, 59, 41, 0.14);
      font-size: 12px; color: var(--brand); font-weight: 600; line-height: 1.3;
    }
    .trust-strip__dot {
      width: 7px; height: 7px; border-radius: 50%; background: var(--brand); flex-shrink: 0;
    }
    .trust-strip__txt { flex: 1; min-width: 0; }
    .trust-strip__id {
      font-size: 11px; font-weight: 700; color: var(--brand);
      background: #FFFFFF; padding: 3px 8px; border-radius: 999px; white-space: nowrap;
      border: 1px solid rgba(25, 59, 41, 0.14);
    }
    .ai-banner {
      width: 100%; margin: 0 0 20px; padding: 13px 15px; border-radius: 16px;
      border: 1px solid rgba(25, 59, 41, 0.16); background: var(--surface);
      box-shadow: var(--sh-card); display: flex; align-items: center; gap: 12px;
      text-align: left; cursor: pointer; transition: transform 150ms var(--ease);
    }
    .ai-banner:active { transform: scale(0.985); }
    .ai-banner__ico {
      width: 40px; height: 40px; border-radius: 12px; flex-shrink: 0;
      background: var(--brand); color: #FFFFFF;
      display: flex; align-items: center; justify-content: center;
    }
    .ai-banner__ico svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 1.8; }
    .ai-banner__txt { flex: 1; min-width: 0; }
    .ai-banner__title { display: block; font-size: 14.5px; font-weight: 700; color: var(--ink); line-height: 1.2; }
    .ai-banner__sub { display: block; font-size: 12px; color: var(--muted); margin-top: 2px; }
    .ai-banner__arr { width: 18px; height: 18px; stroke: var(--brand); fill: none; stroke-width: 2; flex-shrink: 0; }

    .ai-hdr {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      margin-bottom: 10px;
    }
    .ai-status {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 12.5px; color: var(--muted); margin-top: 3px;
    }
    .ai-status::before {
      content: ''; width: 7px; height: 7px; border-radius: 50%; background: #2D9D5B; flex-shrink: 0;
    }
    .ai-clear {
      min-height: 36px; padding: 0 12px; border-radius: var(--r-pill);
      border: 1px solid var(--line-strong); background: var(--surface);
      color: var(--ink-2); font-size: 12.5px; font-weight: 600; cursor: pointer; flex-shrink: 0;
    }
    .ai-prompts {
      display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 14px;
    }
    .ai-chip {
      min-height: 36px; padding: 7px 12px; border-radius: 12px;
      border: 1px solid rgba(25, 59, 41, 0.16); background: var(--surface);
      color: var(--ink-2); font-size: 12.5px; font-weight: 600; text-align: left; cursor: pointer;
      transition: background 140ms var(--ease), border-color 140ms var(--ease);
    }
    .ai-chip:active { background: var(--brand-soft); border-color: var(--brand); color: var(--brand); }

    .ai-log { display: grid; gap: 10px; }
    .ai-msg { display: flex; flex-direction: column; gap: 6px; max-width: 92%; }
    .ai-msg--user { align-self: end; justify-self: end; align-items: flex-end; }
    .ai-msg--bot { align-self: start; justify-self: start; align-items: flex-start; }
    .ai-bubble {
      padding: 11px 14px; border-radius: 16px; font-size: 14px; line-height: 1.46;
      white-space: pre-line; word-break: break-word;
    }
    .ai-msg--bot .ai-bubble {
      background: var(--surface); color: var(--ink); border: 1px solid var(--line);
      border-bottom-left-radius: 6px; box-shadow: var(--sh-card);
    }
    .ai-msg--user .ai-bubble {
      background: var(--brand); color: #FFFFFF; border-bottom-right-radius: 6px;
    }
    .ai-attach { display: flex; flex-wrap: wrap; gap: 6px; }
    .ai-proj-pill {
      min-height: 36px; padding: 6px 11px; border-radius: 11px;
      border: 1px solid rgba(25, 59, 41, 0.22); background: var(--brand-soft);
      color: var(--brand); font-size: 12.5px; font-weight: 700; cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px;
    }
    .ai-act-pill {
      min-height: 36px; padding: 6px 11px; border-radius: 11px;
      border: 1px solid var(--line-strong); background: var(--surface);
      color: var(--ink); font-size: 12.5px; font-weight: 600; cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px;
    }

    .ai-dock {
      position: fixed; left: 12px; right: 12px;
      bottom: calc(var(--tabbar-h) + var(--safe-b) + 16px);
      max-width: 536px; margin: 0 auto; z-index: 35;
      background: var(--glass); backdrop-filter: blur(18px) saturate(160%); -webkit-backdrop-filter: blur(18px) saturate(160%);
      border: 1px solid rgba(25, 59, 41, 0.16); border-radius: 18px; box-shadow: var(--sh-float);
      padding: 6px 6px 6px 12px;
      display: flex; align-items: center; gap: 8px;
      opacity: 0; transform: translateY(16px); pointer-events: none;
      transition: opacity 220ms var(--ease), transform 260ms var(--ease);
    }
    .ai-dock.is-visible { opacity: 1; transform: translateY(0); pointer-events: auto; }
    .ai-dock input {
      flex: 1; min-width: 0; min-height: 44px; border: 0; background: transparent;
      font-size: 16px; color: var(--ink); outline: none; padding: 4px 0;
    }
    .ai-dock__send {
      width: 44px; height: 44px; border-radius: 13px; border: 0; flex-shrink: 0;
      background: var(--brand); color: #FFFFFF; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: transform 140ms var(--ease), opacity 140ms var(--ease);
    }
    .ai-dock__send:active { transform: scale(0.94); }
    .ai-dock__send:disabled { opacity: 0.55; }
    .ai-dock__send svg { width: 19px; height: 19px; stroke: currentColor; fill: none; stroke-width: 2; }
    .tab:active { transform: scale(0.95); }
    .tab svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
    .tab.is-on { background: var(--brand-soft); color: var(--brand); font-weight: 700; }
    .tab.is-on svg { stroke-width: 1.9; }

    /* Адаптация под узкие экраны 360px */
    @media (max-width: 374px) {
      .hero__title { font-size: 24px; }
      h1 { font-size: 22px; }
      .dm-top-btn { padding: 0 11px; font-size: 12.5px; }
      .sheet__price { font-size: 17px; }
      .sheet__cta { padding: 0 13px; font-size: 13.5px; }
      .calc-dock__sum { font-size: 18.5px; }
      .calc-dock__cta { padding: 0 13px; font-size: 13.5px; }
      .area-big { font-size: 24px; }
      .pcard__price { font-size: 18px; }
      .pcard__cval { font-size: 12px; }
      .pcard__cta-pill { padding: 0 10px; font-size: 12.5px; }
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
      <div class="topbar__actions">
        <a class="dm-top-btn" href="${maxDmUrl}" target="_blank" rel="noopener" data-max-dm="topbar" aria-label="Написать в личные сообщения MAX">
          <svg viewBox="0 0 25 24" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12.3405 23.9342C9.97568 23.9342 8.87728 23.5899 6.97252 22.2125C5.76041 23.762 1.94518 24.9672 1.77774 22.9012C1.77774 21.3535 1.42788 20.0492 1.04269 18.6132C0.570922 16.8544 0.0461426 14.898 0.0461426 12.0546C0.0461426 5.27426 5.6424 0.175079 12.2777 0.175079C18.913 0.175079 24.1153 5.52322 24.1153 12.1205C24.1153 18.7178 18.7474 23.9342 12.3405 23.9342ZM12.4368 6.03673C9.20791 5.86848 6.68817 8.0948 6.13253 11.5794C5.6724 14.465 6.48821 17.9812 7.18602 18.1582C7.51488 18.2416 8.35763 17.564 8.87711 17.0475C9.73154 17.5981 10.712 18.0245 11.8019 18.0813C15.1168 18.254 18.0544 15.6761 18.228 12.382C18.4016 9.08792 15.7517 6.20946 12.4368 6.03673Z"/></svg>
          <span>Написать</span>
        </a>
        <a class="call-btn" href="tel:+79201716969" aria-label="Позвонить: 8 (920) 171-69-69">
          <svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>
        </a>
      </div>
    </div>
  </header>

  <main class="app">
    <!-- ЭКРАН 1: ГЛАВНАЯ -->
    <section class="screen is-active" id="scr-home">
      <div class="hero">
        <img class="hero__img" src="${heroClean}" alt="Построенный каркасный дом Каркас Комфорт">
        <button type="button" class="hero__badge" id="hero-case-btn">${heroBadge}</button>
        <div class="hero__body">
          <h1 class="hero__title">Каркасные дома в Твери и МО</h1>
          <p class="hero__sub">Тёплый контур от 57 000 ₽/м². Поэтапная оплата по договору, гарантия 5 лет.</p>
          <button type="button" class="btn btn--white" data-go="calc">
            <span>Рассчитать стоимость</span>
            <svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
          </button>
        </div>
      </div>

      <div class="facts">
        <div class="facts__cell"><span class="facts__val">от 1,5 мес.</span><span class="facts__lbl">срок сборки</span></div>
        <div class="facts__cell"><span class="facts__val">5–6 этапов</span><span class="facts__lbl">оплата по работам</span></div>
        <div class="facts__cell"><span class="facts__val">В чат MAX</span><span class="facts__lbl">готовая смета</span></div>
      </div>

      <div class="trust-strip" role="note">
        <span class="trust-strip__dot" aria-hidden="true"></span>
        <span class="trust-strip__txt">Эскроу Банк ДОМ.РФ · договор с ООО · 11 объектов</span>
        <span class="trust-strip__id">ID 4155</span>
      </div>

      <button type="button" class="ai-banner" data-go="ai">
        <span class="ai-banner__ico" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 3l1.9 4.8L19 9.5l-4.2 3.1 1.4 5L12 14.8 7.8 17.6l1.4-5L5 9.5l5.1-1.7z"/></svg>
        </span>
        <span class="ai-banner__txt">
          <span class="ai-banner__title">ИИ-консультант по домам и сметам</span>
          <span class="ai-banner__sub">Подберёт проект, посчитает этапы и объяснит пирог стен</span>
        </span>
        <svg class="ai-banner__arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
      </button>

      <div class="sec-hdr">
        <h2>Готовые проекты</h2>
        <button type="button" class="sec-link" data-go="projects">Все 8 →</button>
      </div>
      <div class="hscroll" id="home-projects"></div>

      <div class="sec-hdr">
        <h2>Построенные дома</h2>
        <button type="button" class="sec-link" data-go="cases">Все ${normalizedCases.length} →</button>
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
      <p class="screen-sub">Выберите параметры — смета и этапы обновятся сразу</p>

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
            <h2>Разбивка оплаты по этапам</h2>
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
      <div class="sec-hdr" style="margin-bottom:2px;">
        <h1>Готовые проекты</h1>
        <span class="muted tnum" id="p-count">8 проектов</span>
      </div>
      <p class="screen-sub" style="margin-bottom:4px;">Листайте фото и планировки прямо в карточке</p>
      <div class="filter-strip" id="p-filter">
        <button type="button" class="pill is-on" data-pf="all">Все 8</button>
        <button type="button" class="pill" data-pf="s">До 100 м²</button>
        <button type="button" class="pill" data-pf="m">100–120 м²</button>
        <button type="button" class="pill" data-pf="l">От 120 м²</button>
        <button type="button" class="pill" data-pf="terrace">С террасой</button>
        <button type="button" data-pf="light" class="pill">Второй свет</button>
      </div>
      <div class="card-list" id="projects-list"></div>
    </section>

    <!-- ЭКРАН 4: ПОСТРОЕНО -->
    <section class="screen" id="scr-cases">
      <div class="sec-hdr" style="margin-bottom:2px;">
        <h1>Построенные дома</h1>
        <span class="muted tnum" id="cases-count">${normalizedCases.length} объектов</span>
      </div>
      <p class="screen-sub" style="margin-bottom:4px;">Живые съёмки снаружи, внутри, в санузлах и котельных</p>
      <div class="filter-strip" id="cases-filter">
        <button type="button" class="pill is-on" data-cf="all">Все объекты</button>
        <button type="button" class="pill" data-cf="interior">С интерьером и сетями</button>
        <button type="button" class="pill" data-cf="terrace">С террасой</button>
        <button type="button" class="pill" data-cf="construction">Этап стройки</button>
      </div>
      <div class="card-list" id="cases-list"></div>
    </section>

    <!-- ЭКРАН 5: ИИ-КОНСУЛЬТАНТ -->
    <section class="screen" id="scr-ai">
      <div class="ai-hdr">
        <div>
          <h1>ИИ-консультант</h1>
          <div class="ai-status">Инженер-гид · 8 проектов, 11 объектов и реальные сметы</div>
        </div>
        <button type="button" class="ai-clear" id="ai-clear">Сбросить</button>
      </div>
      <div class="ai-prompts" id="ai-prompts">
        <button type="button" class="ai-chip" data-q="Сколько стоит каркасный дом 100 м² под ключ?">Сколько стоит дом 100 м²?</button>
        <button type="button" class="ai-chip" data-q="Подбери проект на 3 спальни с террасой до 8 млн">Подбери на 3 спальни до 8 млн</button>
        <button type="button" class="ai-chip" data-q="Какой пирог стен и пола для зимы в Тверской области?">Пирог стен и пола для зимы</button>
        <button type="button" class="ai-chip" data-q="Как проходит оплата по этапам и эскроу ДОМ.РФ?">Этапы оплаты и эскроу</button>
        <button type="button" class="ai-chip" data-q="Чем ваш каркасный дом лучше модульного дома из цеха?">Каркасник vs модульный дом</button>
        <button type="button" class="ai-chip" data-q="Как записаться на просмотр живой стройки в выходные?">Посмотреть стройку в выходные</button>
      </div>
      <div class="ai-log" id="ai-log" aria-live="polite"></div>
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

  <!-- ЛИПКАЯ ПАНЕЛЬ ВВОДА ВОПРОСА ИИ-КОНСУЛЬТАНТУ -->
  <form class="ai-dock" id="ai-dock" novalidate>
    <input type="text" id="ai-input" placeholder="Спросите про цену, проект, фундамент…" autocomplete="off" maxlength="600">
    <button type="submit" class="ai-dock__send" id="ai-send" aria-label="Отправить вопрос">
      <svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
    </button>
  </form>

  <!-- ШТОРКА АРХИТЕКТУРНОГО ДОСЬЕ ПРОЕКТА / ОБЪЕКТА -->
  <div class="sheet-bg" id="detail-bg" aria-hidden="true">
    <div class="sheet">
      <div class="sheet__top">
        <div class="sheet__bar"></div>
        <div class="sheet__hdr">
          <div style="min-width:0;">
            <h2 id="d-title"></h2>
            <div class="sheet__sub" id="d-subtitle"></div>
          </div>
          <button type="button" class="sheet__close" id="d-close" aria-label="Закрыть">
            <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>
      <div class="sheet__scroll" id="d-scroll">
        <div class="gal-wrap" id="d-gal-wrap">
          <div class="gal-track" id="d-gallery"></div>
          <button type="button" class="gal-zoom-btn" id="d-zoom-btn" aria-label="Увеличить чертёж или фото">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/></svg>
          </button>
          <div class="gal-caption" id="d-gal-caption"></div>
          <div class="gal-counter tnum" id="d-gal-counter">1 / 1</div>
        </div>
        <div class="gal-modes" id="d-gal-modes"></div>
        <div id="d-body"></div>
      </div>
      <div class="sheet__foot" id="d-foot">
        <div id="d-price-box" style="min-width:0;">
          <div class="sheet__price tnum" id="d-foot-price"></div>
          <div class="sheet__plbl" id="d-foot-lbl" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
        </div>
        <div class="sheet__foot-actions" id="d-foot-actions">
          <a class="sheet__dm" href="${maxDmUrl}" target="_blank" rel="noopener" data-max-dm="dossier" aria-label="Написать в личку MAX" title="Написать в личку MAX">
            <svg viewBox="0 0 25 24" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12.3405 23.9342C9.97568 23.9342 8.87728 23.5899 6.97252 22.2125C5.76041 23.762 1.94518 24.9672 1.77774 22.9012C1.77774 21.3535 1.42788 20.0492 1.04269 18.6132C0.570922 16.8544 0.0461426 14.898 0.0461426 12.0546C0.0461426 5.27426 5.6424 0.175079 12.2777 0.175079C18.913 0.175079 24.1153 5.52322 24.1153 12.1205C24.1153 18.7178 18.7474 23.9342 12.3405 23.9342ZM12.4368 6.03673C9.20791 5.86848 6.68817 8.0948 6.13253 11.5794C5.6724 14.465 6.48821 17.9812 7.18602 18.1582C7.51488 18.2416 8.35763 17.564 8.87711 17.0475C9.73154 17.5981 10.712 18.0245 11.8019 18.0813C15.1168 18.254 18.0544 15.6761 18.228 12.382C18.4016 9.08792 15.7517 6.20946 12.4368 6.03673Z"/></svg>
          </a>
          <button type="button" class="sheet__cta" id="d-cta">Получить смету</button>
        </div>
      </div>
    </div>
  </div>

  <!-- ПОЛНОЭКРАННЫЙ ЗУМ ЧЕРТЕЖЕЙ, ПЛАНИРОВОК И ФОТО -->
  <div class="zoom-bg" id="zoom-bg" aria-hidden="true">
    <div class="zoom-top">
      <div class="zoom-title" id="z-title"></div>
      <button type="button" class="zoom-close" id="z-close" aria-label="Закрыть просмотр">
        <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="zoom-stage" id="z-stage">
      <img id="z-img" src="" alt="">
    </div>
    <div class="zoom-nav">
      <button type="button" class="zoom-btn" id="z-prev">← Пред.</button>
      <span class="zoom-count tnum" id="z-count">1 / 1</span>
      <button type="button" class="zoom-btn" id="z-next">След. →</button>
    </div>
  </div>

  <!-- ШТОРКА ЗАЯВКИ (152-ФЗ) -->
  <div class="sheet-bg" id="lead-bg" aria-hidden="true" style="z-index:75;">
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
      <div class="sheet__scroll" style="background:var(--surface);">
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
              <div class="field__top">
                <label for="l-phone">Телефон</label>
                <button type="button" class="phone-max-btn" id="l-phone-max">
                  <svg viewBox="0 0 25 24" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12.3405 23.9342C9.97568 23.9342 8.87728 23.5899 6.97252 22.2125C5.76041 23.762 1.94518 24.9672 1.77774 22.9012C1.77774 21.3535 1.42788 20.0492 1.04269 18.6132C0.570922 16.8544 0.0461426 14.898 0.0461426 12.0546C0.0461426 5.27426 5.6424 0.175079 12.2777 0.175079C18.913 0.175079 24.1153 5.52322 24.1153 12.1205C24.1153 18.7178 18.7474 23.9342 12.3405 23.9342ZM12.4368 6.03673C9.20791 5.86848 6.68817 8.0948 6.13253 11.5794C5.6724 14.465 6.48821 17.9812 7.18602 18.1582C7.51488 18.2416 8.35763 17.564 8.87711 17.0475C9.73154 17.5981 10.712 18.0245 11.8019 18.0813C15.1168 18.254 18.0544 15.6761 18.228 12.382C18.4016 9.08792 15.7517 6.20946 12.4368 6.03673Z"/></svg>
                  <span>Вставить из MAX</span>
                </button>
              </div>
              <input type="tel" id="l-phone" name="phone" required autocomplete="tel" inputmode="tel" placeholder="+7 (900) 000-00-00">
            </div>
            <label class="consent">
              <input type="checkbox" id="l-consent" name="consent" checked required>
              <span>Согласен на <a href="/soglasie/" target="_blank" rel="noopener">обработку персональных данных</a> (152-ФЗ)</span>
            </label>
            <div class="err" id="l-err"></div>
            <button type="submit" class="btn" id="l-submit">Отправить смету в MAX</button>
            <a class="dm-lead-link" href="${maxDmUrl}" target="_blank" rel="noopener" data-max-dm="lead_sheet">
              <svg viewBox="0 0 25 24" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12.3405 23.9342C9.97568 23.9342 8.87728 23.5899 6.97252 22.2125C5.76041 23.762 1.94518 24.9672 1.77774 22.9012C1.77774 21.3535 1.42788 20.0492 1.04269 18.6132C0.570922 16.8544 0.0461426 14.898 0.0461426 12.0546C0.0461426 5.27426 5.6424 0.175079 12.2777 0.175079C18.913 0.175079 24.1153 5.52322 24.1153 12.1205C24.1153 18.7178 18.7474 23.9342 12.3405 23.9342ZM12.4368 6.03673C9.20791 5.86848 6.68817 8.0948 6.13253 11.5794C5.6724 14.465 6.48821 17.9812 7.18602 18.1582C7.51488 18.2416 8.35763 17.564 8.87711 17.0475C9.73154 17.5981 10.712 18.0245 11.8019 18.0813C15.1168 18.254 18.0544 15.6761 18.228 12.382C18.4016 9.08792 15.7517 6.20946 12.4368 6.03673Z"/></svg>
              <span>Написать напрямую в личку MAX</span>
            </a>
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
      <button type="button" class="tab" data-go="ai">
        <svg viewBox="0 0 24 24"><path d="M12 3l1.9 4.8L19 9.5l-4.2 3.1 1.4 5L12 14.8 7.8 17.6l1.4-5L5 9.5l5.1-1.7z"/></svg>
        <span>ИИ-гид</span>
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
    function safePromise(val) {
      if (val && typeof val.catch === 'function') val.catch(() => {});
    }
    const haptic = (lvl = 'light') => {
      if (!isMaxEnv) return;
      try { if (WA && WA.HapticFeedback) safePromise(WA.HapticFeedback.impactOccurred(lvl)); } catch (_) {}
    };
    const fmtNum = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n));
    const money = (n) => fmtNum(n) + ' ₽';
    const shortMln = (n) => (n >= 1000000 ? (Math.round((n / 1000000) * 100) / 100).toString().replace('.', ',') + ' млн ₽' : Math.round(n / 1000) + ' тыс. ₽');
    const stageColors = ['#193B29', '#25533A', '#356E4E', '#53896B', '#8A5A17', '#B7853C'];

    function escHtml(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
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
    function objWord(n) {
      const x = Math.abs(n) % 100, y = x % 10;
      if (x > 10 && x < 20) return n + ' объектов';
      if (y === 1) return n + ' объект';
      if (y >= 2 && y <= 4) return n + ' объекта';
      return n + ' объектов';
    }
    function floorsTxt(f) {
      return f === 1 ? '1 этаж' : f === 1.5 ? '1,5 этажа' : '2 этажа';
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
          tab: p.get('tb') || '',
          area: p.get('a') || '',
          project: p.get('pr') || '',
          tier: p.get('tr') || '',
          offer: p.get('of') || '',
        };
      } catch (_) { return {}; }
    }

    const qs = new URLSearchParams(location.search);
    const startRaw = (WA && WA.initDataUnsafe && WA.initDataUnsafe.start_param) || qs.get('startapp') || '';
    const fromStart = decodeStartParam(startRaw);
    let savedTrack = {};
    try { savedTrack = JSON.parse(sessionStorage.getItem('kk_max_track') || '{}') || {}; } catch (_) {}
    const track = {
      yclid: qs.get('yclid') || fromStart.yclid || savedTrack.yclid || '',
      ym_uid: readCookie('_ym_uid') || fromStart.ym_uid || savedTrack.ym_uid || '',
      utm_source: qs.get('utm_source') || fromStart.utm_source || savedTrack.utm_source || (isMaxEnv ? 'max' : ''),
      utm_medium: qs.get('utm_medium') || fromStart.utm_medium || savedTrack.utm_medium || (isMaxEnv ? 'miniapp' : ''),
      utm_campaign: qs.get('utm_campaign') || fromStart.utm_campaign || savedTrack.utm_campaign || (startRaw && !startRaw.startsWith('t_') ? startRaw : ''),
      utm_content: qs.get('utm_content') || fromStart.utm_content || savedTrack.utm_content || '',
      utm_term: qs.get('utm_term') || fromStart.utm_term || savedTrack.utm_term || '',
    };
    try { sessionStorage.setItem('kk_max_track', JSON.stringify(track)); } catch (_) {}

    const entryDeepLink = {
      tab: (qs.get('tab') || fromStart.tab || (location.hash ? location.hash.replace(/^#/, '') : '')).toLowerCase(),
      area: Number(qs.get('area') || fromStart.area || 0) || 0,
      project: (qs.get('project') || fromStart.project || '').trim(),
      tier: (qs.get('tier') || fromStart.tier || '').trim(),
      offer: (qs.get('offer') || fromStart.offer || '').trim().toLowerCase(),
    };

    function reachGoal(name, params) {
      try { if (typeof window.ym === 'function') window.ym(DATA.metrikaId, 'reachGoal', name, params || {}); } catch (_) {}
    }
    try {
      if (typeof window.ym === 'function' && (track.yclid || track.utm_campaign || track.utm_source)) {
        window.ym(DATA.metrikaId, 'params', {
          max_entry: {
            yclid: track.yclid || undefined,
            utm_source: track.utm_source || undefined,
            utm_medium: track.utm_medium || undefined,
            utm_campaign: track.utm_campaign || undefined,
            utm_content: track.utm_content || undefined,
            utm_term: track.utm_term || undefined,
            offer: entryDeepLink.offer || undefined,
          },
        });
      }
    } catch (_) {}

    /* ---------- Прямой переход в личные сообщения MAX (как на сайте) ---------- */
    function bindMaxDmLinks() {
      document.querySelectorAll('[data-max-dm]').forEach((link) => {
        if (link.dataset.dmBound) return;
        link.dataset.dmBound = '1';
        link.addEventListener('click', (e) => {
          const url = DATA.maxFallback || link.getAttribute('href') || '';
          if (!url) return;
          haptic('light');
          reachGoal('max_click', { place: link.dataset.maxDm || 'miniapp' });
          if (isMaxEnv && WA && typeof WA.openMaxLink === 'function') {
            e.preventDefault();
            try { safePromise(WA.openMaxLink(url)); } catch (_) { location.href = url; }
          }
        });
      });
    }
    bindMaxDmLinks();

    /* ---------- MAX Bridge ---------- */
    let maxUser = null;
    try {
      if (WA && isMaxEnv) {
        safePromise(WA.ready());
        maxUser = (WA.initDataUnsafe && WA.initDataUnsafe.user) || null;
        if (maxUser && maxUser.first_name) {
          document.getElementById('greeting').textContent = 'Здравствуйте, ' + maxUser.first_name;
          document.getElementById('l-name').value = maxUser.first_name;
        }
        if (WA.BackButton) {
          safePromise(WA.BackButton.onClick(() => {
            if (document.getElementById('zoom-bg').classList.contains('is-open')) { closeZoom(); return; }
            if (document.getElementById('lead-bg').classList.contains('is-open')) { closeLead(); return; }
            if (document.getElementById('detail-bg').classList.contains('is-open')) { closeDetail(); return; }
            if (currentTab !== 'home') { goTab('home'); return; }
            try { safePromise(WA.close()); } catch (_) {}
          }));
        }
      }
    } catch (_) {}
    reachGoal('maxapp_open', { start: startRaw || 'direct' });

    /* ---------- Навигация и состояние липкой плашки ---------- */
    let currentTab = 'home';
    const calcDock = document.getElementById('calc-dock');
    const aiDock = document.getElementById('ai-dock');
    function syncChrome() {
      const sheetOpen = document.getElementById('detail-bg').classList.contains('is-open')
        || document.getElementById('lead-bg').classList.contains('is-open')
        || document.getElementById('zoom-bg').classList.contains('is-open');
      document.body.classList.toggle('sheet-open', sheetOpen);
      calcDock.classList.toggle('is-visible', currentTab === 'calc' && !sheetOpen);
      aiDock.classList.toggle('is-visible', currentTab === 'ai' && !sheetOpen);
      try {
        if (isMaxEnv && WA && WA.BackButton) {
          safePromise((currentTab !== 'home' || sheetOpen) ? WA.BackButton.show() : WA.BackButton.hide());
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

    /* ---------- Цены, комплектации и этапы оплаты ---------- */
    function projBasePrice(p) {
      return (p.prices && p.prices.kontur) || p.price || p.priceFrom || Math.round(p.area * DATA.pricing.ratePerM2.standart);
    }
    function projTopPrice(p) {
      return (p.prices && p.prices.pod_kluch) || Math.round(p.area * DATA.pricing.ratePerM2.pod_kluch);
    }
    function projPriceKind(p) {
      if (p.packages && p.packages.length) return 'С сетями / под ключ';
      if (p.priceNote && /коммуникац/i.test(p.priceNote)) return 'С сетями по смете';
      if (p.priceNote) return 'По договору';
      return 'Тёплый контур';
    }
    function projStageTierKey(p, variantPrice, variantText) {
      if (/контур/i.test(variantText || '')) return 'standart';
      if (/ремонт|под ключ|чистов/i.test(variantText || '')) return 'pod_kluch';
      if (/коммуникац|сетями/i.test(variantText || '')) return 'komfort';
      if (p.layers && p.layers.length) return 'pod_kluch';
      const rate = variantPrice / (p.area || 100);
      if (rate >= 73000) return 'pod_kluch';
      if (rate >= 63000) return 'komfort';
      return 'standart';
    }
    function projTerm(p) {
      if (p.term) return p.term.replace('месяца', 'мес.').replace('месяцев', 'мес.');
      const hit = DATA.pricing.terms.find((t) => p.area <= t.maxArea);
      return (hit ? hit.text : '2–3 месяца').replace('месяца', 'мес.').replace('месяцев', 'мес.');
    }
    function buildStagesHtml(totalSum, tierKey) {
      const active = DATA.pricing.stages.filter((s) => (s.share[tierKey] || 0) > 0);
      const bar = '<div class="stages-bar">'
        + active.map((s, i) => '<span style="flex:' + s.share[tierKey] + ';background:' + stageColors[i % stageColors.length] + ';"></span>').join('')
        + '</div>';
      const rows = active.map((s, i) => {
        const sh = s.share[tierKey] || 0;
        return '<div class="stage-row">'
          + '<span class="stage-row__l"><span class="stage-dot" style="background:' + stageColors[i % stageColors.length] + ';"></span><span>' + escHtml(s.name) + '</span></span>'
          + '<span class="stage-row__r"><span class="stage-row__pct tnum">' + Math.round(sh * 100) + '%</span><span class="stage-row__val tnum">' + money(totalSum * sh) + '</span></span>'
          + '</div>';
      }).join('');
      return { count: active.length, firstSum: totalSum * (active[0] ? active[0].share[tierKey] : 0.12), html: bar + rows };
    }

    /* ---------- Главная: Hero-бейдж, витрины проектов и объектов ---------- */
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
      const baseP = projBasePrice(p);
      const perM = Math.round(baseP / p.area / 1000);
      const d = document.createElement('article');
      d.className = 'rail-card';
      const img = (p.viz[0] && p.viz[0].sm) || '';
      const badgeRight = p.builtCaseSlug
        ? '<span class="badge-feat badge-feat--live">Построен</span>'
        : (p.featureTag ? '<span class="badge-feat">' + escHtml(p.featureTag) + '</span>' : '');
      d.innerHTML =
        '<div class="rail-card__media">'
        + '<img src="' + img + '" alt="" loading="lazy">'
        + '<span class="badge-area tnum">' + String(p.area).replace('.', ',') + ' м²</span>'
        + badgeRight
        + '</div>'
        + '<div class="rail-card__body">'
        + '<div class="rail-card__top"><div class="rail-card__title">' + escHtml(p.name) + '</div><span class="rail-card__code">' + escHtml(p.code) + '</span></div>'
        + '<div class="rail-card__meta">' + bedLabel(p.bedrooms) + ' · гостиная ' + escHtml(p.kitchenArea) + '</div>'
        + '<div class="rail-card__foot">'
        + '<div><div class="rail-card__price tnum">' + (p.price && !(p.packages && p.packages.length) ? '' : 'от ') + money(baseP) + '</div>'
        + '<div class="rail-card__note">' + escHtml(projPriceKind(p)) + ' · ≈ ' + perM + ' тыс./м²</div></div>'
        + '<span class="rail-card__arr" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span>'
        + '</div></div>';
      d.addEventListener('click', () => openProject(p));
      return d;
    }

    const homeProjs = document.getElementById('home-projects');
    DATA.projects.forEach((p) => homeProjs.appendChild(renderRailProject(p)));

    const homeCases = document.getElementById('home-cases');
    DATA.cases.slice(0, 7).forEach((c) => {
      const d = document.createElement('article');
      d.className = 'rail-card';
      const zonesSummary = c.groups.length > 1
        ? c.groups.slice(0, 3).map((g) => g.title).join(' · ')
        : (c.term ? 'Срок сборки ' + c.term : 'Фото со сдачи');
      d.innerHTML =
        '<div class="rail-card__media">'
        + '<img src="' + c.cover + '" alt="" loading="lazy">'
        + (c.area ? '<span class="badge-area tnum">' + c.area + ' м²</span>' : '')
        + '<span class="badge-photos tnum"><svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' + c.photos.length + '</span>'
        + '</div>'
        + '<div class="rail-card__body">'
        + '<div class="rail-card__top"><div class="rail-card__title">' + escHtml(c.title) + '</div>' + (c.objNum ? '<span class="rail-card__code tnum">' + escHtml(c.objNum) + '</span>' : '') + '</div>'
        + '<div class="rail-card__meta" style="margin-bottom:8px;">' + escHtml(c.place) + '</div>'
        + '<div class="rail-card__foot">'
        + '<div class="rail-card__note" style="color:var(--ink-2);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escHtml(zonesSummary) + '</div>'
        + '<span class="rail-card__arr" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span>'
        + '</div></div>';
      d.addEventListener('click', () => openCase(c));
      homeCases.appendChild(d);
    });

    /* ---------- Калькулятор с липкой плашкой ---------- */
    const tierNotes = {
      standart: 'Каркас, утепление, фасад, кровля, окна',
      komfort: 'Плюс сети и черновая отделка',
      pod_kluch: 'С сетями и чистовым ремонтом',
    };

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
      const priceTxt = ex.fixed ? ('+' + Math.round(ex.fixed / 1000) + ' тыс. ₽') : ('+' + fmtNum(ex.perM2) + ' ₽/м²');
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
      const clampedSlider = Math.min(220, Math.max(50, calcState.area));
      areaSlider.value = clampedSlider;
      const pct = ((clampedSlider - 50) / (220 - 50)) * 100;
      areaSlider.style.setProperty('--pct', pct + '%');
      document.getElementById('c-area-val').textContent = String(calcState.area).replace('.', ',') + ' м²';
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
      document.getElementById('c-meta').textContent = String(calcState.area).replace('.', ',') + ' м² · ' + r.tierObj.short + ' · этапы ▾';

      const st = buildStagesHtml(r.sum, calcState.tier);
      document.getElementById('c-stages-sub').textContent = st.count + ' этапов · ' + r.term + ' · 1-й этап ≈ ' + shortMln(st.firstSum);
      const barEl = document.getElementById('c-stages-bar');
      const stEl = document.getElementById('c-stages');
      barEl.style.display = 'none';
      stEl.innerHTML = st.html;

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

    function loadIntoCalc({ area, floors, tier, terrace, bath2 }) {
      calcState.area = Math.min(220, Math.max(50, Math.round(Number(area) || 100)));
      calcState.floor = floors === 1.5 ? '1.5' : floors === 2 ? '2' : '1';
      calcState.tier = tier || 'komfort';
      calcState.extras = new Set();
      if (terrace) calcState.extras.add('terrace');
      if (bath2) calcState.extras.add('bath2');
      calcState.interacted = true;
      closeDetail();
      goTab('calc');
      updateCalc(true);
    }

    document.getElementById('c-send').addEventListener('click', () => {
      const r = calcNumbers();
      const summary = String(calcState.area).replace('.', ',') + ' м² · ' + r.fl.name + ' · ' + r.tierObj.name + ' · ' + r.fnd.name.toLowerCase()
        + (r.extraNames.length ? ' · ' + r.extraNames.join(', ') : '')
        + ' · ' + calcState.region + ' · ≈ ' + money(r.sum);
      openLead('Калькулятор MAX · ' + calcState.area + ' м² (' + r.tierObj.name + ')', summary, 'calc');
    });

    /* ---------- Экран 3: Интерактивный каталог проектов ---------- */
    function attachCardCarousel(cardEl, slideLabels, hasPlanSlide, onOpen) {
      const slidesCount = slideLabels.length;
      const track = cardEl.querySelector('.pcard__track');
      const dots = cardEl.querySelectorAll('.pcard__dot');
      const hudLbl = cardEl.querySelector('.pcard__hud-lbl');
      const planBtn = cardEl.querySelector('.pcard__plan-btn');

      function syncCardTrack() {
        const w = track.clientWidth || 1;
        const idx = Math.min(slidesCount - 1, Math.max(0, Math.round(track.scrollLeft / w)));
        dots.forEach((d, i) => d.classList.toggle('is-on', i === idx));
        if (hudLbl) hudLbl.textContent = slideLabels[idx] || '';
        if (planBtn && hasPlanSlide) {
          const onPlan = idx === slidesCount - 1;
          planBtn.classList.toggle('is-on', onPlan);
          planBtn.querySelector('span').textContent = onPlan ? 'Фасад' : 'План';
        }
      }
      track.addEventListener('scroll', syncCardTrack, { passive: true });

      if (planBtn && hasPlanSlide) {
        planBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const w = track.clientWidth || 1;
          const idx = Math.round(track.scrollLeft / w);
          const targetIdx = idx === slidesCount - 1 ? 0 : slidesCount - 1;
          track.scrollLeft = targetIdx * w;
          syncCardTrack();
          haptic('light');
        });
      }

      cardEl.querySelectorAll('.pcard__slide').forEach((sl) => {
        sl.addEventListener('click', () => {
          const mode = sl.dataset.openMode || 'viz';
          onOpen(mode);
        });
      });
      cardEl.querySelector('.pcard__body').addEventListener('click', () => onOpen('viz'));
    }

    function renderProjects(filter = 'all') {
      const box = document.getElementById('projects-list');
      box.innerHTML = '';
      const list = DATA.projects.filter((p) => {
        if (filter === 's') return p.area < 100;
        if (filter === 'm') return p.area >= 100 && p.area <= 120;
        if (filter === 'l') return p.area > 120;
        if (filter === 'terrace') return p.terrace || p.packages.some((k) => /террас/i.test(k.name));
        if (filter === 'light') return p.chips.includes('Второй свет');
        return true;
      });
      document.getElementById('p-count').textContent = projWord(list.length);

      list.forEach((p) => {
        const baseP = projBasePrice(p);
        const perM = Math.round(baseP / p.area / 1000) * 1000;
        const tierKey = projStageTierKey(p, baseP, p.priceNote || projPriceKind(p));
        const stInfo = buildStagesHtml(baseP, tierKey);

        // Слайды карточки: до 3 фасадов + 1 слайд планировки прямо в ленте!
        const vizSlides = (p.viz || []).slice(0, 3);
        const hasPlan = Boolean(p.plan && p.plan.sm);
        const slideLabels = [];
        const slidesHtml = vizSlides.map((v, idx) => {
          slideLabels.push(idx > 0 ? ('Ракурс ' + (idx + 1)) : '');
          return '<div class="pcard__slide" data-open-mode="viz">'
            + '<img src="' + v.sm + '" alt="' + escHtml(p.name) + '" loading="lazy">'
            + '</div>';
        });
        if (hasPlan) {
          slideLabels.push('План · ' + p.rooms.length + ' зон');
          slidesHtml.push(
            '<div class="pcard__slide pcard__slide--plan" data-open-mode="plan">'
            + '<img src="' + p.plan.full + '" alt="Планировка ' + escHtml(p.name) + '" loading="lazy">'
            + '</div>'
          );
        }
        const totalSlides = slidesHtml.length;

        const rightBadge = p.builtCaseSlug
          ? '<span class="badge-feat badge-feat--live">Построен вживую</span>'
          : (p.featureTag ? '<span class="badge-feat">' + escHtml(p.featureTag) + '</span>' : '');

        const pkgMax = p.packages.length > 1 ? Math.max(...p.packages.map((k) => k.price)) : 0;
        const subPriceLine = p.packages.length > 1
          ? (p.packages.length + ' варианта до ' + shortMln(pkgMax) + ' · ≈ ' + fmtNum(perM) + ' ₽/м²')
          : ('≈ ' + fmtNum(perM) + ' ₽/м² · 1-й этап от ' + shortMln(stInfo.firstSum));

        const chipsHtml = p.chips.length
          ? '<div class="chip-row">'
            + (p.builtCaseSlug ? '<span class="chip chip--brand">Есть фото со стройки (' + p.builtCasePhotos + ')</span>' : '')
            + p.chips.map((ch) => '<span class="chip' + (ch === 'Второй свет' ? ' chip--accent' : '') + '">' + escHtml(ch) + '</span>').join('')
            + '</div>'
          : '';

        const el = document.createElement('article');
        el.className = 'pcard';
        el.innerHTML =
          '<div class="pcard__media">'
          + '<div class="pcard__track">' + slidesHtml.join('') + '</div>'
          + '<span class="badge-area tnum">' + String(p.area).replace('.', ',') + ' м² · ' + floorsTxt(p.floors) + '</span>'
          + rightBadge
          + (totalSlides > 1
              ? '<div class="pcard__hud-l"><div class="pcard__dots">' + Array.from({ length: totalSlides }, (_, i) => '<span class="pcard__dot' + (i === 0 ? ' is-on' : '') + '"></span>').join('') + '</div><span class="pcard__hud-lbl"></span></div>'
              : '')
          + (hasPlan ? '<button type="button" class="pcard__plan-btn"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/></svg><span>План</span></button>' : '')
          + '</div>'
          + '<div class="pcard__body">'
          + '<div class="pcard__head"><h3>' + escHtml(p.name) + '</h3><span class="pcard__meta-code tnum">' + escHtml(p.code) + ' · ' + escHtml(p.size) + ' м</span></div>'
          + '<div class="pcard__grid">'
          + '<div class="pcard__cell"><span class="pcard__clbl">Гостиная</span><span class="pcard__cval tnum">' + escHtml(p.kitchenArea) + '</span></div>'
          + '<div class="pcard__cell"><span class="pcard__clbl">Спальни</span><span class="pcard__cval tnum">' + p.bedrooms + ' · ' + p.bathsCount + ' с/у</span></div>'
          + '<div class="pcard__cell"><span class="pcard__clbl">' + escHtml(p.outdoorLbl) + '</span><span class="pcard__cval tnum">' + escHtml(p.outdoorVal) + '</span></div>'
          + '<div class="pcard__cell"><span class="pcard__clbl">Сборка</span><span class="pcard__cval">' + escHtml(projTerm(p)) + '</span></div>'
          + '</div>'
          + chipsHtml
          + '<div class="pcard__foot">'
          + '<div>'
          + '<div class="pcard__price-row"><span class="pcard__price tnum">' + (p.price && !p.packages.length ? '' : 'от ') + money(baseP) + '</span><span class="pcard__tier">' + escHtml(projPriceKind(p)) + '</span></div>'
          + '<div class="pcard__subprice tnum">' + escHtml(subPriceLine) + '</div>'
          + '</div>'
          + '<span class="pcard__cta-pill"><span>Досье</span><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span>'
          + '</div>'
          + '</div>';

        attachCardCarousel(el, slideLabels, hasPlan, (startMode) => openProject(p, startMode));
        box.appendChild(el);
      });
    }
    renderProjects('all');
    document.querySelectorAll('#p-filter .pill').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#p-filter .pill').forEach((x) => x.classList.toggle('is-on', x === b));
      haptic('light');
      renderProjects(b.dataset.pf);
    }));

    /* ---------- Экран 4: Интерактивный каталог построенных домов ---------- */
    function renderCases(filter = 'all') {
      const box = document.getElementById('cases-list');
      box.innerHTML = '';
      const list = DATA.cases.filter((c) => {
        if (filter === 'interior') return c.hasInterior && c.photoStage !== 'construction';
        if (filter === 'terrace') return c.hasTerrace;
        if (filter === 'construction') return c.photoStage === 'construction';
        return true;
      });
      document.getElementById('cases-count').textContent = objWord(list.length);

      list.forEach((c) => {
        const slides = c.previewSlides || [];
        const slideLabels = slides.map((sl) => sl.label);
        const slidesHtml = slides.map((sl) =>
          '<div class="pcard__slide" data-jump="' + sl.jump + '">'
          + '<img src="' + sl.src + '" alt="' + escHtml(c.title) + '" loading="lazy">'
          + '</div>'
        );

        const linkedProj = c.project ? DATA.projects.find((p) => p.slug === c.project) : null;
        const topRightBadge = c.photoStage === 'construction'
          ? '<span class="badge-feat" style="background:var(--accent-soft);color:var(--accent);">Этап стройки</span>'
          : (c.tier ? '<span class="badge-feat">' + escHtml(c.tier) + '</span>'
            : (c.hasInterior ? '<span class="badge-feat">Фасад + интерьер</span>' : ''));

        const zoneChipsHtml = c.groups.length > 1
          ? '<div class="chip-row" style="margin-top:11px;">'
            + c.groups.map((g) =>
              '<button type="button" class="zone-chip-btn" data-zstart="' + g.start + '">'
              + '<span>' + escHtml(g.title) + '</span><b class="tnum">' + g.count + '</b>'
              + '</button>'
            ).join('')
            + '</div>'
          : '';

        const el = document.createElement('article');
        el.className = 'pcard';
        el.innerHTML =
          '<div class="pcard__media">'
          + '<div class="pcard__track">' + slidesHtml.join('') + '</div>'
          + (c.area ? '<span class="badge-area tnum">' + c.area + ' м²' + (c.term ? ' · ' + escHtml(c.term) : '') + '</span>' : '')
          + topRightBadge
          + '<div class="pcard__hud-l">'
          + (slides.length > 1 ? '<div class="pcard__dots">' + slides.map((_, i) => '<span class="pcard__dot' + (i === 0 ? ' is-on' : '') + '"></span>').join('') + '</div>' : '')
          + '<span class="pcard__hud-lbl">' + escHtml(slideLabels[0] || '') + '</span>'
          + '</div>'
          + '<span class="badge-photos tnum"><svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' + c.photos.length + ' фото</span>'
          + '</div>'
          + '<div class="pcard__body">'
          + '<div class="pcard__head"><h3>' + escHtml(c.title) + '</h3>' + (c.objNum ? '<span class="pcard__meta-code tnum">' + escHtml(c.objNum) + '</span>' : '') + '</div>'
          + '<div class="muted" style="margin-top:3px;">' + escHtml(c.place) + '</div>'
          + (c.lead ? '<p class="case-lead">' + escHtml(c.lead) + '</p>' : '')
          + zoneChipsHtml
          + '<div class="pcard__foot">'
          + '<div class="pcard__subprice" style="margin-top:0;color:var(--ink-2);font-weight:600;">'
          + (linkedProj ? 'По проекту «' + escHtml(linkedProj.name) + '» · ' + money(projBasePrice(linkedProj)) : (c.seen.length ? c.seen.length + ' деталей в разборе объекта' : 'Фото со сдачи объекта'))
          + '</div>'
          + '<span class="pcard__cta-pill"><span>Смотреть</span><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span>'
          + '</div>'
          + '</div>';

        const track = el.querySelector('.pcard__track');
        const dots = el.querySelectorAll('.pcard__dot');
        const hudLbl = el.querySelector('.pcard__hud-lbl');
        track.addEventListener('scroll', () => {
          const w = track.clientWidth || 1;
          const idx = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / w)));
          dots.forEach((d, i) => d.classList.toggle('is-on', i === idx));
          if (hudLbl) hudLbl.textContent = slideLabels[idx] || '';
        }, { passive: true });

        el.querySelectorAll('.pcard__slide').forEach((sl) => {
          sl.addEventListener('click', () => openCase(c, Number(sl.dataset.jump) || c.coverIndex));
        });
        el.querySelectorAll('.zone-chip-btn').forEach((zb) => {
          zb.addEventListener('click', (e) => {
            e.stopPropagation();
            openCase(c, Number(zb.dataset.zstart) || 0);
          });
        });
        el.querySelector('.pcard__body').addEventListener('click', () => openCase(c, c.coverIndex));
        box.appendChild(el);
      });
    }
    renderCases('all');
    document.querySelectorAll('#cases-filter .pill').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#cases-filter .pill').forEach((x) => x.classList.toggle('is-on', x === b));
      haptic('light');
      renderCases(b.dataset.cf);
    }));

    /* ---------- Мультирежимная галерея и полноэкранный зум ---------- */
    let activeDetailPayload = { project: '', summary: '', kind: 'project' };
    const galTrack = document.getElementById('d-gallery');
    const galCounter = document.getElementById('d-gal-counter');
    const galCaption = document.getElementById('d-gal-caption');
    const galModes = document.getElementById('d-gal-modes');

    let galItems = [];   // [{ sm, full, title, isSheet, modeKey }]
    let galModeDefs = []; // [{ key, label, count, start, end }]
    let galCurrentIdx = 0;

    function syncGalUI() {
      const w = galTrack.clientWidth || 1;
      const idx = Math.min(Math.max(0, Math.round(galTrack.scrollLeft / w)), Math.max(0, galItems.length - 1));
      galCurrentIdx = idx;
      galCounter.textContent = (idx + 1) + ' / ' + Math.max(1, galItems.length);
      const item = galItems[idx];
      if (item && item.title) {
        galCaption.textContent = item.title;
        galCaption.style.display = 'block';
      } else {
        galCaption.style.display = 'none';
      }
      galModes.querySelectorAll('.gmode-btn').forEach((btn) => {
        const s = Number(btn.dataset.start);
        const e = Number(btn.dataset.end);
        btn.classList.toggle('is-on', idx >= s && idx <= e);
      });
    }
    galTrack.addEventListener('scroll', syncGalUI, { passive: true });

    function jumpGalleryTo(idx) {
      const safeIdx = Math.min(Math.max(0, idx), Math.max(0, galItems.length - 1));
      const w = galTrack.clientWidth || 1;
      galTrack.scrollLeft = safeIdx * w;
      syncGalUI();
    }

    function setupGallery(items, modes, startIndex = 0) {
      galItems = items.length ? items : [{ sm: '', full: '', title: '', isSheet: false }];
      galModeDefs = modes || [];
      galTrack.innerHTML = galItems.map((it, i) =>
        '<div class="gal-slide' + (it.isSheet ? ' gal-slide--sheet' : '') + '" data-gi="' + i + '">'
        + '<img src="' + (it.isSheet ? it.full : it.sm) + '" alt="' + escHtml(it.title || '') + '"' + (i > 1 ? ' loading="lazy"' : '') + '>'
        + '</div>'
      ).join('');

      if (galModeDefs.length > 1) {
        galModes.style.display = 'flex';
        galModes.innerHTML = galModeDefs.map((m) =>
          '<button type="button" class="gmode-btn" data-key="' + escHtml(m.key) + '" data-start="' + m.start + '" data-end="' + m.end + '">'
          + '<span>' + escHtml(m.label) + '</span>'
          + (m.count > 1 ? '<small class="tnum">' + m.count + '</small>' : '')
          + '</button>'
        ).join('');
        galModes.querySelectorAll('.gmode-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            haptic('light');
            jumpGalleryTo(Number(btn.dataset.start) || 0);
          });
        });
      } else {
        galModes.style.display = 'none';
        galModes.innerHTML = '';
      }

      galTrack.querySelectorAll('.gal-slide').forEach((sl) => {
        sl.addEventListener('click', () => openZoom(Number(sl.dataset.gi) || 0));
      });

      requestAnimationFrame(() => jumpGalleryTo(startIndex));
    }

    /* Полноэкранный лайтбокс */
    let zoomIdx = 0;
    function syncZoomSlide() {
      const it = galItems[zoomIdx] || galItems[0];
      if (!it) return;
      document.getElementById('z-img').src = it.full || it.sm;
      document.getElementById('z-title').textContent = it.title || document.getElementById('d-title').textContent;
      document.getElementById('z-count').textContent = (zoomIdx + 1) + ' / ' + galItems.length;
      document.getElementById('z-prev').disabled = zoomIdx <= 0;
      document.getElementById('z-next').disabled = zoomIdx >= galItems.length - 1;
    }
    function openZoom(idx) {
      if (!galItems.length) return;
      haptic('light');
      zoomIdx = Math.min(Math.max(0, idx), galItems.length - 1);
      syncZoomSlide();
      document.getElementById('zoom-bg').classList.add('is-open');
      syncChrome();
    }
    function closeZoom() {
      document.getElementById('zoom-bg').classList.remove('is-open');
      jumpGalleryTo(zoomIdx);
      syncChrome();
    }
    document.getElementById('d-zoom-btn').addEventListener('click', () => openZoom(galCurrentIdx));
    document.getElementById('z-close').addEventListener('click', closeZoom);
    document.getElementById('z-prev').addEventListener('click', () => { if (zoomIdx > 0) { zoomIdx--; haptic('light'); syncZoomSlide(); } });
    document.getElementById('z-next').addEventListener('click', () => { if (zoomIdx < galItems.length - 1) { zoomIdx++; haptic('light'); syncZoomSlide(); } });
    document.getElementById('z-stage').addEventListener('click', (e) => { if (e.target.id === 'z-stage') closeZoom(); });

    /* ---------- Шторка досье ПРОЕКТА ---------- */
    function openProject(p, startMode = 'viz') {
      haptic('light');
      reachGoal('maxapp_project_view', { project: p.slug });
      document.getElementById('d-title').textContent = p.name + ' · ' + p.code;
      document.getElementById('d-subtitle').textContent =
        String(p.area).replace('.', ',') + ' м² · ' + floorsTxt(p.floors) + ' · ' + bedLabel(p.bedrooms) + ' · сборка ' + projTerm(p);
      document.getElementById('d-scroll').scrollTop = 0;

      const priceBox = document.getElementById('d-price-box');
      const footActions = document.getElementById('d-foot-actions');
      const ctaBtn = document.getElementById('d-cta');
      priceBox.style.display = 'block';
      footActions.classList.remove('sheet__foot-actions--full');
      ctaBtn.classList.remove('sheet__cta--full');
      ctaBtn.textContent = isMaxEnv ? 'Смета в MAX' : 'Получить смету';

      // Формируем комплектации из реальных данных проекта
      let variants = [];
      if (p.packages && p.packages.length) {
        variants = p.packages.map((k) => {
          const isTurnkey = /ремонт|под ключ/i.test(k.note || '');
          const shortSub = k.note && !/спецификация/i.test(k.note)
            ? k.note.replace(/^Полная комплектация с ремонтом под ключ,\s*/i, '').slice(0, 48)
            : (isTurnkey ? 'С сетями и чистовым ремонтом' : 'Базовый комплект с сетями');
          return {
            name: k.name,
            size: k.size || p.size,
            price: k.price,
            prefix: '',
            lbl: isTurnkey ? 'С сетями и чистовым ремонтом' : 'Базовый комплект с сетями',
            cardSub: shortSub,
            tierKey: isTurnkey ? 'pod_kluch' : 'komfort',
            note: k.note || p.note,
            includes: k.includes && k.includes.length ? k.includes : p.points,
            viz: k.viz && k.viz.length ? k.viz : p.viz,
            plan: k.plan || p.plan,
            drawings: k.drawings && k.drawings.length ? k.drawings : p.drawings,
          };
        });
      } else if (!p.priceNote) {
        const hasWhiteBox = Math.round(p.area * DATA.pricing.ratePerM2.komfort) > projBasePrice(p) + 150000;
        variants.push({
          name: 'Тёплый контур',
          size: p.size,
          price: projBasePrice(p),
          prefix: 'от ',
          lbl: 'Каркас, утепление, кровля, окна, фасад',
          tierKey: 'standart',
          note: p.note,
          includes: DATA.pricing.compare.filter((r) => r.standart).map((r) => r.name),
          viz: p.viz,
          plan: p.plan,
          drawings: p.drawings,
        });
        if (hasWhiteBox) {
          variants.push({
            name: 'Вайт бокс с сетями',
            size: p.size,
            price: Math.round(p.area * DATA.pricing.ratePerM2.komfort),
            prefix: 'от ',
            lbl: 'Тёплый контур + инженерные сети и черновая',
            tierKey: 'komfort',
            note: p.note,
            includes: DATA.pricing.compare.filter((r) => r.komfort).map((r) => r.name),
            viz: p.viz,
            plan: p.plan,
            drawings: p.drawings,
          });
        }
        variants.push({
          name: 'Под ключ с отделкой',
          size: p.size,
          price: projTopPrice(p),
          prefix: 'от ',
          lbl: 'С сетями, сантехникой и чистовой отделкой',
          tierKey: 'pod_kluch',
          note: p.note,
          includes: DATA.pricing.compare.filter((r) => r.pod_kluch).map((r) => r.name),
          viz: p.viz,
          plan: p.plan,
          drawings: p.drawings,
        });
      } else {
        const tKey = projStageTierKey(p, projBasePrice(p), p.priceNote);
        variants = [{
          name: projPriceKind(p),
          size: p.size,
          price: projBasePrice(p),
          prefix: '',
          lbl: p.priceNote,
          tierKey: tKey,
          note: p.note,
          includes: p.points || [],
          viz: p.viz,
          plan: p.plan,
          drawings: p.drawings,
        }];
      }

      const body = document.getElementById('d-body');
      const builtCase = p.builtCaseSlug ? DATA.cases.find((c) => c.slug === p.builtCaseSlug) : null;

      function renderVariant(idx, desiredMode) {
        const v = variants[idx] || variants[0];
        const perM2 = Math.round(v.price / p.area / 1000) * 1000;

        // 1. Галерея: Виды -> Планировка -> Чертежи и разрез
        const items = [];
        const modes = [];
        if (v.viz && v.viz.length) {
          const s = items.length;
          v.viz.forEach((img, i) => items.push({
            sm: img.sm, full: img.full,
            title: p.name + ' · ракурс ' + (i + 1),
            isSheet: false, modeKey: 'viz',
          }));
          modes.push({ key: 'viz', label: 'Виды', count: v.viz.length, start: s, end: items.length - 1 });
        }
        let planStartIdx = 0;
        if (v.plan && v.plan.full) {
          planStartIdx = items.length;
          items.push({
            sm: v.plan.sm, full: v.plan.full,
            title: 'Планировка · ' + v.name + ' (' + v.size + ' м)',
            isSheet: true, modeKey: 'plan',
          });
          modes.push({ key: 'plan', label: 'Планировка', count: 1, start: planStartIdx, end: planStartIdx });
        }
        if (v.drawings && v.drawings.length) {
          const ds = items.length;
          v.drawings.forEach((dr) => items.push({
            sm: dr.sm, full: dr.full,
            title: dr.title,
            isSheet: true, modeKey: 'drawings',
          }));
          modes.push({ key: 'drawings', label: 'Чертежи и фасады', count: v.drawings.length, start: ds, end: items.length - 1 });
        }

        const initialSlide = desiredMode === 'plan' ? planStartIdx : 0;
        setupGallery(items, modes, initialSlide);

        // 2. Живая перекрёстная ссылка на построенный дом (если есть)
        const crossHtml = builtCase
          ? '<button type="button" class="cross-card" id="d-open-built">'
            + '<img src="' + builtCase.cover + '" alt="">'
            + '<span class="cross-card__txt">'
            + '<span class="cross-card__eyebrow">● Дом уже построен в Тверской области</span>'
            + '<span class="cross-card__title">' + escHtml(builtCase.title) + ' · ' + builtCase.photos.length + ' живых фото</span>'
            + '</span>'
            + '<svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>'
            + '</button>'
          : '';

        // 3. Выбор комплектации с ценами и ставкой за м²
        const variantsHtml = variants.length > 1
          ? '<div class="var-rail">'
            + variants.map((x, i) => {
              const rate = Math.round(x.price / p.area / 1000);
              return '<button type="button" class="var-card' + (i === idx ? ' is-on' : '') + '" data-vi="' + i + '">'
                + '<div style="min-width:0;"><div class="var-card__name">' + escHtml(x.name) + '</div><div class="var-card__sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escHtml(x.size + ' м · ' + (x.cardSub || x.lbl)) + '</div></div>'
                + '<div class="var-card__r"><div class="var-card__price tnum">' + x.prefix + money(x.price) + '</div><div class="var-card__rate tnum">≈ ' + rate + ' тыс. ₽/м²</div></div>'
                + '</button>';
            }).join('')
            + '</div>'
          : '';

        // 4. Паспорт ТЭП (из реального p.tep + габарит и цена за м²)
        const tepPairs = [
          ['Габарит в осях', v.size + ' м'],
          ['Расчётная ставка', '≈ ' + fmtNum(perM2) + ' ₽/м²'],
          ...(p.tep || []).slice(0, 4),
        ].slice(0, 4);

        const tepBoxHtml =
          '<div class="d-box">'
          + '<div class="d-box__hdr"><span class="d-box__title">Характеристики дома</span><span class="d-box__sub">Срок: ' + escHtml(projTerm(p)) + '</span></div>'
          + '<p style="font-size:13.5px;color:var(--ink-2);line-height:1.46;margin-bottom:12px;">' + escHtml(v.note || p.note) + '</p>'
          + '<div class="tep-grid">'
          + tepPairs.map(([k, val]) => '<div class="tep-cell"><span class="tep-cell__lbl">' + escHtml(k) + '</span><span class="tep-cell__val tnum">' + escHtml(val) + '</span></div>').join('')
          + '</div>'
          + (p.docs ? '<div class="docs-stamp"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg><span>' + escHtml(p.docs) + '</span></div>' : '')
          + '</div>';

        // 5. Визуальная экспликация помещений со шкалами площадей
        let roomsBoxHtml = '';
        if (p.rooms && p.rooms.length) {
          const maxRoom = Math.max(...p.rooms.map((r) => r.num || 1), 1);
          const visibleLimit = 6;
          const needMore = p.rooms.length > visibleLimit + 1;
          roomsBoxHtml =
            '<div class="d-box">'
            + '<div class="d-box__hdr"><span class="d-box__title">Экспликация помещений</span>'
            + '<span class="d-box__sub tnum">' + p.rooms.length + ' зон' + (p.roomsTotal ? ' · ' + escHtml(p.roomsTotal) + ' м²' : '') + '</span></div>'
            + '<div class="room-list" id="d-rooms-list">'
            + p.rooms.map((r, ri) => {
              const wPct = Math.max(8, Math.round((r.num / maxRoom) * 100));
              const barCls = r.kind === 'outdoor' ? ' room-bar__fill--outdoor' : (r.kind === 'aux' ? ' room-bar__fill--aux' : '');
              const hiddenCls = needMore && ri >= visibleLimit ? ' is-hidden' : '';
              return '<div class="room-row' + hiddenCls + '">'
                + '<div class="room-row__top"><span class="room-row__name">' + escHtml(r.name) + '</span><span class="room-row__area tnum">' + escHtml(r.area) + ' м²</span></div>'
                + '<div class="room-bar"><div class="room-bar__fill' + barCls + '" style="width:' + wPct + '%;"></div></div>'
                + '</div>';
            }).join('')
            + '</div>'
            + (needMore ? '<button type="button" class="more-btn" id="d-rooms-more">Показать все помещения (' + p.rooms.length + ')</button>' : '')
            + '</div>';
        }

        // 6. Конструктив, пирог стен/пола/кровли и состав комплектации
        const hasTechDetails = (p.structure && p.structure.length) || (p.layers && p.layers.length);
        const compareList = DATA.pricing.compare.map((row) => {
          const ok = Boolean(row[v.tierKey]);
          return '<li class="' + (ok ? '' : 'is-opt') + '">' + escHtml(row.name) + (ok ? '' : ' — по выбору') + '</li>';
        }).join('');

        const incPaneHtml =
          (v.includes && v.includes.length
            ? '<ul class="inc-list" style="margin-bottom:10px;">' + v.includes.map((s) => '<li>' + escHtml(s) + '</li>').join('') + '</ul>'
            : '')
          + (!hasTechDetails && !(p.packages && p.packages.length)
            ? ''
            : '');

        let techPaneHtml = '';
        if (hasTechDetails) {
          const structHtml = p.structure.length
            ? '<div class="struct-table">'
              + p.structure.map(([k, val]) => '<div class="struct-row"><span class="struct-row__k">' + escHtml(k) + '</span><span class="struct-row__v">' + escHtml(val) + '</span></div>').join('')
              + '</div>'
            : '';
          const layersHtml = p.layers.length
            ? '<div class="layer-pills" id="d-layer-pills">'
              + p.layers.map((l, li) => '<button type="button" class="layer-pill' + (li === 0 ? ' is-on' : '') + '" data-li="' + li + '">' + escHtml(l.name) + ' (' + l.items.length + ')</button>').join('')
              + '</div>'
              + '<div id="d-layer-body"></div>'
            : '';
          techPaneHtml = structHtml + layersHtml;
        } else {
          techPaneHtml = '<ul class="inc-list">' + compareList + '</ul>';
        }

        const specsBoxHtml =
          '<div class="d-box">'
          + '<div class="spec-tabs">'
          + '<button type="button" class="spec-tab is-on" data-sp="inc">Особенности и состав</button>'
          + '<button type="button" class="spec-tab" data-sp="tech">' + (hasTechDetails ? 'Конструктив и пирог' : 'Матрица комплектации') + '</button>'
          + '</div>'
          + '<div class="spec-pane is-on" data-sp-pane="inc">'
          + (incPaneHtml || '<ul class="inc-list">' + (p.points || []).map((s) => '<li>' + escHtml(s) + '</li>').join('') + '</ul>')
          + '</div>'
          + '<div class="spec-pane" data-sp-pane="tech">' + techPaneHtml + '</div>'
          + '</div>';

        // 7. Разбивка оплаты по этапам в рублях для этого проекта
        const stagesData = buildStagesHtml(v.price, v.tierKey);
        const stagesBoxHtml =
          '<div class="d-box">'
          + '<div class="d-box__hdr"><span class="d-box__title">Поэтапная оплата</span><span class="d-box__sub tnum">' + stagesData.count + ' траншей по договору</span></div>'
          + stagesData.html
          + '<p class="stages-hint">Без предоплаты за весь дом: каждый следующий этап оплачивается по графику строительных работ.</p>'
          + '</div>';

        // 8. Кнопка переноса проекта в калькулятор
        const calcBtnHtml =
          '<button type="button" class="btn btn--outline" id="d-to-calc" style="margin-bottom:4px;">'
          + '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/></svg>'
          + '<span>Настроить под себя в калькуляторе</span>'
          + '</button>';

        body.innerHTML = crossHtml + variantsHtml + tepBoxHtml + roomsBoxHtml + specsBoxHtml + stagesBoxHtml + calcBtnHtml;

        // Обработчики внутри досье
        if (builtCase) {
          const builtBtn = document.getElementById('d-open-built');
          if (builtBtn) builtBtn.addEventListener('click', () => openCase(builtCase, builtCase.coverIndex));
        }

        body.querySelectorAll('.var-card').forEach((btn) => btn.addEventListener('click', () => {
          haptic('light');
          renderVariant(Number(btn.dataset.vi), 'viz');
        }));

        const moreBtn = document.getElementById('d-rooms-more');
        if (moreBtn) {
          moreBtn.addEventListener('click', () => {
            haptic('light');
            body.querySelectorAll('#d-rooms-list .room-row.is-hidden').forEach((r) => r.classList.remove('is-hidden'));
            moreBtn.remove();
          });
        }

        body.querySelectorAll('.spec-tab').forEach((tb) => tb.addEventListener('click', () => {
          haptic('light');
          const target = tb.dataset.sp;
          body.querySelectorAll('.spec-tab').forEach((x) => x.classList.toggle('is-on', x === tb));
          body.querySelectorAll('.spec-pane').forEach((pn) => pn.classList.toggle('is-on', pn.dataset.spPane === target));
        }));

        if (p.layers && p.layers.length) {
          const layerBody = document.getElementById('d-layer-body');
          function showLayer(li) {
            const l = p.layers[li] || p.layers[0];
            layerBody.innerHTML = '<div class="layer-stack">'
              + l.items.map((it, k) => '<div class="layer-step"><span class="layer-step__n tnum">' + (k + 1) + '</span><span>' + escHtml(it) + '</span></div>').join('')
              + '</div>';
          }
          showLayer(0);
          body.querySelectorAll('.layer-pill').forEach((lp) => lp.addEventListener('click', () => {
            haptic('light');
            body.querySelectorAll('.layer-pill').forEach((x) => x.classList.toggle('is-on', x === lp));
            showLayer(Number(lp.dataset.li) || 0);
          }));
        }

        document.getElementById('d-to-calc').addEventListener('click', () => {
          loadIntoCalc({
            area: p.area,
            floors: p.floors,
            tier: v.tierKey,
            terrace: p.terrace || /террас/i.test(v.name),
            bath2: p.bathsCount >= 2,
          });
        });

        document.getElementById('d-foot-price').textContent = v.prefix + money(v.price);
        document.getElementById('d-foot-lbl').textContent = v.lbl + ' · ≈ ' + Math.round(perM2 / 1000) + ' тыс./м²';
        activeDetailPayload = {
          project: 'Проект «' + p.name + '» (' + p.code + ', ' + v.name + ')',
          summary: 'Проект «' + p.name + '» (' + p.code + ') · ' + String(p.area).replace('.', ',') + ' м² · ' + v.name + ' · ' + v.prefix + money(v.price),
          kind: 'project',
        };
      }

      renderVariant(0, startMode);
      document.getElementById('detail-bg').classList.add('is-open');
      syncChrome();
    }

    /* ---------- Шторка фотоотчёта ПОСТРОЕННОГО ОБЪЕКТА ---------- */
    function openCase(c, startPhotoIdx = 0) {
      haptic('light');
      reachGoal('maxapp_project_view', { object: c.slug });
      document.getElementById('d-title').textContent = c.title;
      document.getElementById('d-subtitle').textContent =
        (c.objNum ? c.objNum + ' · ' : '') + c.place + (c.term ? ' · сборка ' + c.term : '') + ' · ' + c.photos.length + ' фото';
      document.getElementById('d-scroll').scrollTop = 0;

      // Размечаем каждый кадр названием его зоны из c.groups
      const items = c.photos.map((ph, idx) => {
        const grp = c.groups.find((g) => idx >= g.start && idx <= g.end) || c.groups[0];
        const localNum = grp ? (idx - grp.start + 1) : (idx + 1);
        const cap = grp
          ? (grp.title + (grp.count > 1 ? ' · кадр ' + localNum + ' из ' + grp.count : ''))
          : ('Фото ' + (idx + 1));
        return { sm: ph.sm, full: ph.full, title: cap, isSheet: false, modeKey: grp ? grp.title : 'all' };
      });
      const modes = c.groups.map((g, gi) => ({
        key: 'z' + gi,
        label: g.title,
        count: g.count,
        start: g.start,
        end: g.end,
      }));
      setupGallery(items, modes, startPhotoIdx);

      const linkedProj = c.project ? DATA.projects.find((p) => p.slug === c.project) : null;
      const crossProjHtml = linkedProj
        ? '<button type="button" class="cross-card" id="d-open-proj">'
          + '<img src="' + ((linkedProj.viz[0] && linkedProj.viz[0].sm) || '') + '" alt="">'
          + '<span class="cross-card__txt">'
          + '<span class="cross-card__eyebrow">Типовой проект этого дома</span>'
          + '<span class="cross-card__title">«' + escHtml(linkedProj.name) + '» · ' + escHtml(linkedProj.code) + ' · ' + money(projBasePrice(linkedProj)) + '</span>'
          + '</span>'
          + '<svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>'
          + '</button>'
        : '';

      const specCells = [];
      if (c.area) specCells.push(['Площадь дома', c.area + ' м²']);
      if (c.term) specCells.push(['Срок сборки', c.term]);
      if (c.tier) specCells.push(['Этап сдачи', c.tier]);
      else if (c.photoStage === 'construction') specCells.push(['Стадия фото', 'Каркас и сети']);
      else if (c.hasInterior) specCells.push(['Съёмка внутри', 'Отделка и сети']);
      specCells.push(['Локация', c.place.split(',')[0]]);
      specCells.push(['Фотоотчёт', c.photos.length + ' кадров · ' + c.groups.length + ' зон']);
      if (specCells.length < 4) specCells.push(['Уличная зона', c.hasTerrace ? 'Крытая терраса' : 'Крыльцо']);
      const shownCells = specCells.slice(0, 4);

      const seenHtml = c.seen && c.seen.length
        ? '<div class="d-box">'
          + '<div class="d-box__hdr"><span class="d-box__title">Что реализовано на объекте</span><span class="d-box__sub">' + c.seen.length + ' деталей</span></div>'
          + '<ul class="inc-list">' + c.seen.map((s) => '<li>' + escHtml(s) + '</li>').join('') + '</ul>'
          + '</div>'
        : '';

      const actionsHtml =
        '<div style="display:grid;gap:8px;">'
        + '<button type="button" class="btn btn--outline" id="d-case-calc">'
        + '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/></svg>'
        + '<span>Открыть в калькуляторе' + (c.area ? ' (' + c.area + ' м²)' : '') + '</span>'
        + '</button>'
        + '<button type="button" class="btn btn--soft" id="d-case-visit">Записаться на просмотр живой стройки</button>'
        + '</div>';

      document.getElementById('d-body').innerHTML =
        crossProjHtml
        + '<div class="d-box">'
        + '<div class="d-box__hdr"><span class="d-box__title">Паспорт объекта</span><span class="d-box__sub">' + (c.photoStage === 'construction' ? 'Съёмка стройки' : 'Сданный объект') + '</span></div>'
        + (c.lead ? '<p style="font-size:13.5px;color:var(--ink-2);line-height:1.46;margin-bottom:12px;">' + escHtml(c.lead) + '</p>' : '')
        + '<div class="tep-grid">'
        + shownCells.map(([k, val]) => '<div class="tep-cell"><span class="tep-cell__lbl">' + escHtml(k) + '</span><span class="tep-cell__val">' + escHtml(val) + '</span></div>').join('')
        + '</div>'
        + '</div>'
        + seenHtml
        + actionsHtml;

      if (linkedProj) {
        document.getElementById('d-open-proj').addEventListener('click', () => openProject(linkedProj, 'plan'));
      }
      document.getElementById('d-case-calc').addEventListener('click', () => {
        loadIntoCalc({
          area: c.area || 100,
          floors: 1,
          tier: c.hasInterior && c.photoStage !== 'construction' ? 'pod_kluch' : 'standart',
          terrace: c.hasTerrace,
          bath2: false,
        });
      });
      document.getElementById('d-case-visit').addEventListener('click', () => {
        closeDetail();
        openLead(
          'Запись на просмотр стройки (после просмотра «' + c.title + '»)',
          'Хочу посмотреть живой строящийся дом в Тверской области (ориентир: ' + c.title + ')',
          'visit'
        );
      });

      const priceBox = document.getElementById('d-price-box');
      const footActions = document.getElementById('d-foot-actions');
      const ctaBtn = document.getElementById('d-cta');
      if (c.area) {
        const estKontur = Math.round(c.area * DATA.pricing.ratePerM2.standart);
        priceBox.style.display = 'block';
        footActions.classList.remove('sheet__foot-actions--full');
        ctaBtn.classList.remove('sheet__cta--full');
        document.getElementById('d-foot-price').textContent = 'от ' + money(estKontur);
        document.getElementById('d-foot-lbl').textContent = 'Ориентир контура ' + c.area + ' м²';
        ctaBtn.textContent = 'Смета дома';
      } else {
        priceBox.style.display = 'none';
        footActions.classList.add('sheet__foot-actions--full');
        ctaBtn.classList.add('sheet__cta--full');
        ctaBtn.textContent = 'Посчитать такой же дом';
      }

      activeDetailPayload = {
        project: 'Построенный дом: ' + c.title,
        summary: 'Расчёт аналогичного дома: ' + c.title + ' (' + c.place + (c.area ? ', ' + c.area + ' м²' : '') + ')',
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

    /* ---------- Шторка заявки (152-ФЗ + автоподстановка телефона из MAX) ---------- */
    const phoneInput = document.getElementById('l-phone');
    const phoneMaxBtn = document.getElementById('l-phone-max');
    const canAskMaxContact = Boolean(isMaxEnv && WA && typeof WA.requestContact === 'function');
    let contactAutoAsked = false;
    let contactRequestInFlight = false;

    function formatRuPhone(raw) {
      let d = String(raw || '').replace(/\\D+/g, '');
      if (!d) return '';
      if (d.length === 10 && d[0] === '9') d = '7' + d;
      if (d[0] === '8') d = '7' + d.slice(1);
      if (d[0] !== '7') d = '7' + d;
      d = d.slice(0, 11);
      let out = '+7';
      if (d.length > 1) out += ' (' + d.slice(1, 4);
      if (d.length >= 4) out += ') ' + d.slice(4, 7);
      if (d.length >= 7) out += '-' + d.slice(7, 9);
      if (d.length >= 9) out += '-' + d.slice(9, 11);
      return out;
    }

    function extractPhoneFromPayload(res) {
      if (!res) return '';
      if (typeof res === 'string') {
        const tel = res.match(/TEL[^:]*:([+\\d\\s()-]{10,20})/i);
        return tel ? tel[1] : res;
      }
      if (typeof res === 'object') {
        const direct = res.phone || res.phoneNumber || res.phone_number
          || (res.contact && (res.contact.phone || res.contact.phone_number))
          || (res.data && (res.data.phone || res.data.phone_number))
          || (res.result && (res.result.phone || res.result.phone_number));
        if (direct) return String(direct);
        const vcf = res.vcfInfo || res.vcf_info || res.vcard
          || (res.contact && (res.contact.vcfInfo || res.contact.vcf_info));
        if (vcf) return extractPhoneFromPayload(String(vcf));
      }
      return '';
    }

    function saveRememberedPhone(formatted) {
      if (!formatted || formatted.replace(/\\D+/g, '').length < 11) return;
      try { localStorage.setItem('kk_max_phone', formatted); } catch (_) {}
      try {
        if (isMaxEnv && WA && WA.DeviceStorage && typeof WA.DeviceStorage.saveKey === 'function') {
          safePromise(WA.DeviceStorage.saveKey({ key: 'kk_max_phone', value: formatted }));
        }
      } catch (_) {}
    }

    function syncPhoneMaxBtn() {
      const hasFullPhone = phoneInput.value.replace(/\\D+/g, '').length >= 11;
      phoneMaxBtn.classList.toggle('is-visible', canAskMaxContact && !hasFullPhone);
    }

    // Восстанавливаем ранее подтверждённый телефон из localStorage / MAX DeviceStorage
    try {
      const savedPhone = localStorage.getItem('kk_max_phone');
      if (savedPhone) phoneInput.value = formatRuPhone(savedPhone);
      const savedName = localStorage.getItem('kk_max_name');
      if (savedName && !document.getElementById('l-name').value) {
        document.getElementById('l-name').value = savedName;
      }
    } catch (_) {}
    try {
      if (isMaxEnv && WA && WA.DeviceStorage && typeof WA.DeviceStorage.getKey === 'function' && !phoneInput.value) {
        Promise.resolve(WA.DeviceStorage.getKey({ key: 'kk_max_phone' }))
          .then((r) => {
            const val = (r && (r.value || (r.data && r.data.value))) || '';
            if (val && !phoneInput.value) {
              phoneInput.value = formatRuPhone(val);
              syncPhoneMaxBtn();
            }
          })
          .catch(() => {});
      }
    } catch (_) {}

    async function requestMaxPhone(isManual) {
      if (!canAskMaxContact || contactRequestInFlight) return;
      contactRequestInFlight = true;
      const lblEl = phoneMaxBtn.querySelector('span');
      if (isManual && lblEl) lblEl.textContent = 'Запрашиваем…';
      try {
        const res = await WA.requestContact();
        const raw = extractPhoneFromPayload(res);
        const formatted = formatRuPhone(raw);
        if (formatted && formatted.replace(/\\D+/g, '').length >= 10) {
          phoneInput.value = formatted;
          saveRememberedPhone(formatted);
          document.getElementById('l-err').style.display = 'none';
          reachGoal('maxapp_phone_shared', { manual: !!isManual });
          haptic('light');
        }
      } catch (_) {
        // Пользователь закрыл нативное окно подтверждения — оставляем ручной ввод и кнопку «Вставить из MAX»
      } finally {
        contactRequestInFlight = false;
        if (lblEl) lblEl.textContent = 'Вставить из MAX';
        syncPhoneMaxBtn();
      }
    }
    phoneMaxBtn.addEventListener('click', () => requestMaxPhone(true));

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
      syncPhoneMaxBtn();
      document.getElementById('lead-bg').classList.add('is-open');
      syncChrome();

      // Если телефон ещё пустой и мы внутри MAX — сразу вызываем нативное подтверждение номера MAX в 1 клик
      if (canAskMaxContact && !contactAutoAsked && phoneInput.value.replace(/\\D+/g, '').length < 11) {
        contactAutoAsked = true;
        setTimeout(() => requestMaxPhone(false), 180);
      }
    }
    function closeLead() { document.getElementById('lead-bg').classList.remove('is-open'); syncChrome(); }
    document.getElementById('l-close').addEventListener('click', closeLead);
    document.getElementById('l-done').addEventListener('click', () => { closeLead(); goTab('projects'); });
    document.getElementById('lead-bg').addEventListener('click', (e) => { if (e.target.id === 'lead-bg') closeLead(); });

    // Мягкая маска телефона без поломки вставки
    phoneInput.addEventListener('input', () => {
      phoneInput.value = formatRuPhone(phoneInput.value);
      syncPhoneMaxBtn();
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
      saveRememberedPhone(phone);
      try { localStorage.setItem('kk_max_name', name); } catch (_) {}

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

    /* ---------- Экран 5: ИИ-консультант (/api/max-ai.php + локальный резерв) ---------- */
    const aiLogEl = document.getElementById('ai-log');
    const aiInputEl = document.getElementById('ai-input');
    const aiSendBtn = document.getElementById('ai-send');
    let aiHistory = [];
    let aiBusy = false;

    const aiWelcomeMsg = {
      role: 'assistant',
      content: 'Здравствуйте! Я ИИ-инженер «Каркас Комфорт». Помогу рассчитать бюджет под вашу площадь, подобрать проект из 8 готовых планировок, объяснить пирог стен/пола или условия эскроу ДОМ.РФ.\\n\\nВыберите быстрый вопрос выше или напишите свой — отвечу с реальными цифрами.',
      projects: [],
      actions: [],
    };

    try {
      const savedAi = JSON.parse(sessionStorage.getItem('kk_ai_hist') || '[]');
      if (Array.isArray(savedAi) && savedAi.length) aiHistory = savedAi.slice(-14);
    } catch (_) {}

    function saveAiHistory() {
      try { sessionStorage.setItem('kk_ai_hist', JSON.stringify(aiHistory.slice(-14))); } catch (_) {}
    }

    function localAiFallback(q) {
      const low = q.toLowerCase().replace(/ё/g, 'е');
      const m = low.match(/\\b(5\\d|6\\d|7\\d|8\\d|9\\d|1\\d\\d|2\\d\\d)\\s*(м2|м²|кв|квадрат)/);
      if (m) {
        const area = Number(m[1]);
        const r = DATA.pricing.ratePerM2;
        const near = DATA.projects.slice().sort((a, b) => Math.abs(a.area - area) - Math.abs(b.area - area)).slice(0, 2);
        return {
          reply: 'Ориентир по стоимости дома ' + area + ' м²:\\n'
            + '• Тёплый контур: от ' + money(area * r.standart) + '\\n'
            + '• Вайт бокс (с сетями): от ' + money(area * r.komfort) + '\\n'
            + '• Под ключ с отделкой: от ' + money(area * r.pod_kluch) + '\\n\\n'
            + 'Оплата поэтапная (5–6 траншей), гарантия 5 лет. Подобрал ближайшие проекты ниже.',
          projects: near.map((p) => ({ slug: p.slug, name: p.name, area: p.area, price: money(projBasePrice(p)) })),
          actions: [{ type: 'calc', label: 'Открыть ' + area + ' м² в калькуляторе', area }, { type: 'lead', label: 'Запросить точную смету' }],
        };
      }
      if (/пирог|утепл|стен|зим|стяжк|пол/.test(low)) {
        return {
          reply: 'Конструктив ПМЖ для Тверской области:\\n• Каркас: сухая доска 45×145 мм (стены) и 45×195 мм (перекрытия и стропила).\\n• Утепление: 145–150 мм стены, 195–200 мм пол и кровля.\\n• Пол: фанера 20 мм + ЭППС 30 мм + ЦП-стяжка 70 мм + сетка от грызунов 6×6.',
          projects: DATA.projects.filter((p) => p.slug === 'grishkino' || p.slug === 'olbovo').map((p) => ({ slug: p.slug, name: p.name, area: p.area, price: money(projBasePrice(p)) })),
          actions: [{ type: 'visit', label: 'Посмотреть узлы на стройке' }],
        };
      }
      if (/эскроу|этап|оплат|ипотек/.test(low)) {
        return {
          reply: 'Работаем по договору с ООО «Каркас Комфорт» без предоплаты за весь дом: оплата делится на 5–6 этапов (фундамент 10–16 %, каркас, кровля, контур, сети, отделка). Есть аккредитация строим.дом.рф (ID 4155, эскроу Банк ДОМ.РФ) и Домклик.',
          projects: [],
          actions: [{ type: 'calc', label: 'Посмотреть этапы в калькуляторе' }, { type: 'lead', label: 'Консультация по эскроу' }],
        };
      }
      const picked = DATA.projects.filter((p) => p.bedrooms >= 3).slice(0, 3);
      return {
        reply: 'Подобрал популярные проекты с 3 спальнями (полные планировки, комнаты и разбивка этапов внутри):\\n'
          + picked.map((p) => '• «' + p.name + '» (' + p.area + ' м²) — ' + money(projBasePrice(p))).join('\\n'),
        projects: picked.map((p) => ({ slug: p.slug, name: p.name, area: p.area, price: money(projBasePrice(p)) })),
        actions: [{ type: 'calc', label: 'Открыть калькулятор' }, { type: 'lead', label: 'Получить смету' }],
      };
    }

    function renderAiLog() {
      const list = [aiWelcomeMsg, ...aiHistory];
      aiLogEl.innerHTML = '';
      list.forEach((m) => {
        const wrap = document.createElement('div');
        wrap.className = 'ai-msg ' + (m.role === 'user' ? 'ai-msg--user' : 'ai-msg--bot');
        const bub = document.createElement('div');
        bub.className = 'ai-bubble';
        bub.textContent = m.content;
        wrap.appendChild(bub);

        if (m.role === 'assistant' && ((m.projects && m.projects.length) || (m.actions && m.actions.length))) {
          const att = document.createElement('div');
          att.className = 'ai-attach';
          (m.projects || []).forEach((pr) => {
            const fullP = DATA.projects.find((x) => x.slug === pr.slug);
            if (!fullP) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'ai-proj-pill';
            b.textContent = '🏡 ' + fullP.name + ' · ' + String(fullP.area).replace('.', ',') + ' м² →';
            b.addEventListener('click', () => openProject(fullP, 'viz'));
            att.appendChild(b);
          });
          (m.actions || []).forEach((act) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'ai-act-pill';
            b.textContent = act.label || 'Открыть';
            b.addEventListener('click', () => {
              if (act.type === 'calc') {
                loadIntoCalc({ area: act.area || calcState.area, floors: 1, tier: 'komfort', terrace: true, bath2: false });
              } else if (act.type === 'visit') {
                openLead('Запись на просмотр стройки (из ИИ-консультанта)', 'Запрос просмотра живой стройки в выходные после диалога с ИИ-консультантом', 'visit');
              } else if (act.type === 'dm') {
                const dmLink = document.querySelector('[data-max-dm]');
                if (dmLink) dmLink.click();
              } else {
                const lastQ = aiHistory.filter((x) => x.role === 'user').slice(-2).map((x) => x.content).join(' | ');
                openLead('Заявка из ИИ-консультанта MAX', 'Вопросы клиента в ИИ-чате: ' + (lastQ || 'подбор проекта и смета'), 'calc');
              }
            });
            att.appendChild(b);
          });
          wrap.appendChild(att);
        }
        aiLogEl.appendChild(wrap);
      });
    }
    renderAiLog();

    async function sendAiQuestion(rawText) {
      const q = String(rawText || '').trim();
      if (!q || aiBusy) return;
      aiBusy = true;
      aiSendBtn.disabled = true;
      aiInputEl.value = '';
      haptic('light');
      reachGoal('maxapp_ai_ask', { len: q.length });

      aiHistory.push({ role: 'user', content: q });
      aiHistory.push({ role: 'assistant', content: 'Секунду, сверяю проекты и сметы…', projects: [], actions: [] });
      renderAiLog();
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });

      const apiMsgs = aiHistory.slice(0, -1).slice(-10).map((m) => ({ role: m.role, content: m.content }));
      let answer = null;
      try {
        const res = await fetch('/api/max-ai.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: apiMsgs,
            user_name: (maxUser && maxUser.first_name) || '',
            max_init_data: (WA && WA.initData) || '',
          }),
        });
        const j = await res.json().catch(() => null);
        if (res.ok && j && j.ok && j.reply) answer = j;
      } catch (_) {}

      if (!answer) answer = localAiFallback(q);
      aiHistory[aiHistory.length - 1] = {
        role: 'assistant',
        content: answer.reply,
        projects: answer.projects || [],
        actions: answer.actions || [],
      };
      saveAiHistory();
      renderAiLog();
      aiBusy = false;
      aiSendBtn.disabled = false;
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }

    document.getElementById('ai-dock').addEventListener('submit', (e) => {
      e.preventDefault();
      sendAiQuestion(aiInputEl.value);
    });
    document.querySelectorAll('#ai-prompts .ai-chip').forEach((btn) => {
      btn.addEventListener('click', () => sendAiQuestion(btn.dataset.q || btn.textContent));
    });
    document.getElementById('ai-clear').addEventListener('click', () => {
      haptic('light');
      aiHistory = [];
      saveAiHistory();
      renderAiLog();
    });

    /* ---------- Диплинк-роутинг для платного трафика Яндекс Директа ---------- */
    (function applyEntryDeepLink() {
      const validTabs = ['home', 'calc', 'ai', 'projects', 'cases'];
      if (entryDeepLink.offer === 'escrow') {
        const sub = document.querySelector('.hero__sub');
        if (sub) sub.textContent = 'Строим по эскроу Банк ДОМ.РФ (строим.дом.рф ID 4155) и Домклик. От 57 000 ₽/м², гарантия 5 лет.';
      } else if (entryDeepLink.offer === 'visit') {
        const sub = document.querySelector('.hero__sub');
        if (sub) sub.textContent = 'Приглашаем на живую стройку в выходные в Тверской области — покажем каркас, утепление и смету.';
      }
      if (entryDeepLink.project) {
        const p = DATA.projects.find((x) => x.slug === entryDeepLink.project);
        if (p) {
          goTab('projects');
          setTimeout(() => openProject(p, 'viz'), 80);
          return;
        }
      }
      if (entryDeepLink.area >= 50 && entryDeepLink.area <= 260) {
        const tierMap = { standart: 'standart', kontur: 'standart', komfort: 'komfort', pod_kluch: 'pod_kluch', podkluch: 'pod_kluch' };
        const chosenTier = tierMap[entryDeepLink.tier] || 'komfort';
        loadIntoCalc({ area: entryDeepLink.area, floors: 1, tier: chosenTier, terrace: true, bath2: false });
        return;
      }
      if (entryDeepLink.tab && validTabs.includes(entryDeepLink.tab) && entryDeepLink.tab !== 'home') {
        goTab(entryDeepLink.tab);
      }
    })();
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
    .facts span { display: block; font-size: 11px; color: #576058; margin-top: 2px; }
    .trust {
      display: flex; align-items: center; gap: 8px;
      padding: 9px 11px; border-radius: 11px; margin-bottom: 14px;
      background: rgba(25, 59, 41, 0.07); border: 1px solid rgba(25, 59, 41, 0.14);
      font-size: 12px; font-weight: 600; color: #193B29; line-height: 1.3;
    }
    .trust i { width: 7px; height: 7px; border-radius: 50%; background: #193B29; flex-shrink: 0; }
    .q-lbl { font-size: 12px; font-weight: 700; color: #576058; margin: 0 0 7px; }
    .areas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin-bottom: 14px; }
    .area-btn {
      min-height: 44px; border-radius: 10px; border: 1px solid rgba(20,24,21,0.14);
      background: #FFFFFF; color: #141815; font: 700 13px/1 'Onest', sans-serif;
      cursor: pointer; transition: all 140ms ease;
    }
    .area-btn.is-on { background: #193B29; color: #FFFFFF; border-color: #193B29; }
    .btn {
      display: flex; align-items: center; justify-content: center; width: 100%;
      min-height: 50px; padding: 12px 16px; border-radius: 12px;
      font-size: 15px; font-weight: 700; text-decoration: none; margin-bottom: 10px;
      transition: transform 150ms cubic-bezier(0.22,1,0.36,1);
    }
    .btn:active { transform: scale(0.98); }
    .btn--main { background: #193B29; color: #FFFFFF; }
    .btn--alt { background: #ECEFE9; color: #141815; border: 1px solid rgba(20,24,21,0.12); font-weight: 600; margin-bottom: 6px; }
    .hint { font-size: 12px; color: #576058; text-align: center; margin: 0 0 14px; }
    .legal { font-size: 11.5px; color: #576058; text-align: center; line-height: 1.45; padding-top: 12px; border-top: 1px solid rgba(20,24,21,0.08); }
    .legal a { color: #3F4640; }
  </style>
</head>
<body>
  <main class="bridge">
    <div class="bridge__media">
      <img src="${heroClean}" alt="Каркасный дом Каркас Комфорт">
      <div class="bridge__brand">
        <img src="/assets/img/favicon.svg" alt="">
        <span>Каркас Комфорт · Тверь и МО</span>
      </div>
    </div>
    <div class="bridge__body">
      <h1 id="gm-h1">Смета каркасного дома за 1 минуту в MAX</h1>
      <p class="sub" id="gm-sub">Откройте мини-приложение: калькулятор в 3 комплектациях, 8 проектов с планировками, 11 построенных домов и ИИ-консультант.</p>
      <div class="facts">
        <div><b>От 57 тыс./м²</b><span>тёплый контур</span></div>
        <div><b>5–6 этапов</b><span>оплата по работам</span></div>
        <div><b>5 лет</b><span>гарантия</span></div>
      </div>
      <div class="trust"><i></i><span>Аккредитация строим.дом.рф (ID 4155) · Эскроу Банк ДОМ.РФ</span></div>
      <p class="q-lbl">Какая площадь дома интересует?</p>
      <div class="areas" id="gm-areas">
        <button type="button" class="area-btn" data-area="80">80 м²</button>
        <button type="button" class="area-btn is-on" data-area="100">100 м²</button>
        <button type="button" class="area-btn" data-area="120">120 м²</button>
        <button type="button" class="area-btn" data-area="140">140 м²</button>
      </div>
      <a class="btn btn--main" id="btn-max" href="/max-app/">Открыть расчёт 100 м² в MAX</a>
      <a class="btn btn--alt" id="btn-web" href="/max-app/">Посчитать здесь в браузере</a>
      <p class="hint">Смета придёт прямо в чат MAX · без навязчивых звонков</p>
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
      var chosenArea=Number(qs.get('area')||100)||100;
      var chosenTab=(qs.get('tab')||'calc').trim();
      var chosenOffer=(qs.get('offer')||'').trim().toLowerCase();
      var ymClientId=readCookie('_ym_uid')||'';

      var h1=document.getElementById('gm-h1');
      var sub=document.getElementById('gm-sub');
      var btnMax=document.getElementById('btn-max');
      if(chosenOffer==='escrow'){
        h1.textContent='Каркасный дом по эскроу ДОМ.РФ в MAX';
        sub.textContent='Аккредитация строим.дом.рф (ID 4155). Посчитайте поэтапную смету и посмотрите 11 построенных домов в Тверской области.';
      }else if(chosenOffer==='ai'){
        h1.textContent='ИИ-инженер по каркасным домам в MAX';
        sub.textContent='Спросите про цену под вашу площадь, пирог стен, фундамент или ипотеку — ответит за 5 секунд и подберёт проект.';
        if(!qs.get('tab')) chosenTab='ai';
      }else if(chosenOffer==='projects'){
        h1.textContent='8 готовых проектов с ценами и планировками';
        sub.textContent='Смотрите фасады, чертежи, комнаты и стоимость в 3 комплектациях прямо внутри MAX.';
        if(!qs.get('tab')) chosenTab='projects';
      }

      function syncAreaUi(){
        document.querySelectorAll('#gm-areas .area-btn').forEach(function(b){
          b.classList.toggle('is-on', Number(b.dataset.area)===chosenArea);
        });
        if(chosenTab==='ai'){
          btnMax.textContent='Открыть ИИ-консультанта в MAX';
        }else if(chosenTab==='projects'){
          btnMax.textContent='Смотреть проекты в MAX';
        }else{
          btnMax.textContent='Открыть расчёт '+chosenArea+' м² в MAX';
        }
      }

      function buildUrls(){
        var p=new URLSearchParams();
        if(qs.get('yclid')) p.set('y',qs.get('yclid'));
        var uid=ymClientId||readCookie('_ym_uid'); if(uid) p.set('m',uid);
        if(qs.get('utm_source')) p.set('s',qs.get('utm_source'));
        if(qs.get('utm_medium')) p.set('d',qs.get('utm_medium'));
        if(qs.get('utm_campaign')) p.set('c',qs.get('utm_campaign'));
        if(qs.get('utm_content')) p.set('n',qs.get('utm_content'));
        if(qs.get('utm_term')) p.set('k',qs.get('utm_term'));
        if(chosenTab) p.set('tb',chosenTab);
        if(chosenArea && chosenTab==='calc') p.set('a',String(chosenArea));
        if(qs.get('project')) p.set('pr',qs.get('project'));
        if(qs.get('tier')) p.set('tr',qs.get('tier'));
        if(chosenOffer) p.set('of',chosenOffer);
        var token=p.toString()?('t_'+b64url(p.toString())):'';
        var webQs=new URLSearchParams(location.search);
        if(chosenTab) webQs.set('tab',chosenTab);
        if(chosenArea && chosenTab==='calc') webQs.set('area',String(chosenArea));
        var webUrl='/max-app/'+(webQs.toString()?('?'+webQs.toString()):(token?'?startapp='+encodeURIComponent(token):''));
        var maxUrl=bot?('https://max.ru/'+encodeURIComponent(bot)+(token?'?startapp='+encodeURIComponent(token):'')):webUrl;
        btnMax.href=maxUrl;
        document.getElementById('btn-web').href=webUrl;
      }

      document.querySelectorAll('#gm-areas .area-btn').forEach(function(b){
        b.addEventListener('click',function(){
          chosenArea=Number(b.dataset.area)||100;
          chosenTab='calc';
          syncAreaUi();
          buildUrls();
        });
      });

      syncAreaUi();
      buildUrls();
      if(!bot){
        fetch('/api/max-public.php').then(function(r){return r.json();}).then(function(j){
          if(j&&j.ok&&j.bot){ bot=String(j.bot).replace(/^@/,'').trim(); buildUrls(); }
        }).catch(function(){});
      }
      try{
        if(typeof ym==='function'){
          ym(${Number(metrikaId)},'reachGoal','go_max_open',{offer:chosenOffer||'default',area:chosenArea});
          ym(${Number(metrikaId)},'getClientID',function(cid){ if(cid){ ymClientId=String(cid); buildUrls(); } });
        }
      }catch(_){}
      btnMax.addEventListener('click',function(){buildUrls();try{ym(${Number(metrikaId)},'reachGoal','go_max_click',{area:chosenArea,tab:chosenTab});}catch(_){}});
      document.getElementById('btn-web').addEventListener('click',function(){buildUrls();try{ym(${Number(metrikaId)},'reachGoal','go_web_calc_click',{area:chosenArea,tab:chosenTab});}catch(_){}});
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
