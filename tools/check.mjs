/* Проверка собранного сайта в headless-браузере.
   Запуск: npm run serve  (в одном окне), затем в другом:
           BASE=http://localhost:8080 npm run check
   Нужен Playwright: npx playwright install chromium
   (свой путь к пакету можно передать через PW_MODULE, к браузеру — через PW_CHROME).
   Проверка отправки заявки пройдёт только там, где работает PHP. */
const { chromium } = await import(process.env.PW_MODULE || 'playwright');
const B = process.env.BASE || 'http://127.0.0.1:8080';
const { readFileSync } = await import('node:fs');
const PROJECTS = JSON.parse(readFileSync('src/data/projects.json', 'utf8'));
const N = PROJECTS.length;                                   /* сколько проектов в данных */
/* Проверки идут по тому, что лежит в данных: каталог меняется, сценарии — нет. */
const FIRST = PROJECTS[0];
const b = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
/* Проверяем свой сайт, а не доступность чужих. Запросы наружу
   (счётчик) гасим: страница иначе ждёт сеть, прогон растягивается
   с трёх минут до двадцати пяти, а результат начинает зависеть от
   того, отвечает ли сегодня чужой сервер. */
const ownOnly = async (page) => {
  await page.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname;
    return (host === '127.0.0.1' || host === 'localhost')
      ? route.continue()
      : route.abort();
  });
  /* окно о cookie закрыто заранее, как у вернувшегося посетителя:
     иначе оно лежит поверх низа страницы, перехватывает нажатия и
     считается наложением. Само окно проверяет отдельный сценарий. */
  await page.addInitScript(() => { try { localStorage.setItem('kk-cookie-v2', 'necessary'); } catch (e) { /* без хранилища */ } });
  return page;
};

const out = [];
const ok = (n, c) => out.push(`${c ? '✓' : '✗ ПРОВАЛ'} ${n}`);
const errs = [];

/* Есть ли на сервере PHP: статика отвечает на POST 404 или 405,
   рабочий обработчик — 200 или 400 (данные не прошли валидацию). */
const probe = await b.newContext();
const probeStatus = (await probe.request.post(`${B}/api/lead.php`, { data: {} })).status();
await probe.close();
const hasPhp = [200, 400, 429, 502].includes(probeStatus);
if (!hasPhp) out.push(`· PHP на сервере не отвечает (${probeStatus}) — отправка заявки проверяется в демо-режиме`);

/* 1. Каталог: карточки есть в HTML, фильтры работают и попадают в адрес */
let p = await ownOnly(await b.newPage({ viewport: { width: 1280, height: 900 } }));
p.on('pageerror', (e) => errs.push(e.message));
const catalogHtml = await (await p.request.get(`${B}/proekty/`)).text();
ok('каталог отдаётся сервером со всеми карточками (без JS)', (catalogHtml.split('class="project"').length - 1) === N);
await p.goto(`${B}/proekty/`, { waitUntil: 'networkidle' });
ok(`каталог отрисован (${N} карточек)`, (await p.$$('#catalog-list .project:not([hidden])')).length === N);

/* 2. Страница проекта — отдельный статический адрес с разметкой товара */
const projHtml = await (await p.request.get(`${B}/proekty/${FIRST.slug}/`)).text();
const projNoJs = projHtml.replace(/<script[\s\S]*?<\/script>/g, '');
ok('страница проекта существует отдельным адресом', projNoJs.includes(FIRST.size));
ok('цена и характеристики есть в HTML без скриптов', /₽/.test(projNoJs) && /Полутораэтажный|Двухэтажный|Одноэтажный/.test(projNoJs));
ok('разметка Product + Offer', /"@type":"Product"/.test(projHtml) && /"@type":"Offer"/.test(projHtml));
ok('хлебные крошки в разметке', /"@type":"BreadcrumbList"/.test(projHtml));
ok('свой canonical у страницы проекта', projHtml.includes(`/proekty/${FIRST.slug}/"`));
await p.goto(`${B}/proekty/${FIRST.slug}/`, { waitUntil: 'networkidle' });
ok('характеристики проекта заполнены', (await p.$$('.spec-card__grid > div')).length >= 8);
ok('похожие проекты подобраны', (await p.$$('.grid--3 .project')).length === Math.min(3, N - 1));
await p.click('a[href="#zayavka"][data-project]');
await p.waitForSelector('#lead-modal:not([hidden])');
ok('кнопка проекта открывает окно заявки', await p.isVisible('#lead-modal .modal__card'));
ok('в форму подставлен код проекта', (await p.inputValue('#lead-modal [data-modal-project-input]')).includes(FIRST.code));
await p.keyboard.press('Escape');
await p.waitForTimeout(500);

/* 2б. Вкладки комплектаций: переключаются, и кадры внутри действительно грузятся.
   Закрытые панели браузер не рисует, поэтому визуальная проверка их не видит —
   поломанный файл фасада нашёлся бы только здесь. */
const TABBED = PROJECTS.find((x) => (x.packages || []).filter((k) => (k.drawings || []).length).length > 1);
if (TABBED) {
  await p.goto(`${B}/proekty/${TABBED.slug}/`, { waitUntil: 'networkidle' });
  const tabs = await p.$$('#chertezhi [role="tab"]');
  ok('у проекта с несколькими комплектациями есть вкладки', tabs.length > 1);
  let switched = true, loaded = true;
  for (let i = 0; i < tabs.length; i++) {
    await tabs[i].click();
    await p.waitForTimeout(700);
    const open = await p.$$eval('#chertezhi .tabs__panel', (ps) => ps.map((x) => x.classList.contains('is-active')));
    if (open.filter(Boolean).length !== 1 || !open[i]) switched = false;
    const bad = await p.$$eval('#chertezhi .tabs__panel.is-active img',
      (imgs) => imgs.filter((im) => !im.complete || im.naturalWidth === 0).map((im) => im.currentSrc || im.src));
    if (bad.length) { loaded = false; errs.push(`не загрузились кадры вкладки: ${bad.join(', ')}`); }
  }
  ok('вкладка открывает только свою комплектацию', switched);
  ok('кадры во всех вкладках загружаются', loaded);
}

/* 2в. Квиз расчёта: проходит до конца, считает и кладёт итог в заявку.
   Считается тем же прайсом, что и каталог, поэтому сверяем результат
   с формулой, а не с записанным числом: цифры в pricing.json меняются. */
await p.goto(`${B}/`, { waitUntil: 'networkidle' });
await p.setViewportSize({ width: 1440, height: 900 });
await p.click('[data-quiz-open]');
await p.waitForSelector('#quiz:not([hidden])');
ok('кнопка на десктопе открывает квиз', await p.isVisible('#quiz .quiz__card'));
await p.fill('#quiz-area-num', '150');
await p.click('[data-quiz-next]');
await p.click('.quiz__step[data-step="1"] input[value="2"]');
await p.click('[data-quiz-next]');
await p.click('.quiz__step[data-step="2"] input[value="pod_kluch"]');
await p.click('[data-quiz-next]');
await p.click('.quiz__step[data-step="3"] input[value="plita"]');
await p.click('[data-quiz-next]');
await p.click('[data-quiz-next]');
await p.waitForSelector('[data-quiz-result]:not([hidden])');
ok('после пяти шагов показан расчёт', await p.isVisible('[data-quiz-sum], .quiz__sum'));

const PRICING = JSON.parse(readFileSync('src/data/pricing.json', 'utf8'));
const floor2 = PRICING.floors.find((f) => f.id === '2');
const plita = PRICING.foundations.find((f) => f.id === 'plita');
const expect = 150 * PRICING.ratePerM2.pod_kluch * floor2.factor + (150 / 2) * plita.perM2;
const shown = (await p.textContent('.quiz__sum')).replace(/[^\d—-]/g, '');
const [low, high] = shown.split(/[—-]/).map(Number);
const near = (a, b) => Math.abs(a - b) <= 2000;
ok('расчёт совпадает с прайсом из данных',
  near(low, Math.round(expect * (1 - PRICING.spread) / 1000) * 1000)
  && near(high, Math.round(expect * (1 + PRICING.spread) / 1000) * 1000));
ok('итог расчёта уходит в заявку текстом',
  (await p.inputValue('[data-quiz-summary]')).includes('150 м²'));
ok('этапы оплаты разбиты по комплектации', (await p.$$('#quiz .quiz__stage')).length >= 4);
await p.keyboard.press('Escape');
await p.waitForTimeout(500);

/* 3. Старый адрес карточки ведёт на новый */
const oldPage = await (await p.request.get(`${B}/proekt.html?id=${FIRST.slug}`)).text();
ok('старый адрес карточки не индексируется и ведёт в каталог', /noindex/.test(oldPage) && /proekty/.test(oldPage));

/* 4. Формы: валидация и доступность ошибок */
await p.goto(`${B}/`, { waitUntil: 'networkidle' });
await p.$eval('#zayavka', (el) => el.scrollIntoView());
await p.click('#zayavka button[type="submit"]');
ok('пустая форма не отправляется', await p.isVisible('#zayavka .field--error'));
ok('ошибка объявлена ассистивным технологиям', (await p.$$('#zayavka [aria-invalid="true"]')).length > 0);
ok('пользователю показан текст ошибки', (await p.textContent('#zayavka .form__error')).trim().length > 0);
await p.fill('#cta-name', 'Иван');
await p.fill('#cta-phone', '9201716969');
const phone = await p.inputValue('#cta-phone');
ok(`маска телефона (${phone})`, phone === '+7 (920) 171-69-69');
await p.click('#zayavka button[type="submit"]');
ok('без согласия заявка не уходит и объяснено почему', /согласие/i.test(await p.textContent('#zayavka .form__error')));
await p.check('#zayavka input[name="consent"]');
await p.click('#zayavka button[type="submit"]');
/* На боевом хостинге ожидаем подтверждение; там, где почта и интеграции
   не настроены (локальная проверка, демо), сервер честно отвечает отказом —
   важно, что пользователь в любом случае видит однозначный результат.

   Ждём сам ответ, а не отрезок времени: после удачной отправки страница
   через 400 мс уходит на «Спасибо», и проверка с паузой ровно в 400 мс
   то видела подтверждение, то читала уже пустую страницу. */
const answer = await Promise.race([
  p.waitForSelector('#zayavka .form__ok', { state: 'visible', timeout: 5000 }).then(() => 'ok'),
  p.waitForSelector('#zayavka .form__error', { state: 'visible', timeout: 5000 }).then(() => 'error'),
]).catch(() => '');
ok('после отправки пользователь видит однозначный результат', answer === 'ok' || answer === 'error');
await p.close();

/* 4б. Окно о cookie и мгновенный старт метрик: при первом визите
   окно показано, Метрика и пиксель Авито сразу схватывают визит без
   клика; выбор «Только необходимые» запоминается и отключает счётчики. */
{
  const fresh = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await fresh.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname;
    return (host === '127.0.0.1' || host === 'localhost') ? route.continue() : route.abort();
  });
  await fresh.goto(`${B}/`, { waitUntil: 'networkidle' });
  ok('при первом визите показано окно о cookie', await fresh.isVisible('.cookiebar'));
  ok('Метрика и пиксель Авито запускаются сразу с первых секунд визита', await fresh.evaluate(() => {
    const selector = 'script#apxl-code[src="https://ac.avito.ru/tag.js"]';
    return Boolean(window.kkMetrikaOn) && document.querySelectorAll(selector).length === 1;
  }));
  await fresh.click('.cookiebar__no');
  await fresh.waitForTimeout(400);
  await fresh.reload({ waitUntil: 'networkidle' });
  ok('выбор «Только необходимые» запоминается и отключает счётчики', !(await fresh.isVisible('.cookiebar')) && await fresh.evaluate(() => !window.kkMetrikaOn && !document.getElementById('apxl-code')));
  ok('документы о данных доступны из подвала', await fresh.evaluate(() => ['/politika/', '/soglasie/', '/cookie/'].every((u) => document.querySelector(`.footer a[href="${u}"]`))));
  await fresh.goto(`${B}/cookie/`, { waitUntil: 'networkidle' });
  await fresh.click('[data-cookie-reset]');
  await fresh.click('.cookiebar__ok');
  ok('после повторного согласия пиксель Авито и Метрика работают без дублей', await fresh.evaluate(() => {
    const selector = 'script#apxl-code[src="https://ac.avito.ru/tag.js"]';
    if (!window.kkMetrikaOn || document.querySelectorAll(selector).length !== 1) return false;
    window.kkAvito();
    return document.querySelectorAll(selector).length === 1;
  }));
  await fresh.goto(`${B}/proekty/grishkino/?utm_source=avito_ads&utm_medium=cpc&utm_campaign=101&utm_term=202&utm_content=303`, { waitUntil: 'networkidle' });
  ok('Счётчик Авито шлёт reachGoal (project_view) и сохраняет UTM Avito Ads', await fresh.evaluate(() => {
    const q = (window._apxl && window._apxl.q) || [];
    const hasView = q.some((row) => row && row[0] && row[0].type === 'reachGoal' && row[0].goalName === 'project_view' && row[0].counterId === 5460529);
    let src = null;
    try { src = JSON.parse(sessionStorage.getItem('kk-source') || 'null'); } catch {}
    return hasView && src && src.utm_source === 'avito_ads' && src.utm_campaign === '101' && src.utm_term === '202' && src.utm_content === '303';
  }));
  await fresh.click('.calcdock[data-quiz-open]');
  await fresh.waitForTimeout(200);
  await fresh.click('[data-quiz-next]');
  ok('квиз отправляет в Счётчик Авито цели quiz_open и quiz_start', await fresh.evaluate(() => {
    const q = (window._apxl && window._apxl.q) || [];
    const goals = q.map((row) => row && row[0] && row[0].type === 'reachGoal' ? row[0].goalName : '');
    return goals.includes('quiz_open') && goals.includes('quiz_start');
  }));
  await fresh.close();
}

/* 5. Мобильная версия */
p = await ownOnly(await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${B}/`, { waitUntil: 'networkidle' });
ok('нет горизонтальной прокрутки на 390px',
  await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
ok('цена, срок и гарантия видны на первом экране',
  await p.evaluate(() => [...document.querySelectorAll('.hero__fact')].filter((el) => el.getBoundingClientRect().bottom <= innerHeight).length >= 3));
ok('панель действий не перекрывает контент',
  await p.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom) >= document.querySelector('.actionbar').getBoundingClientRect().height - 1));
await p.click('.burger');
ok('мобильное меню открывается', await p.isVisible('.mobile-nav.is-open a[href="/proekty/"]'));
/* меню видно — этого мало: однажды оно открывалось, а нажатия уходили
   на страницу под ним. Проверяем, что сверху под пальцем именно пункт. */
await p.waitForTimeout(700);
const blocked = await p.evaluate(() => [...document.querySelectorAll('.mobile-nav.is-open a')].filter((a) => {
  const r = a.getBoundingClientRect();
  if (!r.width || r.bottom > innerHeight) return false;
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !(hit && (hit === a || a.contains(hit)));
}).map((a) => a.textContent.trim()));
/* логотипы не перепутаны: в тёмной капсуле шапки — светлый вариант,
   в светлом меню — тёмный. Однажды правка меню поменяла логотип шапки,
   и от него на тёмном осталось одно «КОМФОРТ». */
ok('логотип шапки — для тёмного фона, логотип меню — для светлого', await p.evaluate(() =>
  /on-dark/.test(document.querySelector('.header .logo img').getAttribute('src'))
  && !/on-dark/.test(document.querySelector('.mobile-nav__bar img').getAttribute('src'))));
ok(`пункты мобильного меню нажимаются${blocked.length ? ` (перекрыты: ${blocked.join(', ')})` : ''}`, blocked.length === 0);
ok('фон под открытым меню не прокручивается', await p.evaluate(() => document.body.classList.contains('is-locked')));
await p.keyboard.press('Escape');
await p.waitForTimeout(200);
ok('меню закрывается по Escape', !(await p.isVisible('.mobile-nav.is-open')));
await p.evaluate(() => document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-visible')));
await p.screenshot({ path: 'mob-top.png' });
await p.goto(`${B}/proekty/`, { waitUntil: 'networkidle' });
await p.screenshot({ path: 'mob-catalog.png' });
await p.close();

/* 5а. Лента роликов: по клику встаёт плеер, он занимает всю рамку,
   и файл правда отдаётся. Браузер проверки собран без H.264, поэтому
   играть ролик он не станет — смотрим не картинку, а то, что ломалось
   на самом деле: размер и место плеера, адрес файла и ответ сервера.
   Так ловится и потерянный файл, и путь, не переписанный под подпапку
   демо, и плеер, уехавший под обрез рамки (слышно звук, видно постер). */
p = await ownOnly(await b.newPage({ viewport: { width: 1280, height: 900 } }));
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${B}/`, { waitUntil: 'networkidle' });
const sources = await p.$$eval('.reel__frame', (els) => els.map((e) => e.dataset.video).filter(Boolean));
if (sources.length) {
  /* кнопка воспроизведения не убегает из-под курсора. Меряем смещение
     значка относительно своей рамки: сама страница при наведении
     подкручивается, и абсолютные координаты сравнивать нельзя. */
  const iconShift = async () => p.evaluate(() => {
    const icon = document.querySelector('.reel__play').getBoundingClientRect();
    const frame = document.querySelector('.reel__frame').getBoundingClientRect();
    return { x: icon.x - frame.x, y: icon.y - frame.y };
  });
  const before = await iconShift();
  await p.hover('.reel__frame');
  await p.waitForTimeout(600);
  const after = await iconShift();
  ok('кнопка воспроизведения не уезжает под курсором',
    Math.abs(before.x - after.x) < 2 && Math.abs(before.y - after.y) < 2);

  await p.click('.reel__frame');
  await p.waitForTimeout(400);
  const fit = await p.evaluate(() => {
    const v = document.querySelector('.reel__card video');
    if (!v) return null;
    const box = v.getBoundingClientRect();
    const frame = v.closest('.reel__frame').getBoundingClientRect();
    const seen = document.elementFromPoint(frame.x + frame.width / 2, frame.y + frame.height / 2);
    return {
      src: v.src,
      covers: box.width > frame.width - 2 && box.height > frame.height - 2,
      onTop: seen === v || v.contains(seen)
    };
  });
  ok('клик по ленте роликов ставит плеер', !!(fit && fit.src));
  ok('плеер занимает всю рамку и ничем не перекрыт', !!(fit && fit.covers && fit.onTop));

  const badVideos = [];
  for (const u of sources) {
    const r = await p.request.fetch(new URL(u, B).href, { method: 'head' });
    const type = r.headers()['content-type'] || '';
    if (r.status() !== 200 || !type.includes('video/')) badVideos.push(`${u} → ${r.status()} ${type}`);
  }
  ok(`файлы роликов отдаются (${sources.length} шт.)`, badVideos.length === 0);
  if (badVideos.length) out.push(`  ${badVideos.join('\n  ')}`);
}
await p.close();

/* 6. Все страницы: битые ссылки, разметка, шрифты */
p = await ownOnly(await b.newPage({ viewport: { width: 1280, height: 900 } }));
p.on('pageerror', (e) => errs.push(e.message));
const pages = ['', 'proekty/', 'obekty/', 'uslugi/', 'o-kompanii/', 'kontakty/', 'politika/', '404.html', `proekty/${PROJECTS[PROJECTS.length - 1].slug}/`];
const missing = [];
for (const page of pages) {
  const resp = await p.goto(`${B}/${page}`, { waitUntil: 'networkidle' });
  if (!resp.ok() && page !== '404.html') missing.push(`${page} → ${resp.status()}`);
  const links = await p.$$eval('a[href^="/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  for (const l of links) {
    const r = await p.request.get(`${B}${l}`.split('?')[0].split('#')[0]);
    if (!r.ok()) missing.push(`${page}: ссылка ${l} → ${r.status()}`);
  }
}
ok('все страницы и внутренние ссылки открываются' + (missing.length ? ': ' + missing.join(', ') : ''), missing.length === 0);

const sitemap = await (await p.request.get(`${B}/sitemap.xml`)).text();
const inMap = PROJECTS.filter((x) => sitemap.includes(`/proekty/${x.slug}/`)).length;
ok(`в sitemap есть страницы проектов (${inMap} шт.)`, inMap === N);

await p.goto(`${B}/`, { waitUntil: 'networkidle' });
ok('шрифты подгружены', await p.evaluate(() => document.fonts.check('16px Onest')));
ok('на семейство приходится по одному файлу шрифта',
  await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.woff2')).length <= 1));

/* 7. Заявка реально уходит на сервер (только там, где есть PHP) */
if (hasPhp) {
  const req = p.waitForResponse((r) => r.url().includes('/api/lead.php'), { timeout: 15000 });
  await p.goto(`${B}/kontakty/`, { waitUntil: 'networkidle' });
  await p.fill('#k-name', 'Пётр');
  await p.fill('#k-phone', '9201716969');
  await p.check('form.form input[name="consent"]');
  await p.click('form.form button[type="submit"]');
  const resp = await req;
  const json = await resp.json().catch(() => ({}));

  if (resp.status() === 200) {
    /* После успешной отправки человек уходит на страницу «Спасибо»:
       по ней Метрика считает заявки. Поэтому успех проверяем по
       переходу, а не по сообщению на прежней странице — её уже нет. */
    const went = await p.waitForURL(/\/spasibo\//, { timeout: 5000 }).then(() => true).catch(() => false);
    const back = new URL(p.url()).searchParams.get('from') || '';
    ok(`форма отправляет заявку на /api/lead.php (ok=${json.ok})`, json.ok === true && went);
    ok('после отправки открывается «Спасибо» с адресом возврата', went && back.startsWith('/kontakty'));
  } else {
    await p.waitForTimeout(300);
    const shownErr = await p.isVisible('form.form .form__error');
    const shownOk = await p.isVisible('form.form .form__ok');
    ok(`сервер отказал (${resp.status()}) и отказ показан пользователю`, shownErr && !shownOk);
  }
}
ok('в каждой форме есть скрытая ловушка для ботов', await p.evaluate(() =>
  [...document.querySelectorAll('form.form')].every((f) => f.querySelectorAll('input[name="website"]').length === 1)));
ok('нет JS-ошибок' + (errs.length ? ': ' + errs.join(' | ') : ''), errs.length === 0);

await b.close();
console.log(out.join('\n'));
const failed = out.filter((l) => l.startsWith('✗')).length;
console.log(failed ? `\nНе прошло проверок: ${failed}` : `\nВсе проверки пройдены: ${out.filter((l) => l.startsWith('✓')).length}`);
process.exit(failed ? 1 : 0);
