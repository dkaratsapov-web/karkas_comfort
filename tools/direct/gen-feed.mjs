/* Генератор товарных фидов для Яндекс Директа (YML + универсальный CSV).
 *
 * Строится из реальных данных сайта: src/data/projects.json, pricing.json, site.json.
 * Все цены на 100% совпадают со страницами /proekty/<slug>/ (требование модерации Директа).
 * Фотографии берутся из /assets/img/clean/ (без водяных знаков — требование Смарт-баннеров и ЕПК).
 *
 * Выходные файлы:
 *   - <outDir>/feeds/yandex-direct.xml  (YML-фид для Товарных РК, ЕПК, Смарт-баннеров, Динамических)
 *   - <outDir>/feeds/yandex-direct.csv  (Универсальный CSV «Другой бизнес», UTF-8 BOM)
 */

import { mkdirSync, writeFileSync, existsSync } from 'node:fs';

const xmlEsc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

const csvCell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;

function areaLabel(p) {
  return String(p.area).replace('.', ',');
}

function bedroomsWord(n) {
  if (!n) return '';
  if (n === 1) return '1 спальня';
  if (n >= 2 && n <= 4) return `${n} спальни`;
  return `${n} спален`;
}

function floorsWord(n) {
  if (n === 1) return '1 этаж';
  if (n === 1.5) return '1,5 этажа';
  return `${n} этажа`;
}

function termOf(p, pricing) {
  if (p.term) return p.term;
  const hit = (pricing.terms || []).find((t) => p.area <= t.maxArea);
  return hit ? hit.text : '2–3 месяца';
}

function priceOf(p, pricing) {
  return p.prices?.kontur ?? p.price ?? p.priceFrom ?? Math.round(p.area * pricing.ratePerM2.standart);
}

function priceTop(p, pricing) {
  return p.prices?.pod_kluch ?? Math.round(p.area * pricing.ratePerM2.pod_kluch);
}

function slugId(raw) {
  return String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function cleanText(s, maxLen = 280) {
  const flat = String(s || '').replace(/\s+/g, ' ').trim();
  if (flat.length <= maxLen) return flat;
  const cut = flat.slice(0, maxLen - 1);
  const idx = cut.lastIndexOf(' ');
  return (idx > 20 ? cut.slice(0, idx) : cut).replace(/[.,;:\-–—]+$/, '');
}

export function buildDirectOffers(projects, pricing, siteOrigin, outDir) {
  const offers = [];
  const categories = [
    { id: 1, name: 'Каркасные дома — Тёплый контур' },
    { id: 2, name: 'Каркасные дома — Под ключ и с коммуникациями' },
    { id: 3, name: 'Каркасные дома с террасой' },
  ];

  for (const p of projects) {
    const baseCode = slugId(p.slug);
    const areaStr = areaLabel(p);
    const beds = bedroomsWord(p.bedrooms);
    const fl = floorsWord(p.floors);
    const term = termOf(p, pricing);
    const pagePath = `/proekty/${p.slug}/`;
    const baseUrl = `${siteOrigin}${pagePath}`;

    // Собираем до 4 чистых фото проекта из /assets/img/clean/ (fallback -> /assets/img/photos/)
    const pictures = [];
    for (const fn of (p.viz || []).slice(0, 4)) {
      if (existsSync(`${outDir}/assets/img/clean/${fn}`)) {
        pictures.push(`${siteOrigin}/assets/img/clean/${fn}`);
      } else if (existsSync(`${outDir}/assets/img/photos/${fn}`)) {
        pictures.push(`${siteOrigin}/assets/img/photos/${fn}`);
      }
    }

    const commonParams = [
      { name: 'Площадь', unit: 'м²', value: areaStr },
      { name: 'Габариты', unit: 'м', value: p.size },
      { name: 'Этажность', value: fl },
      ...(p.bedrooms ? [{ name: 'Спален', value: String(p.bedrooms) }] : []),
      { name: 'Терраса', value: p.terrace ? 'Да' : 'Опция' },
      { name: 'Срок строительства', value: term },
      { name: 'Регион', value: 'Тверь, Тверская и Московская области' },
    ];

    // Вариант А: проекты с явным массивом packages (Ходакова, Павлинов)
    if (Array.isArray(p.packages) && p.packages.length > 0) {
      p.packages.forEach((pkg, idx) => {
        const hasTerrace = /с террас/i.test(pkg.name) || (Boolean(p.terrace) && !/без террас/i.test(pkg.name));
        const catId = hasTerrace ? 3 : 2;
        const pkgSlug = idx === 0 ? 'baza' : idx === 1 ? 'standart' : `pack-${idx + 1}`;
        const url = idx === 0 ? baseUrl : `${baseUrl}#komplektacii`;
        const fullTitle = `Каркасный дом ${areaStr} м² «${p.name}» (${pkg.name})`;
        const title = fullTitle.length <= 56
          ? fullTitle
          : cleanText(`Дом ${areaStr} м² «${p.name}» — ${pkg.name}`, 56);
        const desc = cleanText(
          `Проект «${p.name}» (${p.code}), ${p.size} м, ${fl}, ${beds}. Комплектация: ${pkg.name}. ${p.note || ''} Срок строительства ${term}. Фиксированная смета в договоре, гарантия 5 лет.`,
          300
        );
        offers.push({
          id: `${baseCode}-${pkgSlug}`,
          categoryId: catId,
          url,
          price: Math.round(pkg.price),
          name: title,
          pictures,
          description: desc,
          params: [...commonParams, { name: 'Комплектация', value: pkg.name }],
        });
      });
      continue;
    }

    // Вариант Б: проекты с двумя расчётными ступенями (без фиксированного priceNote: Кайзер, Ласточкин)
    if (!p.priceNote) {
      const pKontur = Math.round(priceOf(p, pricing));
      const pPodKluch = Math.round(priceTop(p, pricing));
      offers.push({
        id: `${baseCode}-kontur`,
        categoryId: 1,
        url: baseUrl,
        price: pKontur,
        name: cleanText(`Каркасный дом ${areaStr} м² «${p.name}» — тёплый контур`, 56),
        pictures,
        description: cleanText(
          `Проект «${p.name}» (${p.code}), ${p.size} м, ${fl}, ${beds}. Тёплый контур: каркас, кровля, утепление, окна, фасад. ${p.note || ''} Срок ${term}. Фиксированная смета в договоре, гарантия 5 лет.`,
          300
        ),
        params: [...commonParams, { name: 'Комплектация', value: 'Тёплый контур' }],
      });
      offers.push({
        id: `${baseCode}-pod-kluch`,
        categoryId: p.terrace ? 3 : 2,
        url: `${baseUrl}#pod-kluch`,
        price: pPodKluch,
        name: cleanText(`Каркасный дом ${areaStr} м² «${p.name}» — под ключ`, 56),
        pictures,
        description: cleanText(
          `Проект «${p.name}» (${p.code}), ${p.size} м, ${fl}, ${beds}. Под ключ: коммуникации и чистовая отделка. ${p.note || ''} Срок ${term}. Оплата по этапам, гарантия 5 лет.`,
          300
        ),
        params: [...commonParams, { name: 'Комплектация', value: 'Под ключ' }],
      });
      continue;
    }

    // Вариант В: проекты с фиксированной ценой по договору/смете (Колесниково, Заволжский, Гришкино, Олбово)
    const sum = Math.round(priceOf(p, pricing));
    const catId = p.terrace ? 3 : 2;
    const title = cleanText(`Каркасный дом ${areaStr} м² «${p.name}»${beds ? ` · ${beds}` : ''}`, 56);
    const desc = cleanText(
      `Проект «${p.name}» (${p.code}), ${p.size} м, ${fl}, ${beds}. ${p.note || ''} (${p.priceNote}). Срок строительства ${term}. Фиксированная смета в договоре, оплата по этапам, гарантия 5 лет.`,
      300
    );
    offers.push({
      id: baseCode,
      categoryId: catId,
      url: baseUrl,
      price: sum,
      name: title,
      pictures,
      description: desc,
      params: [...commonParams, { name: 'Комплектация', value: p.priceNote }],
    });
  }

  return { categories, offers };
}

export function buildDirectFeeds({ projects, pricing, siteOrigin, outDir, mirrorDir = null, buildDate = null }) {
  const now = buildDate ? `${buildDate} 12:00` : new Date().toISOString().slice(0, 16).replace('T', ' ');
  const { categories, offers } = buildDirectOffers(projects, pricing, siteOrigin, outDir);

  const salesNotes = 'Смета в договоре, оплата по этапам, гарантия 5 лет'; // 50 зн. (строгий лимит YML <= 50)

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<yml_catalog date="${xmlEsc(now)}">
  <shop>
    <name>Каркас Комфорт</name>
    <company>ООО «Каркас Комфорт»</company>
    <url>${xmlEsc(siteOrigin)}/</url>
    <currencies>
      <currency id="RUB" rate="1"/>
    </currencies>
    <categories>
${categories.map((c) => `      <category id="${c.id}">${xmlEsc(c.name)}</category>`).join('\n')}
    </categories>
    <offers>
${offers.map((o) => `      <offer id="${xmlEsc(o.id)}" available="true">
        <name>${xmlEsc(o.name)}</name>
        <url>${xmlEsc(o.url)}</url>
        <price>${o.price}</price>
        <currencyId>RUB</currencyId>
        <categoryId>${o.categoryId}</categoryId>
        <vendor>Каркас Комфорт</vendor>
${o.pictures.map((pic) => `        <picture>${xmlEsc(pic)}</picture>`).join('\n')}
        <description>${xmlEsc(o.description)}</description>
        <sales_notes>${xmlEsc(salesNotes)}</sales_notes>
        <manufacturer_warranty>true</manufacturer_warranty>
${o.params.map((pr) => `        <param name="${xmlEsc(pr.name)}"${pr.unit ? ` unit="${xmlEsc(pr.unit)}"` : ''}>${xmlEsc(pr.value)}</param>`).join('\n')}
      </offer>`).join('\n')}
    </offers>
  </shop>
</yml_catalog>
`;

  const csvRows = [
    ['ID', 'URL', 'Image', 'Title', 'Description', 'Price', 'Currency'].join(';'),
    ...offers.map((o) => [
      csvCell(o.id),
      csvCell(o.url),
      csvCell(o.pictures[0] || ''),
      csvCell(o.name),
      csvCell(o.description),
      o.price,
      'RUB',
    ].join(';')),
  ];
  const csv = '\uFEFF' + csvRows.join('\n') + '\n';

  const feedDir = `${outDir}/feeds`;
  mkdirSync(feedDir, { recursive: true });
  writeFileSync(`${feedDir}/yandex-direct.xml`, xml, 'utf8');
  writeFileSync(`${feedDir}/yandex-direct.csv`, csv, 'utf8');

  if (mirrorDir) {
    mkdirSync(mirrorDir, { recursive: true });
    writeFileSync(`${mirrorDir}/yandex-direct.xml`, xml, 'utf8');
    writeFileSync(`${mirrorDir}/yandex-direct.csv`, csv, 'utf8');
  }

  return { count: offers.length, categories: categories.length, xmlPath: `${feedDir}/yandex-direct.xml`, csvPath: `${feedDir}/yandex-direct.csv` };
}
