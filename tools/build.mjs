/* Сборка сайта: src/pages + src/partials -> dist/
   В dist/ лежит всё, что нужно залить на хостинг, и ничего лишнего.
   Отдельно генерируются статические страницы проектов /proekty/<slug>.html —
   раньше карточка рисовалась скриптом из ?id= и поисковик её не видел.
   Запуск: npm run build */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { watermark } from './watermark.mjs';
import { buildDirectFeeds } from './direct/gen-feed.mjs';
import { buildMaxApp } from './max-app/build-max-app.mjs';

/* Режим превью (GitHub Pages): PREVIEW=1 npm run build
   — сайт собирается в подпапку, закрывается от индексации,
     PHP-файлы не попадают в сборку (Pages их не исполняет). */
const PREVIEW = process.env.PREVIEW === '1';
const BASE = PREVIEW ? (process.env.BASE_PATH || '/karkas_comfort') : '';
/* Домен живёт в src/data/site.json: переезд на другой адрес — одна строка там.
   SITE_URL в окружении перебивает настройку (нужно демо-сборке). */
const site = JSON.parse(readFileSync('src/data/site.json', 'utf8'));
/* домен можно писать кириллицей: в адресах он должен быть punycode,
   иначе sitemap и canonical получаются невалидными — переводим сами */
const host = (site.domain || 'каркаскомфорт.рф').replace(/^https?:\/\//, '').replace(/\/$/, '');
const SITE = process.env.SITE_URL || (PREVIEW
  ? `https://dkaratsapov-web.github.io${BASE}`
  : new URL(`https://${host}`).origin);
const OUT = process.env.OUT_DIR || 'dist';
const LEAD_ENDPOINT = PREVIEW ? '' : '/api/lead.php';   // на Pages нет PHP — формы работают в демо-режиме

const read = (p) => readFileSync(p, 'utf8');
const partial = (name) => read(`src/partials/${name}.html`);
const hash = (p) => createHash('md5').update(readFileSync(p)).digest('hex').slice(0, 8);

const head = partial('head');
const header = partial('header');
const footer = partial('footer');
const cta = partial('cta');
const actionbar = partial('actionbar');
const modal = partial('modal');
const quiz = partial('quiz');

/* Фотография первого экрана: если файл положен в assets/img/photos/,
   берём его; пока файла нет — временная иллюстрация. */
const HERO_PHOTO = ['hero.jpg', 'hero.jpeg', 'hero.webp', 'hero.png']
  .map((f) => `assets/img/photos/${f}`).find((f) => existsSync(f));

const projects = JSON.parse(read('src/data/projects.json'));
const cases = JSON.parse(read('src/data/cases.json'));
const pricing = JSON.parse(read('src/data/pricing.json'));
const reviews = JSON.parse(read('src/data/reviews.json'));
const articles = JSON.parse(read('src/data/articles.json'));
const geo = JSON.parse(read('src/data/geo.json'));
const geoPages = existsSync('src/data/geo-pages.json') ? JSON.parse(read('src/data/geo-pages.json')) : [];
const videos = JSON.parse(read('src/data/videos.json'));
const flight = JSON.parse(read('src/data/flight.json'));

const img = (f) => `/assets/img/photos/${f}`;
/* Уменьшенный вариант кадра (…-800.jpg), если он подготовлен рядом с оригиналом.
   Полный файл остаётся для полноэкранного просмотра. */
const small = (f) => {
  const alt = f.replace(/\.(jpe?g|png|webp)$/i, '-800.$1');
  return existsSync(`assets/img/photos/${alt}`) ? alt : f;
};
const srcset = (f, sizes) => {
  const alt = small(f);
  return alt === f ? `src="${img(f)}"` : `src="${img(alt)}" srcset="${img(alt)} 800w, ${img(f)} 1700w" sizes="${sizes}"`;
};
/* Настоящие размеры кадра: нужны, чтобы в неровной сетке кадр занимал
   ровно свою высоту и страница не дёргалась при загрузке. Читаем заголовок
   JPEG — SOF-маркер несёт высоту и ширину. */
const sizeCache = new Map();
function imgSize(file) {
  if (sizeCache.has(file)) return sizeCache.get(file);
  let out = { w: 1200, h: 900 };
  try {
    const buf = readFileSync(`assets/img/photos/${file}`);
    for (let i = 2; i + 9 < buf.length;) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        out = { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
        break;
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  } catch { /* нет файла — останутся значения по умолчанию */ }
  sizeCache.set(file, out);
  return out;
}

/* Имя проекта задаёт заказчик в projects.json (поле name) — так подписаны
   папки с материалами. Если имени нет, подписываем по габаритам, как раньше.
   Код КД-NN остаётся внутренним: он идёт в sku и в заявку, но не в заголовки. */
const areaLabel = (p) => String(p.area).replace('.', ',');
const projectName = (p) => p.name || `Каркасный дом ${p.size}`;
const projectShort = (p) => p.name || `Дом ${p.size} (${p.code})`;

const photoAlt = (p, i) => `Каркасный дом ${p.code} ${p.size} м, ${p.photos && p.photos.length ? 'фото' : 'кадр'} ${i + 1}`;


/* Витрина на главной: построенный объект и проекты с альбомами.
   Тип подписан на каждой плитке, чтобы проект не выдавался за объект. */
const projectTile = (p) => `        <a class="tile" href="${projectUrl(p.slug)}">
          <div class="tile__media"><img ${srcset(shotsOf(p)[0] || '', '(min-width: 1100px) 33vw, 100vw')} alt="Каркасный дом ${p.code}, ${p.size} м" loading="lazy" width="900" height="600"></div>
          <div class="tile__body">
            <p class="tile__badge tile__badge--plan">Проект, альбом и смета</p>
            <h3>${esc(projectShort(p))}</h3>
            <p class="tile__meta"><span>${areaLabel(p)} м²</span><span>${floorsLabel(p.floors)}</span><span>${bedroomsWord(p.bedrooms)}</span></p>
            <p class="tile__price">${p.prices ? `${money(priceOf(p))} за тёплый контур` : `от ${money(priceOf(p))}`}</p>
          </div>
        </a>`;

/* ---------- схема географии работ ----------
   Контур области и точки городов считаются из координат в src/data/geo.json.
   Это силуэт, а не топографическая карта: нужен масштаб охвата, а не границы.
   Оживает при появлении в кадре: контур прочерчивается, лучи из Твери
   разбегаются к городам, точки проявляются по очереди. */
function geoMap() {
  const W = 620, H = 440, PAD = 40;
  const lons = geo.outline.map((c) => c[0]);
  const lats = geo.outline.map((c) => c[1]);
  const minLon = Math.min(...lons), maxLon = Math.max(...lons);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  /* по долготе сжимаем на косинус широты, иначе область растянется вширь */
  const k = Math.cos((minLat + maxLat) / 2 * Math.PI / 180);
  const spanX = (maxLon - minLon) * k, spanY = maxLat - minLat;
  const scale = Math.min((W - PAD * 2) / spanX, (H - PAD * 2) / spanY);
  const ox = (W - spanX * scale) / 2, oy = (H - spanY * scale) / 2;
  const X = (lon) => ox + (lon - minLon) * k * scale;
  const Y = (lat) => oy + (maxLat - lat) * scale;

  const path = geo.outline.map((c, i) => `${i ? 'L' : 'M'}${X(c[0]).toFixed(1)} ${Y(c[1]).toFixed(1)}`).join(' ') + ' Z';
  const hub = geo.cities.find((c) => c.hub) || geo.cities[0];
  const hx = X(hub.lon), hy = Y(hub.lat);

  const rays = geo.cities.filter((c) => !c.hub).map((c, i) =>
    `<path class="geo__ray" style="--i:${i}" d="M${hx.toFixed(1)} ${hy.toFixed(1)} L${X(c.lon).toFixed(1)} ${Y(c.lat).toFixed(1)}"/>`).join('\n      ');

  const dots = geo.cities.map((c, i) => {
    const x = X(c.lon), y = Y(c.lat);
    const anchor = c.anchor || 'start';
    const lx = x + (anchor === 'end' ? -12 : 12);
    return `<g class="geo__city${c.hub ? ' geo__city--hub' : ''}" style="--i:${i}">
        ${c.hub ? `<circle class="geo__pulse" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7"/>` : ''}
        <circle class="geo__dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${c.hub ? 6 : 4}"/>
        <text class="geo__label" x="${lx.toFixed(1)}" y="${(y + (c.dy || 4)).toFixed(1)}" text-anchor="${anchor}">${esc(c.name)}</text>
      </g>`;
  }).join('\n      ');

  /* Данные для острова: тот же контур и города, плюс построенные дома,
     у которых место совпадает с городом. Координат деревень у нас нет,
     поэтому дома в сёлах на карту не ставим — только в городах. */
  const data = {
    outline: geo.outline,
    moscow: (geo.moscow || []).map((c) => ({ name: c.name, lon: c.lon, lat: c.lat, anchor: c.anchor || 'start', dy: c.dy || 4 })),
    cities: geo.cities.map((c) => ({
      name: c.name, lon: c.lon, lat: c.lat, hub: Boolean(c.hub), anchor: c.anchor || 'start', dy: c.dy || 4, mobile: c.mobile || null,
      cases: cases.filter((k) => k.place && new RegExp(`(^|[^А-Яа-яЁё])${c.name}([^А-Яа-яЁё]|$)`).test(k.place)).map((k) => {
        const cover = caseCover(k);
        return { title: k.title, url: caseUrl(k), area: k.area || null, img: cover ? img(small(cover)) : '' };
      }),
    })),
  };

  return `<div class="gx-host" data-geo-host>
    <figure class="geo">
      <p class="geo__hint"><span></span>Наведите на точку — увидите город</p>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Схема Тверской области с городами, где мы строим: ${geo.cities.map((c) => c.name).join(', ')}">
        <path class="geo__region" d="${path}"/>
        <path class="geo__outline" d="${path}"/>
        ${rays}
        ${dots}
      </svg>
      <figcaption class="geo__caption">Схема охвата, а не топографическая карта: точки стоят по координатам городов. Дом 8,45×10,5 стоит в Гришкино, рядом с Тверью.</figcaption>
    </figure>
    </div>
    <script type="application/json" id="geo-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/* ---------- видео ----------
   Ролики берутся из src/data/videos.json. Пока список пуст, показываем
   честную заглушку вместо пустой сетки: выдумывать ролики нельзя.
   Формат записи: { "title", "note", "poster", "src" | "youtube" | "vk" }. */
function videosBlock() {
  if (!videos.length) {
    return `        <div class="empty">
          <p class="empty__title">Ролики скоро появятся</p>
          <p>Сейчас снимаем на объектах: сборка каркаса, кровельный пирог и обход готового дома. Пока стройку можно посмотреть на фотографиях в <a href="/obekty/">построенных объектах</a> и в карточках проектов.</p>
          <a class="btn btn--ghost btn--sm" href="/proekty/">Смотреть проекты<span class="btn__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6"/></svg></span></a>
        </div>`;
  }
  /* Съёмка с площадок вертикальная — кадр 9:16, поэтому и сетка другая. */
  const allPortrait = videos.every((v) => v.portrait);
  return `        <div class="videos${allPortrait ? ' videos--portrait' : ''}">
${videos.map((v) => {
    const frame = v.youtube
      ? `<iframe src="https://www.youtube.com/embed/${esc(v.youtube)}" title="${esc(v.title)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer"></iframe>`
      : v.vk
        ? `<iframe src="${esc(v.vk)}" title="${esc(v.title)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer"></iframe>`
        : `<video controls playsinline preload="none"${v.poster ? ` poster="/assets/img/photos/${esc(v.poster)}"` : ''}><source src="/assets/video/${esc(v.src)}" type="video/mp4">Ваш браузер не проигрывает это видео.</video>`;
    return `          <figure class="video${v.portrait ? ' video--portrait' : ''}">
            <div class="video__frame">${frame}${v.length ? `<span class="video__time">${esc(v.length)}</span>` : ''}</div>
            <figcaption>
              <h2>${esc(v.title)}</h2>
              ${v.note ? `<p>${esc(v.note)}</p>` : ''}
            </figcaption>
          </figure>`;
  }).join('\n')}
        </div>`;
}

/* Лента роликов на главной: постер с кнопкой, ролик подгружается
   только после клика. Сразу четыре встроенных плеера на первой
   странице — это лишние мегабайты у всех, кто до них не доскроллит. */
function videoReel(n) {
  const list = videos.slice(0, n).filter((v) => v.src);
  if (!list.length) return '';
  return `        <div class="reel swipe swipe--tall">
${list.map((v) => `          <article class="reel__card">
            <button class="reel__frame" type="button" data-video="/assets/video/${esc(v.src)}"${v.poster ? '' : ` aria-label="Смотреть: ${esc(v.title)}"`}>
              ${v.poster ? `<img src="/assets/img/photos/${esc(v.poster)}" alt="Смотреть видео: ${esc(v.title)}" loading="lazy" width="720" height="1280">` : ''}
              <span class="reel__play" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>
              </span>
              ${v.length ? `<span class="reel__time">${esc(v.length)}</span>` : ''}
            </button>
            <h3 class="reel__title">${esc(v.title)}</h3>
            ${v.note ? `<p class="reel__note">${esc(v.note)}</p>` : ''}
          </article>`).join('\n')}
        </div>`;
}

/* Один ролик врезкой: тот же кадр, что на странице «Видео», но
   с ссылкой на раздел. Номер в токене — порядковый в videos.json. */
function videoCard(n) {
  const v = videos[n - 1];
  if (!v) return '';
  const frame = v.youtube
    ? `<iframe src="https://www.youtube.com/embed/${esc(v.youtube)}" title="${esc(v.title)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer"></iframe>`
    : v.vk
      ? `<iframe src="${esc(v.vk)}" title="${esc(v.title)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer"></iframe>`
      : `<video controls playsinline preload="none"${v.poster ? ` poster="/assets/img/photos/${esc(v.poster)}"` : ''}><source src="/assets/video/${esc(v.src)}" type="video/mp4">Ваш браузер не проигрывает это видео.</video>`;
  /* Свой ролик с постером — постер с большой кнопкой, как в ленте на
     главной: у голого плеера кнопка мелкая, в углу, и её не видно.
     По нажатию кнопку заменяет плеер (assets/js/main.js). */
  const poster = !v.youtube && !v.vk && v.src && v.poster;
  const media = poster
    ? `<button class="reel__frame video__poster" type="button" data-video="/assets/video/${esc(v.src)}" aria-label="Смотреть: ${esc(v.title)}">
                <img src="/assets/img/photos/${esc(v.poster)}" alt="" loading="lazy" width="720" height="1280">
                <span class="reel__play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span>
                ${v.length ? `<span class="reel__time">${esc(v.length)}</span>` : ''}
              </button>`
    : `${frame}${v.length ? `<span class="video__time">${esc(v.length)}</span>` : ''}`;
  return `          <figure class="video${v.portrait ? ' video--portrait' : ''} video--inset">
            <div class="video__frame">${media}</div>
            <figcaption>
              <h3>${esc(v.title)}</h3>
              ${v.note ? `<p>${esc(v.note)}</p>` : ''}
              <a class="btn btn--ghost btn--sm video__more" href="/video/">Все видео<span class="hide-sm"> со строек</span><span class="btn__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6"/></svg></span></a>
            </figcaption>
          </figure>`;
}

const articleUrl = (slug) => `/stati/${slug}/`;
const ARTICLE_IMG = (a) => (a.cover ? `/assets/img/photos/${a.cover}` : '/assets/img/og.png');
/* Чертёж показывается целиком на светлой подложке, фотография — кадром
   под обрез. Раньше это решалось по словам в имени файла, и обложка
   stati-otdelka-fasada-… попадала в чертежи из-за «fasad». Сгенерированные
   обложки лежат с приставкой stati- и всегда идут как кадр. */
const isSheet = (cover) => !/^stati-/.test(cover || '') && /razrez|fasad|vid-|plan|3d/.test(cover || '');
const dateRu = (iso) => {
  const m = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const [y, mo, d] = iso.split('-');
  return `${Number(d)} ${m[Number(mo) - 1]} ${y}`;
};

/* Внутри абзацев разрешена одна разметка: [текст](/адрес/).
   Экранируем сначала, ссылки собираем после — HTML из данных не проходит. */
const inline = (text) => esc(text).replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g,
  (_, label, href) => `<a href="${href}">${label}</a>`);

function articleBody(blocks) {
  return blocks.map((b) => {
    if (b.h2) return `        <h2>${esc(b.h2)}</h2>`;
    if (b.h3) return `        <h3>${esc(b.h3)}</h3>`;
    if (b.p) return `        <p>${inline(b.p)}</p>`;
    if (b.ul) return `        <ul class="checks checks--tight">\n${b.ul.map((i) => `          <li>${inline(i)}</li>`).join('\n')}\n        </ul>`;
    if (b.table) return `        <div class="table-wrap"><table class="data-table">
          <thead><tr>${b.table[0].map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${b.table.slice(1).map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</tbody>
        </table></div>`;
    return '';
  }).join('\n');
}

/* Строка для поиска собирается при сборке: искать по готовому тексту
   быстрее и надёжнее, чем вытаскивать его из разметки на странице.
   «ё» сводим к «е» — иначе «утеплитель» не найдёт «ёмкость». */
const searchKey = (...parts) => esc(parts.join(' ').toLowerCase().replace(/ё/g, 'е'));

const articleCard = (a) => `        <article class="post" data-find="${searchKey(a.h1 || a.title, a.lead, a.tag)}">
          <div class="post__media${isSheet(a.cover) ? ' post__media--sheet' : ''}">
            <img ${srcset(a.cover, '(min-width: 900px) 33vw, 100vw')} alt="${esc(a.h1 || a.title)}" loading="lazy" width="900" height="600">
          </div>
          <div class="post__body">
            <p class="post__tag">${esc(a.tag)}</p>
            <h3 class="post__title"><a class="stretch" href="${articleUrl(a.slug)}">${esc(a.h1 || a.title)}</a></h3>
            <p class="post__lead">${esc(a.lead)}</p>
            <p class="post__meta"><time datetime="${a.updated || a.date}">${dateRu(a.updated || a.date)}</time><span>${a.read} мин чтения</span></p>
          </div>
        </article>`;

/* Подтверждение прав в Яндекс.Вебмастере и Google Search Console.
   Коды публичные: это мета-теги, которые сервисы просят поставить
   на главную. Лежат в src/data/site.json, пустая строка — тега нет.
   На демо-сборку не попадают: она закрыта от индексации. */
const verification = () => [
  site.yandexVerification ? `  <meta name="yandex-verification" content="${esc(site.yandexVerification)}">` : '',
  site.googleVerification ? `  <meta name="google-site-verification" content="${esc(site.googleVerification)}">` : ''
].filter(Boolean).join('\n');

/* ---------- пролёт по дому в первом экране ----------
   Обычный первый экран со слайдером: кадры объекта листаются стрелками,
   точками, клавишами и пальцем. Остановки берутся из src/data/flight.json.
   Первый кадр отдаётся обычной картинкой с высоким приоритетом — он же
   служит фоном, пока остальные не подгрузились, и он же остаётся один,
   если скрипт не запустился. Вся разметка слайдера лежит в странице:
   скрипт только переключает классы. */
function flightBlock() {
  const stops = flight.stops || [];
  /* слайдер выключен — на первом экране прежний кадр и ничего больше */
  if (!stops.length || flight.enabled === false) {
    return `      <picture class="hero__pic">
        <source media="(max-width: 899px)" srcset="/assets/img/photos/hero-mob.jpg">
        <img class="hero__bg" src="/assets/img/photos/hero.jpg" srcset="/assets/img/photos/hero-800.jpg 1100w, /assets/img/photos/hero.jpg 2200w" sizes="100vw" alt="Каркасный дом с панорамным остеклением и тёмным фасадом, построенный в Тверской области" width="2200" height="1100" fetchpriority="high">
      </picture>
      <div class="hero__scrim" aria-hidden="true"></div>`;
  }
  const clean = (f) => `/assets/img/clean/${f}`;
  const frames = stops.map((st, i) => {
    const sm = small(st.src);
    const attrs = i === 0
      ? (sm === st.src
        ? `src="${clean(st.src)}" fetchpriority="high"`
        : `src="${clean(sm)}" srcset="${clean(sm)} ${imgSize(sm).w}w, ${clean(st.src)} ${imgSize(st.src).w}w" sizes="(max-width: 699px) 135vw, 100vw" fetchpriority="high"`)
      : `src="${clean(sm)}" data-full="${clean(st.src)}" loading="lazy"`;
    /* подпись есть у каждого кадра: программам чтения они не видны
       (aria-hidden), а поисковику описывают, что на фотографии */
    return `          <img class="flight__frame${i === 0 ? ' is-on' : ''}" ${attrs} alt="${esc(st.alt)}" width="1700" height="1133"${i ? ' aria-hidden="true"' : ''}>`;
  }).join('\n');

  /* выноски к объектам в кадре: сторона выбирается по положению точки,
     чтобы подпись не уходила за край. На узком экране их прячет CSS. */
  const points = stops.flatMap((st, i) => {
    const list = st.points || (st.point ? [st.point] : []);
    return list.map((pt) => `          <span class="flight__point flight__point--${pt.x > 55 ? 'left' : 'right'}${i === 0 ? ' is-on' : ''}" data-stop="${i}" style="left:${pt.x}%;top:${pt.y}%">
            <span class="flight__ring"></span><span class="flight__leader"></span><span class="flight__label">${esc(pt.label)}</span>
          </span>`);
  }).join('\n');

  const steps = stops.map((st, i) => `            <li class="flight__step${i === 0 ? ' is-on' : ''}" data-step="${i}">
              <p class="flight__eyebrow">${esc(st.eyebrow)}</p>
              <p class="flight__title">${esc(st.title)}</p>
              <p class="flight__text">${esc(st.text)}</p>
            </li>`).join('\n');

  /* точки шкалы — кнопки: по ним переходят к нужному кадру.
     Подпись кнопки называет кадр, а не номер: так понятнее на слух. */
  const dots = stops.map((st, i) => `<button class="flight__dot${i === 0 ? ' is-on' : ''}" type="button" data-dot="${i}" aria-label="Кадр ${i + 1} из ${stops.length}: ${esc(st.title)}"><span aria-hidden="true"></span></button>`).join('');

  const arrow = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  return `      <div class="flight__host" data-slider-host>
        <div class="flight__media" aria-hidden="true">
${frames}
        </div>
        <div class="flight__scrim" aria-hidden="true"></div>
        <div class="flight__points" aria-hidden="true">
${points}
        </div>
        <p class="flight__source">${esc(flight.caption || '')}</p>
        <div class="flight__story">
          <ol class="flight__steps">
${steps}
          </ol>
          <div class="flight__rail">${dots}</div>
        </div>
        <button class="flight__nav flight__nav--prev" type="button" data-slide="-1" aria-label="Предыдущий кадр">${arrow('M15 6l-6 6 6 6')}</button>
        <button class="flight__nav flight__nav--next" type="button" data-slide="1" aria-label="Следующий кадр">${arrow('M9 6l6 6-6 6')}</button>
        </div>`;
}

/* Счётчики подключаются, только если в src/data/site.json указан номер.
   Цели на заявку, звонок и клик по мессенджеру шлёт assets/js/main.js. */
const analytics = [
  site.metrika ? `  <script>
    /* Яндекс.Метрика запускается сразу в <head> с первых секунд визита,
       чтобы не терять трафик и цели до взаимодействия с окном о cookie.
       Если посетитель явно выбрал «Отказаться» (kk-cookie-v2 = necessary),
       счётчик не стартует. Адрес загрузчика обязательно с ?id=<номер>. */
    window.kkMetrika = function () {
      if (window.kkMetrikaOn) return; window.kkMetrikaOn = true;
      (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
      m[i].l=1*new Date();
      for (var j=0;j<e.scripts.length;j++){if(e.scripts[j].src===r){return;}}
      k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
      (window,document,"script","https://mc.yandex.ru/metrika/tag.js?id=${Number(site.metrika)}","ym");
      ym(${Number(site.metrika)}, "init", { ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", accurateTrackBounce:true, trackLinks:true });
    };
    try { if (localStorage.getItem('kk-cookie-v2') !== 'necessary') window.kkMetrika(); } catch (e) { window.kkMetrika(); }
  </script>
  <noscript><div><img src="https://mc.yandex.ru/watch/${Number(site.metrika)}" width="1" height="1" style="position:absolute;left:-9999px" alt=""></div></noscript>` : '',
  site.avitoPixel ? `  <script>
    window.kkAvito = function () {
      if (document.getElementById('apxl-code')) return;
      const pixel = window._apxl || (window._apxl = []);
      pixel.push({ id: ${Number(site.avitoPixel)}, start: Date.now() });
      pixel.q = pixel.q || [];
      pixel.sendEvent = pixel.sendEvent || function (args) {
        pixel.q.push([args, location.href, Date.now()]);
      };
      const script = document.createElement('script');
      script.id = 'apxl-code';
      script.async = true;
      script.src = 'https://ac.avito.ru/tag.js';
      document.head.appendChild(script);
    };
    try { if (localStorage.getItem('kk-cookie-v2') !== 'necessary') window.kkAvito(); } catch (e) { window.kkAvito(); }
  </script>` : '',
  site.gtag ? `  <script async src="https://www.googletagmanager.com/gtag/js?id=${site.gtag}"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config",${JSON.stringify(site.gtag)});</script>` : ''
].filter(Boolean).join('\n');

/* ---------- цены ---------- */
function priceOf(p) { return p.prices?.kontur ?? p.price ?? p.priceFrom ?? Math.round(p.area * pricing.ratePerM2.standart); }
function priceTop(p) { return p.prices?.pod_kluch ?? Math.round(p.area * pricing.ratePerM2.pod_kluch); }
function projectUrl(slug) { return `/proekty/${slug}/`; }
const money = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n)) + ' ₽';
const priceNote = (p) => p.priceNote
  || (p.prices ? 'тёплый контур, по смете' : p.price ? 'тёплый контур, по договору' : p.priceFrom ? 'тёплый контур' : 'тёплый контур, ориентировочно');
/* Цена на странице проекта двумя ступенями: тёплый контур и под ключ.
   Раньше «под ключ» шло хвостом мелкой строки под крупной ценой контура
   и терялось. Теперь у каждой ступени своя строка, «под ключ» выделен. */
const tierNote = (id) => (pricing.tiers.find((t) => t.id === id) || {}).note || '';
const priceSteps = (p) => {
  const from = !(p.price || p.prices) || (p.packages && p.packages.length);
  const est = !(p.price || p.prices || p.priceFrom);
  return `<div class="p-prices">
                <div class="p-price">
                  <span class="p-price__name">Тёплый контур${est ? '<small>ориентировочно</small>' : p.prices ? '<small>по смете</small>' : ''}</span>
                  <b class="p-price__sum">${from ? '<i>от</i> ' : ''}${money(priceOf(p))}</b>
                  <span class="p-price__what">${esc(tierNote('standart'))}</span>
                </div>
                <div class="p-price p-price--top">
                  <span class="p-price__name">Под ключ с&nbsp;отделкой</span>
                  <b class="p-price__sum">${p.prices ? '' : '<i>от</i> '}${money(priceTop(p))}</b>
                  <span class="p-price__what">${esc(tierNote('pod_kluch'))}</span>
                </div>
                <p class="p-prices__term">Срок строительства: <b>${termOf(p)}</b></p>
              </div>`;
};
const termOf = (p) => p.term || (p.area <= 90 ? '1,5–2 месяца' : p.area <= 150 ? '2–3 месяца' : '3–4 месяца');
const floorsLabel = (f) => (f === 1 ? '1 этаж' : f === 1.5 ? '1,5 этажа' : '2 этажа');
const floorsWord = (f) => (f === 1 ? 'Одноэтажный' : f === 1.5 ? 'Полутораэтажный' : 'Двухэтажный');
const bedroomsWord = (n) => `${n} ${n === 1 ? 'спальня' : n < 5 ? 'спальни' : 'спален'}`;
/* Описание под выдачу: короче 140 знаков поисковик дополняет сам текстом
   со страницы, длиннее 160 — обрезает. Держим в этой вилке. */
const fitDesc = (text, tail = 'Фотографии со сдачи объекта, Тверь и область.') => {
  let one = String(text).replace(/\s+/g, ' ').trim();
  if (one.length < 150) one = `${one} ${tail}`.trim();
  return clip(one, 160);
};
/* Описание для выдачи: длиннее 165 знаков поисковик обрезает сам,
   и обрывает на середине слова — лучше обрежем аккуратно. */
const clip = (text, max) => {
  const one = String(text).replace(/\s+/g, ' ').trim();
  if (one.length <= max) return one;
  const cut = one.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:\s]+$/, '') + '…';
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* фотография объекта, если её передал заказчик, иначе временная иллюстрация */
/* Кадры для карточки и галереи: фотографии объекта, иначе визуализации,
   иначе объёмные виды из альбома, иначе временная развёртка фасада. */
const shotsOf = (p) => (p.photos && p.photos.length ? p.photos
  : p.viz && p.viz.length ? p.viz
  : (p.drawings || []).filter((d) => /vid-|3d/.test(d.file)).map((d) => d.file));
const shotsAnchor = (p) => (p.photos && p.photos.length ? '#foto' : p.viz && p.viz.length ? '#viz' : '#chertezhi');
const photoOf = (p) => {
  const list = shotsOf(p);
  return list.length ? `/assets/img/photos/${list[0]}` : `/assets/img/projects/${p.slug}.svg`;
};

/* ---------- чистая папка выгрузки ---------- */
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/proekty`, { recursive: true });
cpSync('assets', `${OUT}/assets`, { recursive: true });

/* Кадры первого экрана — без водяного знака: там уже стоит логотип
   в шапке, и знак в углу фона выглядел бы печатью поверх витрины.
   Для них чистая копия в assets/img/clean/, остальные фото и листы
   проектов получают знак (tools/watermark.mjs). */
mkdirSync(`${OUT}/assets/img/clean`, { recursive: true });
for (const st of flight.stops || []) {
  for (const f of [st.src, small(st.src)]) {
    if (existsSync(`assets/img/photos/${f}`)) cpSync(`assets/img/photos/${f}`, `${OUT}/assets/img/clean/${f}`);
  }
}
/* Чистые рендеры проектов без водяного знака — для товарного фида Яндекс Директа
   (модерация смарт-баннеров и товарных РК отклоняет картинки с водяными знаками). */
for (const p of projects) {
  for (const fn of (p.viz || []).slice(0, 4)) {
    if (existsSync(`assets/img/photos/${fn}`)) cpSync(`assets/img/photos/${fn}`, `${OUT}/assets/img/clean/${fn}`);
  }
}
await watermark(`${OUT}/assets/img/photos`);
if (PREVIEW) {
  writeFileSync(`${OUT}/robots.txt`, 'User-agent: *\nDisallow: /\n');   // превью не должно попасть в поиск
  writeFileSync(`${OUT}/.nojekyll`, '');                                 // Pages не должен обрабатывать сборку Jekyll
} else {
  if (existsSync('robots.txt')) writeFileSync(`${OUT}/robots.txt`, read('robots.txt').split('{{site}}').join(SITE));
  if (existsSync('server/.htaccess')) cpSync('server/.htaccess', `${OUT}/.htaccess`);
  if (existsSync('server/api')) cpSync('server/api', `${OUT}/api`, { recursive: true });
  /* админка: только в боевой сборке — на Pages нет PHP, да и незачем */
  if (existsSync('server/admin')) cpSync('server/admin', `${OUT}/admin`, { recursive: true });
}
if (existsSync('server/site.webmanifest')) cpSync('server/site.webmanifest', `${OUT}/site.webmanifest`);
for (const f of ['favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'])
  if (existsSync(`assets/img/${f}`)) cpSync(`assets/img/${f}`, `${OUT}/${f}`);

/* ---------- версии статики, чтобы браузер не показывал старый кеш ---------- */
const V = {
  css: hash('assets/css/style.css'),
  main: hash('assets/js/main.js'),
  geo: existsSync('assets/js/geo.js') ? hash('assets/js/geo.js') : '',
};
const previewBar = '';   // плашку демо-версии заказчик просил убрать

/* в превью сайт лежит в подпапке — правим корневые ссылки и закрываем от индексации.
   Пропустить здесь адрес — значит получить на демо 404 там, где на боевом
   домене всё цело: так однажды перестали открываться ролики (data-video)
   и кадры пролёта (они лежат не в атрибуте, а в JSON внутри страницы).
   Поэтому в конце стоит проверка: ни одного корневого /assets/ остаться
   не должно, иначе сборка падает. */
const rebase = (html) => {
  if (!BASE) return html;
  const out = html
    .replace(/(href|src|poster|data-zoom|data-full|data-video)="\/(?!\/)/g, `$1="${BASE}/`)
    /* srcset — это список «путь ширина, путь ширина», его тоже надо переписать */
    .replace(/srcset="([^"]+)"/g, (_, list) => `srcset="${list.replace(/(^|,\s*)\/(?!\/)/g, `$1${BASE}/`)}"`)
    /* данные пролёта: пути лежат строками в JSON, атрибутный проход их не видит */
    .replace(/(<script type="application\/json" id="flight-data">)([\s\S]*?)(<\/script>)/g,
      (_, open, body, close) => open + body.replace(/(^|["\s,(])\/(assets|api)\//g, `$1${BASE}/$2/`) + close);
  const left = out.match(/(?<![\w/])\/(assets|api)\/[^"'\s),]*/g);
  if (left) {
    throw new Error(`Демо-сборка: адреса остались от корня сайта, на github.io это 404:\n  ${[...new Set(left)].join('\n  ')}`);
  }
  return out;
};

/* Адреса без .html: страница живёт в своей папке (obekty/index.html),
   поэтому все внутренние ссылки делаем от корня и убираем расширение. */
const pageUrl = (file) => (file === 'index.html' ? '/' : file === '404.html' ? '/404.html'
  /* file приходит и как «uslugi.html», и как «obekty/obekt-2/» — лишние
     слеши схлопываем, иначе canonical вёл на /obekty/obekt-2// и страница
     двоилась в индексе */
  : `/${file.replace(/\.html$/, '')}/`.replace(/\/{2,}/g, '/'));
const outPath = (file) => (file === 'index.html' || file === '404.html' ? file : `${file.replace(/\.html$/, '')}/index.html`);

const linkify = (html) => html
  /* ссылки на страницы: proekty.html?size=s -> /proekty/?size=s */
  .replace(/href="(?!https?:|\/\/|#|tel:|mailto:|data:)([a-z0-9-]+)\.html(\?[^"]*)?(#[^"]*)?"/gi,
    (_, name, query = '', hash = '') => `href="${name === 'index' ? '/' : name === '404' ? '/404.html' : `/${name}/`}${query}${hash}"`)
  /* корневые ссылки, записанные вручную: /proekty.html -> /proekty/ */
  .replace(/href="\/([a-z0-9-]+)\.html(\?[^"]*)?(#[^"]*)?"/gi,
    (m, name, query = '', hash = '') => (name === '404' || name === 'index'
      ? `href="/${name === 'index' ? '' : '404.html'}${query}${hash}"`
      : `href="/${name}/${query}${hash}"`))
  /* остальные относительные пути (стили, шрифты, картинки) — от корня */
  .replace(/(href|src|poster)="(?!https?:|\/\/|\/|#|tel:|mailto:|data:)/g, '$1="/')
  /* srcset — список «путь ширина, путь ширина»: корневым делаем каждый путь,
     иначе на вложенной странице (/kontakty/) картинка ищется рядом с ней */
  .replace(/srcset="([^"]+)"/g, (_, list) => `srcset="${list.split(',').map((item) => item.trim().replace(/^(?!https?:|\/\/|\/|data:)/, '/')).join(', ')}"`);

const version = (html) => html
  .replace(/assets\/css\/style\.css(?!\?)/g, `assets/css/style.css?v=${V.css}`)
  .replace(/assets\/js\/main\.js(?!\?)/g, `assets/js/main.js?v=${V.main}`);

/* ---------- микроразметка ---------- */
const ld = (obj) => `  <script type="application/ld+json">${JSON.stringify(obj)}</script>`;
const breadcrumbLd = (items) => ld({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${SITE}${it.url}` }))
});
const productLd = (p) => ld({
  '@context': 'https://schema.org', '@type': 'Product',
  name: projectName(p),
  description: p.note,
  sku: p.code,
  image: `${SITE}${photoOf(p)}`,
  brand: { '@type': 'Brand', name: 'Каркас Комфорт' },
  offers: {
    '@type': 'Offer', priceCurrency: 'RUB', price: priceOf(p),
    availability: 'https://schema.org/InStock', url: `${SITE}${projectUrl(p.slug)}`,
    seller: { '@type': 'Organization', name: 'ООО «Каркас Комфорт»' }
  },
  additionalProperty: [
    { '@type': 'PropertyValue', name: 'Площадь', value: `${areaLabel(p)} м²` },
    { '@type': 'PropertyValue', name: 'Этажность', value: floorsLabel(p.floors) },
    { '@type': 'PropertyValue', name: 'Спальни', value: String(p.bedrooms) }
  ]
});

/* ---------- шаблоны блоков ---------- */
const projectCard = (p) => {
  const sum = priceOf(p);
  const perM2 = p.area ? Math.round(sum / p.area / 1000) * 1000 : 0;
  return `      <article class="project" data-floors="${p.floors}" data-area="${p.area}" data-beds="${p.bedrooms}" data-price="${sum}">
        <div class="project__media">
          <img src="${photoOf(p)}" alt="Каркасный дом ${p.code}, ${p.size} м, ${areaLabel(p)} м²" loading="lazy" width="900" height="600">
          <span class="project__code">${p.size} м</span>
        </div>
        <div class="project__body">
          <h3 class="project__title"><a href="${projectUrl(p.slug)}">${esc(projectName(p))}</a></h3>
          <ul class="specs"><li>${areaLabel(p)} м²</li><li>${floorsLabel(p.floors)}</li><li>${bedroomsWord(p.bedrooms)}</li>${p.terrace ? '<li>терраса</li>' : ''}</ul>
          <div class="project__foot">
            <span class="price">${(p.price || p.prices) && !(p.packages && p.packages.length) ? '' : 'от '}${money(sum)}<small>${perM2 ? `≈ ${money(perM2)}/м² · ` : ''}${priceNote(p)} · ${termOf(p)}</small></span>
            <span class="project__more">Подробнее →</span>
          </div>
        </div>
      </article>`;
};

/* Сравнение комплектаций: одна таблица вместо трёх списков —
   видно за пять секунд, что входит в каждую, а что нет. */
function compareTable() {
  const rows = pricing.compare || [];
  if (!rows.length) return '';
  const cell = (on) => (on
    ? '<td class="cmp__yes"><span class="sr-only">входит</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4 10-10"/></svg></td>'
    : '<td class="cmp__no"><span class="sr-only">не входит</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg></td>');
  /* На телефоне таблица на 12 строк повторяет карточки и занимает почти
     три экрана — там она свёрнута под кнопкой (main.js закрывает её на узком
     экране). На широком экране и без скрипта — раскрыта. */
  return `        <details class="cmp-more" open>
          <summary class="btn btn--ghost cmp-more__toggle">Сравнить, что входит в каждую комплектацию</summary>
        <div class="cmp-wrap" tabindex="0" role="region" aria-label="Сравнение комплектаций">
          <table class="cmp">
            <caption class="sr-only">Что входит в комплектации «Тёплый контур», «Вайт бокс» и «Под ключ»</caption>
            <thead>
              <tr>
                <th scope="col">Что входит<small class="cmp__unitnote">цена за м², ₽</small></th>
${pricing.tiers.map((t) => `                <th scope="col"><span class="cmp__long">${esc(t.name)}</span><span class="cmp__short" aria-hidden="true">${esc(t.short || t.name)}</span><small><span class="cmp__price">${money(pricing.ratePerM2[t.id]).replace(' ₽', '')}</span><span class="cmp__unit"> ₽/м²</span></small></th>`).join('\n')}
              </tr>
            </thead>
            <tbody>
${rows.map((r) => `              <tr><th scope="row">${esc(r.name)}</th>${pricing.tiers.map((t) => cell(r[t.id])).join('')}</tr>`).join('\n')}
            </tbody>
          </table>
        </div>
        </details>`;
}

/* Кейс ведёт на страницу проекта, если такая есть, иначе — на свою
   страницу объекта /obekty/<slug>/. Характеристики выводим только те,
   что известны: у свежего объекта их может не быть вовсе. */
const caseUrl = (c) => `/obekty/${c.slug}/`;
const caseMeta = (c) => {
  const list = [
    c.size && c.area ? `${c.size} м · ${c.area} м²` : c.area ? `${c.area} м²` : '',
    c.term || '',
    c.tier ? esc(c.tier) : '',
  ].filter(Boolean);
  /* характеристик ещё нет — показываем то, что точно есть: сколько
     кадров в галерее, иначе внизу карточки пустая полоса */
  const shots = (c.photos || []).length;
  if (!list.length && shots) list.push(`${shots} фото ${c.photoStage === 'construction' ? 'со стройки' : 'со сдачи'}`);
  return list;
};

/* Обложка объекта: один кадр, который идёт и в карточку списка,
   и в шапку страницы объекта. Пока в данных пусто — берём первый
   кадр съёмки, чтобы страница не пустовала. */
const caseCover = (c) => (c.cover || (c.photos && c.photos[0]) || '');
const caseNum = (c) => {
  const m = String(c.slug || '').match(/(\d+)$/);
  return m ? `Объект ${m[1]}` : '';
};

const caseTile = (c) => {
  const meta = caseMeta(c);
  const num = caseNum(c);
  return `        <a class="tile" href="${caseUrl(c)}">
          <div class="tile__media"><img src="${caseCover(c) ? `/assets/img/photos/${caseCover(c)}` : `/assets/img/projects/${c.slug}.svg`}" alt="${esc(c.title)}${c.area ? `, ${c.area} м²` : ''}" loading="lazy" width="900" height="600"></div>
          <div class="tile__body">
            <h3>${esc(c.title)}</h3>
            ${meta.length ? `<p class="tile__meta">${meta.map((x) => `<span>${x}</span>`).join('')}</p>` : ''}
            <div class="tile__foot">
              ${c.place ? `<p class="tile__place">${esc(c.place)}</p>` : ''}
              ${num ? `<span class="tile__num">${esc(num)}</span>` : ''}
            </div>
          </div>
        </a>`;
};

/* Отзывы: пока реальных нет, блок не выводится вовсе — выдуманные отзывы
   с сайта сняты, вёрстка ждёт настоящих (см. src/data/README.md). */
const reviewsBlock = () => (reviews.length ? `        <div class="reviews">
${reviews.map((r) => `          <article class="card review">
            <p class="review__stars" aria-label="Оценка 5 из 5">★★★★★</p>
            <q>${esc(r.text)}</q>
            <div class="review__author"><span class="review__avatar" aria-hidden="true">${esc(r.author.slice(0, 1))}</span><div><b>${esc(r.author)}</b><span>${esc(r.detail || '')}${r.source ? ` · ${r.url ? `<a href="${esc(r.url)}" rel="nofollow noopener">${esc(r.source)}</a>` : esc(r.source)}` : ''}</span></div></div>
          </article>`).join('\n')}
        </div>` : '');

/* ---------- сборка одной страницы ---------- */
/* Кнопки мессенджеров становятся ссылками, когда адрес указан
   в src/data/site.json. Без адреса остаётся кнопка: она открывает
   форму заявки, а не ведёт в пустоту. */
function messengerLinks(html) {
  return html.replace(/<button([^>]*?)data-im="(\w+)"([^>]*?)>([\s\S]*?)<\/button>/g, (m, pre, key, post, inner) => {
    const url = site[key];
    if (!url) return m;
    /* data-im остаётся на ссылке: по нему в Метрику уходит своя цель
       на каждый мессенджер. Без него все клики слились бы в один. */
    const attrs = `${(pre + post).replace(/\s*type="button"/, '').replace(/\s+/g, ' ').trim()} `;
    return `<a ${attrs}data-im="${key}" href="${url}" target="_blank" rel="noopener">${inner}</a>`;
  });
}

function page({ file, meta, content, extraLd = '', bodyClass = '' }) {
  /* на странице без блока заявки кнопка панели действий ведёт на расчёт с главной */
  const hasLeadForm = content.includes('id="zayavka"');
  const canonical = meta.canonical || `${SITE}${pageUrl(file)}`;
  const ogimage = meta.ogimage ? `${SITE}${meta.ogimage}` : `${SITE}/assets/img/og.png`;
  let html = `<!doctype html>
<html lang="ru">
${head
    .replace(/\{\{title\}\}/g, esc(meta.title))
    /* описание доводится до вилки 150-160 знаков: короче — поисковик
       дописывает своё, длиннее — обрезает на полуслове */
    .replace(/\{\{description\}\}/g, esc(fitDesc(meta.description, file.startsWith('stati/') ? 'Разбор от строителей из Твери.' : 'Каркас Комфорт: Тверь и область.')))
    .replace(/\{\{canonical\}\}/g, canonical)
    .replace(/\{\{ogimage\}\}/g, ogimage)
    .replace(/\{\{scripts\}\}/g, (meta.scripts || []).map((s) => `\n  <script src="${s}" defer></script>`).join(''))
    .replace('</head>', `${extraLd ? extraLd + '\n' : ''}${PREVIEW || meta.noindex === true ? '  <meta name="robots" content="noindex, nofollow">\n' : ''}${PREVIEW || !verification() ? '' : verification() + '\n'}${PREVIEW || !analytics ? '' : analytics + '\n'}</head>`)}
<body${bodyClass ? ` class="${bodyClass}"` : ''} data-rates="${esc(JSON.stringify(pricing.ratePerM2))}" data-pricing="${esc(JSON.stringify({ ratePerM2: pricing.ratePerM2, tiers: pricing.tiers, floors: pricing.floors, foundations: pricing.foundations, extras: pricing.extras, spread: pricing.spread, stages: pricing.stages, terms: pricing.terms, compare: pricing.compare }))}" data-lead-endpoint="${LEAD_ENDPOINT}"${content.includes('data-geo-host') && V.geo ? ` data-geo-src="/assets/js/geo.js?v=${V.geo}"` : ''}${site.metrika ? ` data-metrika="${site.metrika}"` : ''}${site.avitoPixel ? ` data-avito-pixel="${Number(site.avitoPixel)}"` : ''}>
${previewBar}${header}
  <main id="main">
${content.trimEnd()}
  </main>
${footer}
${hasLeadForm ? actionbar : actionbar.split('href="#zayavka"').join('href="/index.html#zayavka"')}
${modal}
${quiz}
  <script src="assets/js/main.js" defer></script>
</body>
</html>
`;
  return rebase(version(linkify(messengerLinks(html))));
}

/* ---------- обычные страницы ---------- */
const files = readdirSync('src/pages').filter((f) => f.endsWith('.html'));
const built = [];

for (const file of files) {
  const raw = read(`src/pages/${file}`);
  const m = raw.match(/^<!--meta\s+([\s\S]*?)-->\s*/);
  if (!m) throw new Error(`Нет блока <!--meta --> в ${file}`);
  const meta = JSON.parse(m[1].split('{{site}}').join(SITE));
  let content = raw.slice(m[0].length);
  content = content.replace(/\{\{articles:(\d+)\}\}/g, (_, n) => articles.slice(0, Number(n)).map(articleCard).join('\n'));
  content = content.replace(/\{\{projects:count\}\}/g, () => String(projects.length));
  content = content.replace(/\{\{videos\}\}/g, () => videosBlock());
  content = content.replace(/\{\{reel:(\d+)\}\}/g, (_, n) => videoReel(Number(n)));
  content = content.replace(/\{\{flight\}\}/g, () => flightBlock());
  content = content.replace(/\{\{video:(\d+)\}\}/g, (_, n) => videoCard(Number(n)));
  content = content.replace(/\{\{geo\}\}/g, () => geoMap());
  content = content.replace(/\{\{geo-links\}\}/g, () => geoLinksBlock());
  content = content.replace(/\{\{compare\}\}/g, () => compareTable());
  content = content.replace(/\{\{cta\}\}/g, () => cta);
  content = content.replace(/\{\{cases\}\}/g, () => cases.map(caseTile).join('\n'));
  /* В «Наших проектах» показываем только построенные объекты со съёмкой:
     проекты с альбомами и сметами живут в каталоге, здесь они путали.
     На главной 11 карточек, остальные — в разделе «Объекты». */
  content = content.replace(/\{\{showcase\}\}/g, () => cases.slice(0, 11).map(caseTile).join('\n'));
  content = content.replace(/\{\{projects:(\d+)\}\}/g, (_, n) => projects.slice(0, Number(n)).map(projectCard).join('\n'));
  content = content.replace(/\{\{projects:all\}\}/g, () => projects.map(projectCard).join('\n'));
  /* пока отзывов нет, секция с ними не выводится вовсе — не оставляем пустую рамку */
  content = reviews.length
    ? content.replace(/\{\{reviews\}\}/g, () => reviewsBlock())
    : content.replace(/[ \t]*<section[^>]*>(?:(?!<\/section>)[\s\S])*?\{\{reviews\}\}[\s\S]*?<\/section>\n/g, '')
             .replace(/\{\{reviews\}\}/g, '');

  const blocks = [];
  if (meta.breadcrumb) blocks.push(breadcrumbLd(meta.breadcrumb));
  if (meta.jsonld) blocks.push(ld(meta.jsonld));
  if (file === 'proekty.html') blocks.push(ld({
    '@context': 'https://schema.org', '@type': 'ItemList',
    itemListElement: projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${projectUrl(p.slug)}`, name: projectName(p) }))
  }));

  const out = outPath(file);
  mkdirSync(`${OUT}/${out.split('/').slice(0, -1).join('/')}` || OUT, { recursive: true });
  writeFileSync(`${OUT}/${out}`, page({ file, meta, content, extraLd: blocks.join('\n'), bodyClass: meta.bodyClass || '' }));
  if (meta.noindex !== true) built.push({ url: pageUrl(file), priority: meta.priority ?? 0.6 });
  /* на GitHub Pages нет переадресации с сервера — кладём файл-заглушку,
     чтобы старые ссылки вида /obekty.html не отдавали 404 */
  if (PREVIEW && file !== 'index.html' && file !== '404.html') {
    writeFileSync(`${OUT}/${file}`, rebase(`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="robots" content="noindex"><link rel="canonical" href="${SITE}${pageUrl(file)}">
<meta http-equiv="refresh" content="0; url=${pageUrl(file)}"></head>
<body><main><p>Страница переехала: <a href="${pageUrl(file)}">${pageUrl(file)}</a></p></main></body></html>\n`));
  }
}

/* ---------- страницы проектов ---------- */
const included = [
  ['Фундамент и каркас', 'Сваи с обвязкой, стойки 150×50 мм из доски камерной сушки, ветрозащита и перекрытия.'],
  ['Кровля и фасад', 'Металлочерепица с водостоком, вентилируемый фасад с покраской в два слоя.'],
  ['Коммуникации', 'Скрытая электрика с щитком, отопление, водоснабжение и канализация до точки подключения.'],
  ['Окна и двери', 'Двухкамерные стеклопакеты, входная утеплённая дверь, откосы и подоконники.']
];

/* Галерея: крупный кадр + лента миниатюр. Переключение — в main.js; без скрипта
   страница остаётся рабочей: виден первый кадр, миниатюры кликаются в лайтбокс. */
function galleryBlock(p) {
  const list = shotsOf(p);
  if (list.length < 2) {
    return `          <div class="gallery">
            <div class="gallery__main">
              <img src="${photoOf(p)}" alt="${photoAlt(p, 0)}" width="1200" height="800" fetchpriority="high">
            </div>
          </div>`;
  }
  const shown = list.slice(0, 5);
  const rest = list.length - shown.length;
  const thumbs = shown.map((f, i) => {
    const pic = `<img ${srcset(f, "(min-width: 1100px) 160px, 20vw")} alt="${photoAlt(p, i)}" loading="lazy" width="400" height="300">`;
    /* последняя миниатюра при большом наборе ведёт к полной галерее ниже */
    return i === shown.length - 1 && rest > 0
      ? `<a class="gallery__thumb gallery__thumb--more" href="${shotsAnchor(p)}" data-more="+${rest}" aria-label="Смотреть все ${list.length} кадров">${pic}</a>`
      : `<button class="gallery__thumb" type="button" aria-pressed="${i === 0}" data-full="${img(f)}">${pic}</button>`;
  }).join('\n              ');
  const sheets = !(p.photos && p.photos.length) && !(p.viz && p.viz.length);
  return `          <div class="gallery${sheets ? ' gallery--sheets' : ''}" data-gallery>
            <div class="gallery__main">
              <img src="${img(list[0])}" alt="${photoAlt(p, 0)}" width="1200" height="800" fetchpriority="high" data-zoom="${img(list[0])}" data-zoom-target="${p.slug}-${p.photos && p.photos.length ? 'all' : p.viz && p.viz.length ? 'viz' : 'sheets'}" data-zoom-index="0">
              <p class="gallery__count"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/></svg><span><span data-gallery-current>1</span> из ${list.length} — ${p.photos && p.photos.length ? 'фото объекта' : 'визуализация проекта'}</span></p>
            </div>
            <div class="gallery__thumbs">
              ${thumbs}
            </div>
          </div>`;
}

/* Планировка с экспликацией — только там, где есть данные обмеров из проекта. */
function planBlock(p) {
  if (!p.plan || !(p.rooms || []).length) return '';
  const rows = p.rooms.map((r, i) => `                  <tr><td>${i + 1}. ${esc(r.name)}</td><td>${r.area}</td></tr>`).join('\n');
  const total = p.roomsTotal ? `                <tfoot>
                  <tr><td>Итого по экспликации</td><td>${p.roomsTotal} м²</td></tr>
                </tfoot>` : '';
  const tep = (p.tep || []).map(([t, v]) => `                  <tr><th scope="row">${esc(t)}</th><td>${esc(v)}</td></tr>`).join('\n');
  return `
    <section class="section section--paper section--tight" id="planirovka">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Планировка</p>
          <h2>План этажа и площади помещений</h2>
          <p class="lead">Цифры взяты из проекта${p.docs ? `. ${esc(p.docs)}` : ''}. Планировку подгоняем под вашу семью до старта работ.</p>
        </div>
        <div class="split split--narrow">
          <figure class="plan-sheet" style="margin:0">
            <img src="${img(p.plan)}" alt="Планировка каркасного дома ${p.code}, ${p.size} м" loading="lazy" width="1400" height="990" data-zoom="${img(p.plan)}" data-zoom-group="${p.slug}-plan">
          </figure>
          <div class="stack">
            <div class="card">
              <table class="rooms-table"><caption class="sr-only">Площади помещений по проекту</caption>
                <thead><tr><th scope="col">Помещение</th><th scope="col">Площадь, м²</th></tr></thead>
                <tbody>
${rows}
                </tbody>
${total}
              </table>
            </div>
${tep ? `            <div class="card">
              <h3 style="font-size:17px;margin-bottom:8px">Технико-экономические показатели</h3>
              <table class="specs-table"><caption class="sr-only">Технико-экономические показатели проекта</caption>
                <tbody>
${tep}
                </tbody>
              </table>
            </div>` : ''}
          </div>
        </div>
      </div>
    </section>
`;
}

/* Полный набор фотографий объекта. */
/* Раскладка кадров рядами разной плотности. Ряд набирается по сумме пропорций:
   широкий кадр «съедает» больше места, вертикальный — меньше, поэтому в рядах
   разное число кадров. Внутри ряда ширина каждого кадра пропорциональна его
   собственной пропорции, высота у всех общая — ничего не обрезается.
   Одной функцией пользуются и страницы объектов, и страницы проектов. */
/* Раскладка «в подбор»: кадры режутся на ряды с примерно равной суммой
   пропорций, поэтому каждый ряд доходит до правого края, а высоты рядов
   получаются соразмерными. Цель — ряд около шести пропорций (4–6 кадров,
   высота примерно 280 px на широком экране). Группа, которой на ряд не
   хватает, остаётся одна и ограничивается по ширине в CSS — иначе пара
   кадров растянулась бы на весь экран. */
/* Выключенные ряды, как в фотоальбоме: ширина кадра в ряду пропорциональна
   его собственной пропорции, высота у всех в ряду общая, ряд доходит до
   правого края. Ничего не обрезается — вертикальный кадр просто занимает
   меньше места по ширине, чем горизонтальный.

   Ряд закрывается не по числу кадров, а по высоте: пока очередной кадр
   приближает высоту ряда к целевой — он идёт в этот ряд, как только
   уводит дальше — начинается новый. Раньше ряды делились по сумме
   пропорций, и восемь вертикальных кадров вставали в одну строку
   высотой 170 px. */
const ROW = { width: 1740, gap: 14, target: 400, max: 6 };

function rowHeight(row, width = ROW.width) {
  const sum = row.reduce((n, it) => n + it.a, 0);
  return (width - ROW.gap * (row.length - 1)) / sum;
}

function photoRows(files, offset) {
  const items = files.map((f, i) => {
    const { w, h } = imgSize(f);
    return { f, i: offset + i, a: Math.max(0.45, Math.min(2.6, w / h)) };
  });
  const rows = [];
  let row = [];
  for (const it of items) {
    const next = row.concat(it);
    /* первый кадр ряда берём всегда; дальше смотрим, стало ли ближе к цели */
    if (row.length && (row.length >= ROW.max ||
        Math.abs(rowHeight(next) - ROW.target) > Math.abs(rowHeight(row) - ROW.target))) {
      rows.push(row); row = [it];
    } else {
      row = next;
    }
  }
  if (row.length) rows.push(row);
  return rows;
}

function photoGrid(files, offset, altOf, zoomGroup) {
  const rs = photoRows(files, offset);
  const cell = (it) => `            <figure style="--a:${it.a.toFixed(3)}"><img ${srcset(it.f, "(min-width: 1000px) 30vw, 92vw")} alt="${altOf(it.i)}" loading="${it.i < 3 ? 'eager' : 'lazy'}" width="${imgSize(it.f).w}" height="${imgSize(it.f).h}" data-zoom="${img(it.f)}" data-zoom-group="${zoomGroup}"></figure>`;
  /* нечётное число кадров: на телефоне первый идёт во всю ширину,
     чтобы в сетке из двух колонок не осталось дыры в конце */
  return `          <div class="shots shots--rows${files.length === 1 ? ' shots--one' : ''}">
${rs.map((row, n) => {
  const sum = row.reduce((v, it) => v + it.a, 0);
  /* полный ряд тянется до края; неполный последний ограничен по ширине,
     иначе два кадра вырастают во весь экран */
  const last = n === rs.length - 1;
  const fill = (!last || Math.abs(rowHeight(row) - ROW.target) < 60) ? ' shots__row--fill' : '';
  const solo = rs.length === 1 && row.length < 3 ? ' shots__row--solo' : '';
  return `            <div class="shots__row${fill}${solo}" style="--sum:${sum.toFixed(2)}">
${row.map(cell).join('\n')}
            </div>`;
}).join('\n')}
          </div>`;
}

/* Съёмка, разложенная по типам помещений. Разбивка живёт в данных: на каждую
   группу указано, сколько кадров подряд она берёт. Без групп — одна лента. */
function photoGallery(list, groups, altOf, zoomGroup, grid = photoGrid) {
  if (!groups || !groups.length) return grid(list, 0, altOf, zoomGroup);
  let at = 0;
  const parts = [];
  const block = (title, slice, offset) => `        <section class="shots-group">
          <h2 class="shots-group__title">${esc(title)}<span>${slice.length}</span></h2>
${grid(slice, offset, altOf, zoomGroup)}
        </section>`;
  for (const g of groups) {
    const slice = list.slice(at, at + g.count);
    if (slice.length) parts.push(block(g.title, slice, at));
    at += g.count;
  }
  const rest = list.slice(at);
  if (rest.length) parts.push(block('Ещё кадры', rest, at));
  return parts.join('\n');
}

function photosBlock(p) {
  const list = p.photos || [];
  /* если у дома есть страница объекта, съёмка живёт там — здесь только переход,
     чтобы одни и те же кадры не лежали на двух страницах */
  const twin = cases.find((c) => (c.project || c.slug) === p.slug);
  if (twin) {
    const shots = (twin.photos || []).length;
    return `
    <section class="section section--tight" id="foto">
      <div class="container">
        <a class="ribbon ribbon--link" href="${caseUrl(twin)}">
          <span class="ribbon__text">${shots ? `${shots} фотографий этого дома с площадки` : 'Этот дом уже построен — съёмка с площадки'} — на странице объекта</span>
          <span>Смотреть съёмку →</span>
        </a>
      </div>
    </section>
`;
  }
  if (list.length < 3) return '';
  const lead = p.photosLead
    || `${list.length} фотографий с площадки. Живая съёмка — без визуализаций и стоковых картинок.`;
  return `
    <section class="section section--tight" id="foto">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Объект</p>
          <h2>Как этот дом выглядит вживую</h2>
          <p class="lead">${esc(lead)}</p>
        </div>
${photoGallery(list, p.photoGroups, (i) => photoAlt(p, i), `${p.slug}-all`)}
      </div>
    </section>
`;
}


/* Цены по комплектациям из сметы к договору. Показываем только итоги:
   состав материалов и закупочные цены на сайт не выносим. */
/* Комплектации конкретного дома: заказчик присылает их отдельными сметами,
   поэтому цена, планировка и состав у каждой свои. */
function packagesBlock(p) {
  const list = p.packages || [];
  if (!list.length) return '';
  return `
    <section class="section section--tight" id="komplektacii">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Стоимость</p>
          <h2>Комплектации этого дома</h2>
          <p class="lead">Суммы из смет на этот проект, а не расчёт по средней ставке за метр. Планировка и состав работ у каждой комплектации свои — итог зависит от участка, грунта и удалённости.</p>
        </div>
        <div class="packs">
${list.map((k, ki) => `          <article class="card pack">
            ${(() => {
              /* Обложкой идёт визуализация комплектации; если её не прислали —
                 планировка, чтобы карточки начинались с одной линии. */
              const shots = k.viz || [];
              const cover = shots[0] || k.plan;
              const rest = shots.length ? shots.slice(1) : [];
              const zoom = `${p.slug}-pack-${ki}`;
              return `${cover ? `<a class="pack__shot${shots.length ? '' : ' pack__shot--plan'}" href="${img(cover)}" data-zoom="${img(cover)}" data-zoom-group="${zoom}"><img ${srcset(cover, '(min-width: 1000px) 30vw, 100vw')} alt="${esc(k.name)}: ${shots.length ? 'визуализация' : 'планировка'}" loading="lazy" width="1700" height="956"></a>` : ''}
            ${rest.map((f) => `<span hidden data-zoom="${img(f)}" data-zoom-group="${zoom}"></span>`).join('')}
            ${k.plan && shots.length ? `<a class="pack__plan" href="${img(k.plan)}" data-zoom="${img(k.plan)}" data-zoom-group="${zoom}"><img ${srcset(k.plan, '(min-width: 1000px) 30vw, 100vw')} alt="Планировка: ${esc(k.name)}" loading="lazy" width="1400" height="991"></a>` : ''}`;
            })()}
            <div class="pack__body">
              <div class="pack__head">
                <h3>${esc(k.name)}</h3>
                <p class="pack__sum">${money(k.price)}</p>
              </div>
              <p class="pack__meta">${esc(k.size)} м${k.note ? ` · ${esc(k.note)}` : ''}</p>
              ${k.includes && k.includes.length ? `<ul class="checks checks--tight pack__list">${k.includes.map((it) => `<li>${esc(it)}</li>`).join('')}</ul>` : ''}
              <a class="btn btn--ghost btn--block btn--sm" href="#zayavka" data-project="${esc(projectName(p))}, ${esc(k.name)}">Запросить смету</a>
            </div>
          </article>`).join('\n')}
        </div>
      </div>
    </section>
`;
}

function pricesBlock(p) {
  if (p.packages && p.packages.length) return packagesBlock(p);
  if (!p.prices) return '';
  const rows = [
    ['Тёплый контур', p.prices.kontur, 'Фундамент, каркас, перекрытия, кровля, утепление, мембраны, окна, входная дверь и наружная отделка. Инженерии и внутренней отделки нет.'],
    ['Вайтбокс', p.prices.vaytboks, 'Тёплый контур плюс электрика, отопление, вода и канализация по дому, черновая отделка стен и полов.'],
    ['Под ключ с отделкой', p.prices.pod_kluch, 'Полный цикл с чистовой отделкой, напольными покрытиями, санузлом и межкомнатными дверями. Заезжаете с мебелью.']
  ].filter(([, v]) => v);
  return `
    <section class="section section--tight" id="ceny">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Стоимость</p>
          <h2>Три комплектации этого дома</h2>
          <p class="lead">Суммы из сметы к договору на этот проект, а не расчёт по средней ставке за метр. Итог зависит от участка, грунта и удалённости: считаем точно после выезда.</p>
        </div>
        <div class="price-rows">
${rows.map(([name, sum, what], i) => `          <article class="price-row${i === 1 ? ' price-row--pick' : ''}">
            <div class="price-row__head">
              <h3>${esc(name)}</h3>
              <p class="price-row__sum">${money(sum)}</p>
            </div>
            <p class="price-row__what">${esc(what)}</p>
            <a class="btn btn--ghost btn--sm" href="#zayavka" data-project="${p.code}, ${esc(name)}">Уточнить смету<span class="btn__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6"/></svg></span></a>
          </article>`).join('\n')}
        </div>
      </div>
    </section>
`;
}

/* Визуализации проекта. Подписаны честно: это не фотографии объекта. */
/* Кадры и листы, разложенные по комплектациям: у каждой свои файлы,
   поэтому в одну сетку они не сваливаются — у каждой свой заголовок. */
/* Комплектации переключаются вкладками: у каждой свои визуализации и фасады,
   и листать их подряд неудобно. Без JS видны все панели — контент не теряется. */
function packGroups(p, key, render, grid = 'shots--photos') {
  const packs = (p.packages || []).filter((k) => (k[key] || []).length);
  if (!packs.length) return '';
  if (packs.length === 1) {
    return `        <div class="shots ${grid}">
${(packs[0][key] || []).map((item, i) => render(item, i, packs[0], (p.packages || []).indexOf(packs[0]))).join('\n')}
        </div>`;
  }
  const id = `${p.slug}-${key}`;
  const tabs = packs.map((k, i) => `            <button class="tabs__tab" type="button" role="tab" id="${id}-tab-${i}" aria-controls="${id}-panel-${i}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}">${esc(k.name)}</button>`).join('\n');
  const panels = packs.map((k, i) => {
    const ki = (p.packages || []).indexOf(k);
    return `          <div class="tabs__panel${i === 0 ? ' is-active' : ''}" role="tabpanel" id="${id}-panel-${i}" aria-labelledby="${id}-tab-${i}"${i === 0 ? '' : ' tabindex="-1"'}>
            <div class="shots ${grid}">
${(k[key] || []).map((item, j) => render(item, j, k, ki)).join('\n')}
            </div>
          </div>`;
  }).join('\n');
  return `        <div class="tabs" data-tabs>
          <div class="tabs__bar" role="tablist" aria-label="Комплектации">
${tabs}
          </div>
${panels}
        </div>`;
}

function vizBlock(p) {
  const grouped = packGroups(p, 'viz', (f, i, k, ki) =>
    `            <figure><img ${srcset(f, '(min-width: 1200px) 25vw, (min-width: 760px) 33vw, 50vw')} alt="${esc(k.name)}: визуализация ${i + 1}" loading="lazy" width="900" height="506" data-zoom="${img(f)}" data-zoom-group="${p.slug}-pack-${ki}"></figure>`);
  const list = p.viz || [];
  if (!grouped && !list.length) return '';
  const cells = grouped || list.map((f, i) => `          <figure><img ${srcset(f, '(min-width: 1200px) 25vw, (min-width: 760px) 33vw, 50vw')} alt="Визуализация каркасного дома ${p.code}, кадр ${i + 1}" loading="lazy" width="900" height="506" data-zoom="${img(f)}" data-zoom-group="${p.slug}-viz"></figure>`).join('\n');
  return `
    <section class="section section--tight" id="viz">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Как будет выглядеть</p>
          <h2>Визуализации ${p.packages && p.packages.length ? 'по комплектациям' : 'проекта'}</h2>
          <p class="lead">Компьютерные визуализации по рабочему проекту: материалы фасада, цвет кровли и посадка дома на участке.</p>
        </div>
        ${grouped || `<div class="shots shots--photos">
${cells}
        </div>`}
      </div>
    </section>
`;
}

/* Конструктив: разрез из проекта и состав ограждающих конструкций. */
function structureBlock(p) {
  if (!p.section || !(p.layers || []).length) return '';
  const cols = p.layers.map((l) => `          <article class="card">
            <h3 style="font-size:17px">${esc(l.name)}</h3>
            <ul class="checks" style="margin-top:10px">
${l.items.map((i) => `              <li>${esc(i)}</li>`).join('\n')}
            </ul>
          </article>`).join('\n');
  return `
    <section class="section section--tight" id="konstruktiv">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Конструктив</p>
          <h2>Что внутри стен, кровли и пола</h2>
          <p class="lead">Состав слоёв — прямо из разреза ${esc(p.section.title)}. Никаких «утеплитель по проекту»: толщины и материалы зафиксированы до начала работ.</p>
        </div>
        <figure class="plan-sheet" style="margin:0 0 clamp(18px,2vw,28px)">
          <img src="${img(p.section.file)}" alt="${esc(p.section.title)} — каркасный дом ${p.code}" loading="lazy" width="1700" height="1167" data-zoom="${img(p.section.file)}" data-zoom-group="${p.slug}-section">
        </figure>
        <div class="grid grid--3">
${cols}
        </div>
      </div>
    </section>
`;
}

/* Листы альбома: объёмные виды и фасады. */
function sheetsBlock(p) {
  const grouped = packGroups(p, 'drawings', (d, i, k, ki) =>
    `            <figure><img ${srcset(d.file, "(min-width: 760px) 33vw, 100vw")} alt="${esc(k.name)}: ${esc(d.title)}" loading="lazy" width="900" height="675" data-zoom="${img(d.file)}" data-zoom-group="${p.slug}-sheets-${ki}"><figcaption>${esc(d.title)}</figcaption></figure>`, 'shots--sheets');
  const list = p.drawings || [];
  if (!grouped && !list.length) return '';
  const cells = grouped || list.map((d) => `          <figure><img ${srcset(d.file, "(min-width: 760px) 33vw, 100vw")} alt="${esc(d.title)} — проект ${p.code}" loading="lazy" width="900" height="675" data-zoom="${img(d.file)}" data-zoom-group="${p.slug}-sheets"><figcaption>${esc(d.title)}</figcaption></figure>`).join('\n');
  return `
    <section class="section section--paper section--tight" id="chertezhi">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Альбом проекта</p>
          <h2>Фасады ${p.packages && p.packages.length ? 'по комплектациям' : 'из эскизного проекта'}</h2>
          <p class="lead">Листы альбома: объёмные виды и фасады. Полный комплект передаём заказчику вместе с договором.</p>
        </div>
        ${grouped || `<div class="shots shots--sheets">
${cells}
        </div>`}
      </div>
    </section>
`;
}

for (const p of projects) {
  const similar = projects.filter((x) => x.slug !== p.slug)
    .sort((a, b) => Math.abs(a.area - p.area) - Math.abs(b.area - p.area)).slice(0, 3);
  const title = `${projectName(p)}: каркасный дом ${areaLabel(p)} м² под ключ | Каркас Комфорт`;
  const description = fitDesc(`Проект «${projectName(p)}»: каркасный дом ${p.size}, ${areaLabel(p)} м², ${floorsWord(p.floors).toLowerCase()}, ${bedroomsWord(p.bedrooms)}, срок ${termOf(p)}. Цена ${p.price ? '' : 'от '}${money(priceOf(p))}${p.priceNote ? `, ${p.priceNote}` : ` за тёплый контур, под ключ ${p.prices ? '' : 'от '}${money(priceTop(p))}`}.`, 'Строим в Твери и Тверской области, гарантия 5 лет.');

  const specs = [
    ['Габариты', `${p.size} м`],
    ['Площадь', `${areaLabel(p)} м²`],
    ['Этажность', floorsWord(p.floors)],
    ['Спальни', String(p.bedrooms)],
    ['Терраса', p.terrace ? 'есть' : 'нет'],
    ['Срок строительства', termOf(p)],
    ...(p.structure || [['Фундамент', 'ж/б сваи']]),
    ['Гарантия', '5 лет по договору']
  ];

  const content = `    <ol class="crumbs container">
      <li><a href="/index.html">Главная</a></li>
      <li><a href="/proekty.html">Проекты</a></li>
      <li>${esc(projectShort(p))}</li>
    </ol>

    <section class="section section--tight" style="padding-top:clamp(12px,1.4vw,20px)">
      <div class="container">
        <div class="split split--narrow project-split">
          <div class="project-gallery">
${galleryBlock(p)}
          </div>

          <aside class="project-aside">
            <div class="card">
              <p class="eyebrow">Проект дома</p>
              <h1 style="font-size:clamp(25px,2.8vw,34px)">${esc(projectName(p))}<span class="muted" style="display:block;font-size:.56em;font-weight:600;margin-top:6px">каркасный дом ${p.size} м · ${areaLabel(p)} м²</span></h1>
              ${p.points && p.points.length
                ? `<ul class="dots">${p.points.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
                : `<p class="muted" style="margin-top:10px">${esc(p.note)}</p>`}
              ${p.priceNote ? `<p class="price" style="margin-top:20px;padding-top:18px;border-top:1px solid var(--line-soft);font-size:clamp(26px,3vw,34px)">${(p.price || p.prices) && !(p.packages && p.packages.length) ? '' : 'от '}${money(priceOf(p))}<small>${esc(p.priceNote)} · срок ${termOf(p)}</small></p>` : priceSteps(p)}
${p.variants && p.variants.length ? `
              <ul class="variants">
${p.variants.map((v) => `                <li><span>${esc(v.name)}${v.note ? `<small>${esc(v.note)}</small>` : ''}</span><b>${money(v.price)}</b></li>`).join('\n')}
              </ul>` : ''}
${p.packages && p.packages.length ? `
              <ul class="aside-packs">
${p.packages.map((k) => `                <li><a href="#komplektacii"><span>${esc(k.name)}</span><b>${money(k.price)}</b></a></li>`).join('\n')}
              </ul>` : ''}
              <div class="stack" style="margin-top:20px">
                <a class="btn btn--block" href="#zayavka" data-project="${p.code} (${p.size}, ${areaLabel(p)} м²)">Рассчитать этот проект</a>
                <button class="btn btn--ghost btn--block" type="button" data-im="max" data-lead-messenger>Написать в MAX</button>
              </div>
              <ul class="checks checks--tight" style="margin-top:20px;padding-top:18px;border-top:1px solid var(--line-soft)">
                <li>Смета с ценами до подписания договора</li>
                <li>Фиксированная стоимость на весь срок</li>
                <li>Планировку меняем под вашу семью</li>
              </ul>
            </div>
          </aside>

          <div class="card spec-card project-specs">
            <h2 class="spec-card__title">Характеристики проекта</h2>
            <dl class="spec-card__grid">
${specs.map(([t, v]) => `              <div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
            </dl>
          </div>
        </div>
      </div>
    </section>

${pricesBlock(p)}${planBlock(p)}${vizBlock(p)}${photosBlock(p)}${structureBlock(p)}${sheetsBlock(p)}
    <section class="section section--paper section--tight">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Комплектация</p>
          <h2>Что входит в ${p.price ? '' : 'ориентировочную '}стоимость</h2>
        </div>
        <div class="grid grid--4">
${included.map(([t, d]) => `          <article class="card"><h3>${t}</h3><p>${d}</p></article>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="section section--tight">
      <div class="container">
        <div class="section__head section__head--row">
          <div>
            <p class="eyebrow">Похожие проекты</p>
            <h2>Дома близкой площади</h2>
          </div>
          <a class="btn btn--ghost btn--sm" href="/proekty.html">Все ${projects.length} проектов</a>
        </div>
        <div class="grid grid--3 swipe">
${similar.map(projectCard).join('\n')}
        </div>
      </div>
    </section>

${cta}`;

  const meta = {
    title, description,
    canonical: `${SITE}${projectUrl(p.slug)}`,
    ogimage: photoOf(p),
    scripts: []
  };
  const blocks = [
    productLd(p),
    breadcrumbLd([
      { name: 'Главная', url: '/' },
      { name: 'Проекты', url: '/proekty.html' },
      { name: projectShort(p), url: projectUrl(p.slug) }
    ])
  ];
  mkdirSync(`${OUT}/proekty/${p.slug}`, { recursive: true });
  writeFileSync(`${OUT}/proekty/${p.slug}/index.html`, page({ file: `proekty/${p.slug}/`, meta, content, extraLd: blocks.join('\n'), bodyClass: 'page-dense' }));
  if (PREVIEW) writeFileSync(`${OUT}/proekty/${p.slug}.html`, rebase(`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="robots" content="noindex"><link rel="canonical" href="${SITE}${projectUrl(p.slug)}">
<meta http-equiv="refresh" content="0; url=${projectUrl(p.slug)}"></head>
<body><main><p>Страница переехала: <a href="${projectUrl(p.slug)}">${projectUrl(p.slug)}</a></p></main></body></html>\n`));
  built.push({ url: projectUrl(p.slug), priority: 0.8 });
}


/* ---------- полезные статьи ----------
   Тексты живут в src/data/articles.json. Отсюда собираются
   раздел /stati/ и страницы вида /stati/<slug>/ с разметкой Article,
   хлебными крошками и блоком вопросов. */
mkdirSync(`${OUT}/stati`, { recursive: true });

/* раздел со списком */
{
  const meta = {
    title: 'Статьи о строительстве каркасных домов | Каркас Комфорт',
    description: 'Разборы по строительству каркасного дома: цены и сметы, фундамент, стены, инженерия, отделка, документы и приёмка. Опыт строек в Тверской области.',
    canonical: `${SITE}/stati/`,
    ogimage: ARTICLE_IMG(articles[0]),
    scripts: []
  };
  const content = `    <ol class="crumbs container">
      <li><a href="/index.html">Главная</a></li>
      <li>Статьи</li>
    </ol>

    <section class="section section--tight" style="padding-top:clamp(12px,1.4vw,20px)">
      <div class="container">
        <div class="section__head section__head--find">
          <div>
            <p class="eyebrow">Полезное</p>
            <h1>Статьи о строительстве каркасных домов</h1>
            <p class="lead">Разбираем то, о чём чаще всего спрашивают на первом звонке: из чего складывается цена, какой фундамент выбрать, что внутри стены и на что смотреть в договоре.</p>
          </div>
          <search class="find" data-find-box>
            <label class="sr-only" for="find-articles">Поиск по статьям</label>
            <span class="find__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg></span>
            <input class="find__input" type="search" id="find-articles" name="q" placeholder="Фундамент, смета, ипотека…" autocomplete="off" enterkeyhint="search">
            <button class="find__clear" type="button" hidden aria-label="Очистить поиск">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </search>
        </div>
        <p class="find__count" role="status" aria-live="polite" hidden></p>
        <h2 class="sr-only">Все статьи</h2>
        <div class="posts" data-find-list>
${articles.map(articleCard).join('\n')}
        </div>
        <p class="find__empty" hidden>По этому запросу статей нет. Попробуйте одно слово — например «фундамент», «смета» или «кровля».</p>
      </div>
    </section>

${cta}`;
  const blocks = [
    breadcrumbLd([{ name: 'Главная', url: '/' }, { name: 'Статьи', url: '/stati/' }]),
    ld({
      '@context': 'https://schema.org', '@type': 'ItemList',
      itemListElement: articles.map((a, i) => ({
        '@type': 'ListItem', position: i + 1, url: `${SITE}${articleUrl(a.slug)}`, name: a.title
      }))
    })
  ];
  writeFileSync(`${OUT}/stati/index.html`, page({ file: 'stati/', meta, content, extraLd: blocks.join('\n') }));
  built.push({ url: '/stati/', priority: 0.7 });
}

/* страницы статей */
/* Подборка 3 релевантных проектов для коммерческой врезки внутри статьи:
   перелинковка ведёт информационный SEO-трафик на карточки проектов и квиз. */
function articleProjects(a, idx) {
  const s = `${a.slug} ${a.tag || ''} ${a.title || ''}`.toLowerCase();
  const bySlug = (slugs) => slugs.map((sl) => projects.find((p) => p.slug === sl)).filter(Boolean);
  let picked = [];
  if (/6x6|nebolsh|dacha|banya/.test(s)) {
    picked = bySlug(['burashevo', 'khodakova', 'kolesnikovo']);
  } else if (/terras|krylco/.test(s)) {
    picked = bySlug(['kolesnikovo', 'grishkino', 'olbovo']);
  } else if (/stoit|smet|dogovor|ipotek|materinsk|komplektac/.test(s)) {
    picked = bySlug(['burashevo', 'lastochkin', 'grishkino']);
  } else if (/planirov|pmzh|odnoetazh|vtoroy-svet|mansard/.test(s)) {
    picked = bySlug(['zavolzhskiy', 'grishkino', 'olbovo']);
  } else {
    const start = (idx * 3) % projects.length;
    for (let i = 0; i < 3; i++) picked.push(projects[(start + i) % projects.length]);
  }
  return picked.slice(0, 3);
}

for (const [artIdx, a] of articles.entries()) {
  const related = (a.related || []).map((s) => articles.find((x) => x.slug === s)).filter(Boolean);
  const pickedProjects = articleProjects(a, artIdx);
  const meta = {
    title: `${a.title} | Каркас Комфорт`,
    description: a.description,
    canonical: `${SITE}${articleUrl(a.slug)}`,
    ogimage: ARTICLE_IMG(a),
    scripts: []
  };
  const content = `    <ol class="crumbs container container--text">
      <li><a href="/index.html">Главная</a></li>
      <li><a href="/stati/">Статьи</a></li>
      <li>${esc(a.h1 || a.title)}</li>
    </ol>

    <article class="section" style="padding-top:clamp(16px,2vw,28px)">
      <div class="container container--text">
        <header class="post-head">
          <p class="eyebrow">${esc(a.tag)}</p>
          <h1>${esc(a.h1 || a.title)}</h1>
          <p class="lead">${esc(a.lead)}</p>
          <p class="post__meta">
            <time datetime="${a.date}">Опубликовано ${dateRu(a.date)}</time>
            ${a.updated && a.updated !== a.date ? `<time datetime="${a.updated}">обновлено ${dateRu(a.updated)}</time>` : ''}
            <span>${a.read} мин чтения</span>
          </p>
        </header>
${a.cover ? `        <figure class="post-cover${isSheet(a.cover) ? ' post-cover--sheet' : ''}">
          <img ${srcset(a.cover, '(min-width: 1100px) 900px, 100vw')} alt="${esc(a.h1 || a.title)}" width="1700" height="1100" fetchpriority="high">
        </figure>` : ''}
        <div class="prose">
${articleBody(a.body)}
        </div>
${(a.faq || []).length ? `        <section class="post-faq">
          <h2>Короткие ответы</h2>
          <div class="faq">
${a.faq.map((f) => `            <details class="faq__item">
              <summary>${esc(f.q)}</summary>
              <p>${esc(f.a)}</p>
            </details>`).join('\n')}
          </div>
        </section>` : ''}
      </div>
    </article>

${pickedProjects.length ? `    <section class="section section--tight post-projects">
      <div class="container">
        <div class="section__head section__head--row">
          <div>
            <p class="eyebrow">Проекты по теме</p>
            <h2>Готовые проекты каркасных домов</h2>
          </div>
          <div class="post-projects__actions">
            <a class="btn btn--sm" href="#zayavka" data-quiz-open>Рассчитать за 5 вопросов</a>
            <a class="btn btn--ghost btn--sm" href="/proekty.html">Все ${projects.length} проектов →</a>
          </div>
        </div>
        <div class="grid grid--3 swipe">
${pickedProjects.map(projectCard).join('\n')}
        </div>
      </div>
    </section>
` : ''}
${related.length ? `    <section class="section section--paper">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow">Читайте дальше</p>
          <h2>Ещё по теме</h2>
        </div>
        <div class="posts">
${related.map(articleCard).join('\n')}
        </div>
      </div>
    </section>
` : ''}
${cta}`;

  const blocks = [
    ld({
      '@context': 'https://schema.org', '@type': 'Article',
      headline: a.title,
      description: a.description,
      image: `${SITE}${ARTICLE_IMG(a)}`,
      datePublished: a.date,
      dateModified: a.updated || a.date,
      inLanguage: 'ru-RU',
      author: { '@type': 'Organization', name: 'Каркас Комфорт', url: SITE },
      publisher: { '@type': 'Organization', name: 'ООО «Каркас Комфорт»', logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/logo.svg` } },
      mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE}${articleUrl(a.slug)}` }
    }),
    breadcrumbLd([
      { name: 'Главная', url: '/' },
      { name: 'Статьи', url: '/stati/' },
      { name: a.h1 || a.title, url: articleUrl(a.slug) }
    ]),
    ...((a.faq || []).length ? [ld({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: a.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
    })] : [])
  ];

  mkdirSync(`${OUT}/stati/${a.slug}`, { recursive: true });
  writeFileSync(`${OUT}/stati/${a.slug}/index.html`, page({ file: `stati/${a.slug}/`, meta, content, extraLd: blocks.join('\n') }));
  built.push({ url: articleUrl(a.slug), priority: 0.7 });
}

/* ---------- страница «Каркасные дома» слита с главной ---------- */
for (const legacy of ['karkasnye-doma']) {
  const html = rebase(`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/">
<meta http-equiv="refresh" content="0; url=/#tehnologiya"></head>
<body><main><p>Раздел переехал на <a href="/#tehnologiya">главную страницу</a>.</p></main></body></html>\n`);
  mkdirSync(`${OUT}/${legacy}`, { recursive: true });
  writeFileSync(`${OUT}/${legacy}/index.html`, html);
  writeFileSync(`${OUT}/${legacy}.html`, html);
}

/* ---------- старый адрес карточки: редирект на новую страницу ---------- */
writeFileSync(`${OUT}/proekt.html`, rebase(`<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>Проекты каркасных домов — Каркас Комфорт</title>
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${SITE}/proekty/">
  <script>
    /* старые ссылки вида proekt.html?id=kd-40 ведут на статическую страницу проекта */
    var id = new URLSearchParams(location.search).get('id');
    location.replace(id ? '/proekty/' + id.replace(/[^a-z0-9-]/gi, '') + '/' : '/proekty/');
  </script>
  <meta http-equiv="refresh" content="0; url=/proekty/">
</head>
<body><p>Страница переехала: <a href="/proekty/">каталог проектов</a>.</p></body>
</html>
`));

/* ---------- страницы объектов ---------- */
/* Объект, у которого ещё нет проекта в каталоге, получает свою страницу
   со съёмкой. Характеристики публикуются только известные — числа
   и сроки не додумываем. */
for (const c of cases) {
  const list = c.photos || [];
  if (!list.length) continue;

  const alt = (i) => `${esc(c.title)}, фото ${i + 1}`;
  const gallery = photoGallery(list, c.groups, alt, `${c.slug}-all`);

  const facts = caseMeta(c);
  const objTitle = (() => {
    const full = `${c.title} — построенный каркасный дом | Каркас Комфорт`;
    if (full.length <= 60) return full;
    const mid = `${c.title} — каркасный дом | Каркас Комфорт`;
    if (mid.length <= 60) return mid;
    return `${c.title} | Каркас Комфорт`;
  })();
  const meta = {
    title: objTitle,
    description: fitDesc(`${c.title}${c.place ? `, ${c.place}` : ''}: ${list.length} фотографий ${c.photoStage === 'construction' ? 'со стройки' : 'со сдачи'}. ${c.lead || (c.photoStage === 'construction' ? 'Съёмка с площадки в процессе строительства.' : 'Съёмка с площадки после сдачи дома.')}`),
    priority: 0.7,
    breadcrumb: [
      { name: 'Главная', url: '/' },
      { name: 'Построенные объекты', url: '/obekty.html' },
      { name: c.title, url: `/obekty/${c.slug}/` },
    ],
  };

  /* Шапка объекта: слева описание, справа обложка. Обложка — один
     кадр на объект, он же стоит в карточке списка. Пока заказчик не
     прислал общие кадры, берётся первый снимок съёмки. */
  const cover = caseCover(c);
  const content = `    <section class="obj-head">
      <div class="container container--wide obj-head__grid">
        <div class="obj-head__text">
          <nav class="crumbs" aria-label="Хлебные крошки">
            <ol><li><a href="/">Главная</a></li><li><a href="/obekty.html">Построенные объекты</a></li><li>${esc(c.title)}</li></ol>
          </nav>
          <h1 class="obj-head__title">${esc(c.title)}</h1>
          ${(c.place || caseNum(c)) ? `<p class="obj-head__place">${[c.place, caseNum(c)].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
          ${c.lead ? `<p class="obj-head__lead">${esc(c.lead)}</p>` : ''}
          ${facts.length ? `<ul class="obj-head__facts">${facts.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
          ${projects.some((x) => x.slug === (c.project || c.slug)) ? `<p class="obj-head__projlink"><a href="${projectUrl(c.project || c.slug)}">Планировка и смета этого дома →</a></p>` : ''}
          <form class="form obj-head__form" novalidate>
            <p class="obj-head__formtitle">Посчитаем такой же дом</p>
            <div class="obj-head__formrow">
              <div class="field">
                <label class="sr-only" for="obj-name">Ваше имя</label>
                <input type="text" id="obj-name" name="name" required autocomplete="name" placeholder="Имя">
                <span class="field__error" id="obj-name-error">Укажите имя</span>
              </div>
              <div class="field">
                <label class="sr-only" for="obj-phone">Телефон</label>
                <input type="tel" id="obj-phone" name="phone" required autocomplete="tel" placeholder="+7 (___) ___-__-__">
                <span class="field__error" id="obj-phone-error">Введите номер полностью</span>
              </div>
              <input type="hidden" name="project" value="${esc(caseNum(c) ? `${caseNum(c)}: ${c.title}` : `Объект: ${c.title}`)}">
              <div class="sr-only" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off" aria-label="Оставьте поле пустым"></div>
              <!-- согласие выражено надписью под кнопкой; признак всё равно
                   нужен: приём заявок без него отвечает отказом -->
              <input type="hidden" name="consent" value="1">
              <button class="btn btn--accent" type="submit">Рассчитать такой же<span class="btn__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6"/></svg></span></button>
            </div>
            <p class="obj-head__formnote">Нажимая кнопку, вы даёте <a href="/soglasie/">согласие на обработку персональных данных</a></p>
            <p class="form__error" role="alert" aria-live="assertive"></p>
            <p class="form__ok" role="status" aria-live="polite">Спасибо! Заявка принята — перезвоним в рабочее время с 8:00 до 20:00.</p>
          </form>
        </div>
        <figure class="obj-head__cover">
          ${cover
            ? `<img ${srcset(cover, '(min-width: 1100px) 52vw, 100vw')} alt="${esc(c.title)}${c.place ? `, ${esc(c.place)}` : ''}" width="${imgSize(cover).w}" height="${imgSize(cover).h}" fetchpriority="high">`
            : '<span class="obj-head__empty">Обложка объекта появится здесь</span>'}
        </figure>
      </div>
    </section>

    <section class="section section--tight">
      <div class="container container--wide">
        <h2 class="sr-only">Съёмка объекта</h2>
${gallery}
      </div>
    </section>
${projects.some((x) => x.slug === (c.project || c.slug)) ? `
    <section class="section section--tight">
      <div class="container">
        <a class="ribbon ribbon--link" href="${projectUrl(c.project || c.slug)}">
          <span class="ribbon__text">Планировка, разрезы, альбом фасадов и смета этого дома — в карточке проекта</span>
          <span>Открыть проект →</span>
        </a>
      </div>
    </section>` : ''}

${cta}
`;

  mkdirSync(`${OUT}/obekty/${c.slug}`, { recursive: true });
  const blocks = [breadcrumbLd(meta.breadcrumb)];
  writeFileSync(`${OUT}/obekty/${c.slug}/index.html`,
    page({ file: `obekty/${c.slug}/`, meta, content, extraLd: blocks.join('\n'), bodyClass: 'page-dense' }));
  if (PREVIEW) writeFileSync(`${OUT}/obekty/${c.slug}.html`, rebase(`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta http-equiv="refresh" content="0; url=/obekty/${c.slug}/"><link rel="canonical" href="/obekty/${c.slug}/"></head>
<body><a href="/obekty/${c.slug}/">${esc(c.title)}</a></body></html>`));
  built.push({ url: `/obekty/${c.slug}/`, priority: 0.7 });
}

/* ---------- региональные гео-страницы (/geo/<slug>/) ---------- */
function geoUrl(slug) { return `/geo/${slug}/`; }
function geoLinksBlock(activeSlug = '') {
  if (!geoPages.length) return '';
  const items = geoPages
    .filter((g) => g.slug !== activeSlug)
    .map((g) => `          <a class="geo-pill" href="${geoUrl(g.slug)}">${esc(g.city)}<span>${esc(g.distance)}</span></a>`)
    .join('\n');
  return `        <nav class="geo-links" aria-label="Региональные направления строительства">
          <p class="geo-links__label">${activeSlug ? 'Другие направления строительства' : 'Популярные направления строительства'}</p>
          <div class="geo-links__list">
${items}
          </div>
        </nav>`;
}

for (const g of geoPages) {
  const gProjects = (g.projects || []).map((s) => projects.find((p) => p.slug === s)).filter(Boolean);
  const gCases = (g.cases || []).map((s) => cases.find((c) => c.slug === s)).filter(Boolean);
  const gFaq = g.faq || [];
  const meta = {
    title: g.title,
    description: g.description,
    canonical: `${SITE}${geoUrl(g.slug)}`,
    ogimage: gProjects[0] ? photoOf(gProjects[0]) : undefined,
    scripts: []
  };
  const content = `    <section class="geo-hero">
      <div class="container geo-hero__grid">
        <div class="geo-hero__text">
          <nav class="crumbs" aria-label="Хлебные крошки">
            <ol><li><a href="/">Главная</a></li><li><a href="/kontakty.html">География</a></li><li>${esc(g.city)}</li></ol>
          </nav>
          <p class="eyebrow">${esc(g.region)} · ${esc(g.distance)}</p>
          <h1 class="geo-hero__title">${esc(g.h1)}</h1>
          <p class="geo-hero__lead">${esc(g.lead)}</p>
          <ul class="geo-hero__facts">
            <li><b>от 57 000 ₽/м²</b><span>тёплый контур с материалами</span></li>
            <li><b>от 1,5 мес.</b><span>срок по договору</span></li>
            <li><b>${esc(g.distance)}</b><span>${esc(g.route)}</span></li>
          </ul>
          <div class="geo-hero__actions">
            <a class="btn btn--ghost btn--sm" href="#zayavka" data-quiz-open>Рассчитать смету за 5 вопросов</a>
            <button class="btn btn--ghost btn--sm" type="button" data-im="max" data-lead-messenger>Написать в MAX</button>
          </div>
        </div>
        <form class="form card geo-hero__form" novalidate>
          <p class="eyebrow">Бесплатный расчёт</p>
          <h2 class="geo-hero__formtitle">Рассчитать дом ${esc(g.inCity)}</h2>
          <p class="muted" style="font-size:14.5px;margin-top:6px">Подготовим поэтапную смету в 3 комплектациях с учётом доставки до вашего участка.</p>
          <div class="stack" style="margin-top:16px">
            <div class="field">
              <label class="sr-only" for="geo-name-${g.slug}">Ваше имя</label>
              <input type="text" id="geo-name-${g.slug}" name="name" required autocomplete="name" placeholder="Имя">
              <span class="field__error" id="geo-name-${g.slug}-error">Укажите имя</span>
            </div>
            <div class="field">
              <label class="sr-only" for="geo-phone-${g.slug}">Телефон</label>
              <input type="tel" id="geo-phone-${g.slug}" name="phone" required autocomplete="tel" placeholder="+7 (___) ___-__-__">
              <span class="field__error" id="geo-phone-${g.slug}-error">Введите номер полностью</span>
            </div>
            <input type="hidden" name="project" value="Гео: ${esc(g.district)}">
            <div class="sr-only" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off" aria-label="Оставьте поле пустым"></div>
            <input type="hidden" name="consent" value="1">
            <button class="btn btn--accent btn--block" type="submit">Получить расчёт<span class="btn__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6"/></svg></span></button>
          </div>
          <p class="obj-head__formnote">Перезвоним в рабочее время 8:00–20:00. Нажимая кнопку, вы даёте <a href="/soglasie/">согласие на обработку персональных данных</a></p>
          <p class="form__error" role="alert" aria-live="assertive"></p>
          <p class="form__ok" role="status" aria-live="polite">Спасибо! Заявка принята — перезвоним в рабочее время с 8:00 до 20:00.</p>
        </form>
      </div>
    </section>

    <section class="section section--paper section--tight">
      <div class="container">
        <div class="section__head">
          <p class="eyebrow" data-num="01">Специфика направления</p>
          <h2>Как строим ${esc(g.inCity)}</h2>
        </div>
        <div class="grid grid--3">
          <article class="card">
            <h3>${esc(g.soilTitle)}</h3>
            <p style="margin-top:8px">${esc(g.soilText)}</p>
          </article>
          <article class="card">
            <h3>${esc(g.logisticsTitle)}</h3>
            <p style="margin-top:8px">${esc(g.logisticsText)}</p>
          </article>
          <article class="card">
            <h3>${esc(g.focusTitle)}</h3>
            <p style="margin-top:8px">${esc(g.focusText)}</p>
          </article>
        </div>
      </div>
    </section>

${gProjects.length ? `    <section class="section section--tight">
      <div class="container">
        <div class="section__head section__head--row">
          <div>
            <p class="eyebrow" data-num="02">Популярные проекты</p>
            <h2>Проекты домов для строительства ${esc(g.inCity)}</h2>
          </div>
          <a class="btn btn--ghost btn--sm" href="/proekty.html">Все ${projects.length} проектов →</a>
        </div>
        <div class="grid grid--3 swipe">
${gProjects.map(projectCard).join('\n')}
        </div>
      </div>
    </section>
` : ''}
${gCases.length ? `    <section class="section section--paper section--tight">
      <div class="container">
        <div class="section__head section__head--row">
          <div>
            <p class="eyebrow" data-num="03">Реальные стройки</p>
            <h2>Наши построенные объекты</h2>
          </div>
          <a class="btn btn--ghost btn--sm" href="/obekty.html">Все ${cases.length} объектов →</a>
        </div>
        <div class="grid grid--2">
${gCases.map(caseTile).join('\n')}
        </div>
      </div>
    </section>
` : ''}
${gFaq.length ? `    <section class="section section--tight">
      <div class="container container--text">
        <div class="section__head">
          <p class="eyebrow" data-num="04">Частые вопросы</p>
          <h2>Вопросы о строительстве ${esc(g.inCity)}</h2>
        </div>
        <div class="faq">
${gFaq.map((f) => `          <details class="faq__item">
            <summary>${esc(f.q)}</summary>
            <p>${esc(f.a)}</p>
          </details>`).join('\n')}
        </div>
      </div>
    </section>
` : ''}
    <section class="section section--paper section--tight">
      <div class="container">
${geoLinksBlock(g.slug)}
      </div>
    </section>

${cta}`;

  const blocks = [
    ld({
      '@context': 'https://schema.org',
      '@type': 'GeneralContractor',
      name: 'Каркас Комфорт',
      url: `${SITE}${geoUrl(g.slug)}`,
      telephone: '+7-920-171-69-69',
      areaServed: [g.city, g.district, g.region],
      priceRange: 'от 57 000 ₽/м²',
      ...(site.vk ? { sameAs: [site.vk] } : {}),
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'ул. Серебряная, 12, офис 31',
        addressLocality: 'Тверь',
        postalCode: '170100',
        addressCountry: 'RU'
      }
    }),
    breadcrumbLd([
      { name: 'Главная', url: '/' },
      { name: 'География', url: '/kontakty/' },
      { name: g.city, url: geoUrl(g.slug) }
    ]),
    ...(gFaq.length ? [ld({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: gFaq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
    })] : [])
  ];

  mkdirSync(`${OUT}/geo/${g.slug}`, { recursive: true });
  writeFileSync(`${OUT}/geo/${g.slug}/index.html`, page({ file: `geo/${g.slug}/`, meta, content, extraLd: blocks.join('\n'), bodyClass: 'page-dense' }));
  built.push({ url: geoUrl(g.slug), priority: 0.8 });
}

/* ---------- sitemap ---------- */
const today = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);
writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${built.map((b) => `  <url>
    <loc>${SITE}${b.url}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${b.priority}</priority>
  </url>`).join('\n')}
</urlset>
`);

/* ---------- фиды Яндекс Директа (YML + CSV) ---------- */
const feedInfo = buildDirectFeeds({
  projects,
  pricing,
  siteOrigin: SITE,
  outDir: OUT,
  mirrorDir: process.env.MIRROR_FEEDS === '1' ? 'docs/direct/feeds' : null,
  buildDate: today,
});

/* ---------- база знаний для ИИ-консультанта MAX (/api/ai-kb.json) ---------- */
if (!PREVIEW) {
  const aiKb = {
    generated: new Date().toISOString().slice(0, 10),
    pricing: {
      ratePerM2: pricing.ratePerM2,
      tiers: pricing.tiers,
      foundations: pricing.foundations,
      extras: pricing.extras,
      terms: pricing.terms,
    },
    projects: projects.map((p) => {
      const baseP = priceOf(p);
      const pts = (p.points || []).join('; ');
      const pkgTxt = (p.packages || []).length
        ? `${p.packages.length} комплектации: ${p.packages.map((k) => `${k.name} (${money(k.price)})`).join(', ')}`
        : `${p.price ? '' : 'от '}${money(baseP)}${p.priceNote ? ` (${p.priceNote})` : ' (тёплый контур)'}`;
      return {
        slug: p.slug,
        code: p.code,
        name: p.name,
        area: p.area,
        size: p.size,
        floors: p.floors,
        bedrooms: p.bedrooms || 0,
        terrace: Boolean(p.terrace),
        secondLight: /второй свет|двойным светом/i.test(`${p.note || ''} ${pts} ${(p.rooms || []).map((r) => r.name).join(' ')}`),
        barn: /барн/i.test(`${p.note || ''} ${pts}`),
        term: termOf(p),
        priceLabel: `${p.price && !(p.packages && p.packages.length) ? '' : 'от '}${money(baseP)}`,
        priceSummary: pkgTxt,
        highlights: pts,
      };
    }),
    cases: cases.map((c) => ({
      slug: c.slug,
      title: c.title,
      place: c.place || 'Тверская область',
      area: c.area || null,
      term: c.term || '',
    })),
    articles: articles.map((a) => ({
      slug: a.slug,
      title: a.h1 || a.title,
      tag: a.tag || '',
      summary: (a.lead || a.description || '').slice(0, 260),
    })),
  };
  mkdirSync(`${OUT}/api`, { recursive: true });
  writeFileSync(`${OUT}/api/ai-kb.json`, JSON.stringify(aiKb, null, 0), 'utf8');
}

/* ---------- MAX Mini App (/max-app/) и смарт-мост (/go-max/) ---------- */
buildMaxApp({
  projects,
  cases,
  pricing,
  site,
  siteOrigin: SITE,
  outDir: OUT,
  leadEndpoint: LEAD_ENDPOINT,
});

console.log(`${OUT}/: страниц ${built.length} (из них проектов ${projects.length}), фид Директа: ${feedInfo.count} офферов, MAX Mini App: /max-app/ + /go-max/${PREVIEW ? ` · превью для ${SITE}` : ''}, версии статики css=${V.css} js=${V.main}`);
