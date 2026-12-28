<?php
/*  ИИ-консультант «Каркас Комфорт» для MAX Mini App (/api/max-ai.php) и бота MAX (max-bot.php).
 *
 *  Архитектура:
 *  1. Автоматически читает базу знаний api/ai-kb.json, которая пересобирается при каждой
 *     сборке сайта из src/data/projects.json, cases.json, pricing.json и 40 статей.
 *  2. Поддерживает два облачных режима (настраиваются в админке «Настройки → ИИ-консультант»):
 *     - openai: любой OpenAI-совместимый API (рекомендуем ProxyAPI.ru / VseGPT.ru / DeepSeek /
 *       OpenRouter — модели deepseek-chat, gpt-4o-mini, qwen-2.5-72b; стабильно с РФ-VPS);
 *     - yandex: YandexGPT Foundation Models (100% РФ / 152-ФЗ, api_key + folder_id).
 *  3. Если API-ключ ещё не задан или провайдер временно недоступен — мгновенно отвечает
 *     встроенный инженерный движок по реальным данным сайта (калькулятор, проекты, пирог,
 *     этапы оплаты, эскроу ДОМ.РФ, контакты) без выдумок.
 */

declare(strict_types=1);

function ai_kb_load(): array
{
    $file = __DIR__ . '/ai-kb.json';
    if (!is_file($file)) return [];
    $data = json_decode((string) file_get_contents($file), true);
    return is_array($data) ? $data : [];
}

function ai_norm(string $s): string
{
    $s = mb_strtolower($s, 'UTF-8');
    $s = str_replace('ё', 'е', $s);
    return preg_replace('/[^\p{L}\p{N}\s]+/u', ' ', $s) ?? $s;
}

function ai_money(int|float $n): string
{
    return number_format((float) round($n), 0, ',', ' ') . ' ₽';
}

/* Мини-RAG: отбираем до 4 наиболее релевантных статей сайта под вопрос клиента,
   чтобы нейросеть опиралась на реальные инженерные тексты компании, а не фантазировала. */
function ai_pick_articles(string $question, array $articles, int $limit = 3): array
{
    if (!$articles) return [];
    $qWords = array_values(array_filter(
        preg_split('/\s+/u', trim(ai_norm($question))) ?: [],
        static fn(string $w): bool => mb_strlen($w, 'UTF-8') >= 4
    ));
    if (!$qWords) return [];

    $scored = [];
    foreach ($articles as $a) {
        $hay = ai_norm(($a['title'] ?? '') . ' ' . ($a['tag'] ?? '') . ' ' . ($a['summary'] ?? ''));
        $score = 0;
        foreach ($qWords as $w) {
            $stem = mb_substr($w, 0, min(6, mb_strlen($w, 'UTF-8')), 'UTF-8');
            if ($stem !== '' && mb_strpos($hay, $stem, 0, 'UTF-8') !== false) {
                $score += mb_strpos(ai_norm((string) ($a['title'] ?? '')), $stem, 0, 'UTF-8') !== false ? 3 : 1;
            }
        }
        if ($score > 0) $scored[] = ['score' => $score, 'art' => $a];
    }
    usort($scored, static fn($x, $y) => $y['score'] <=> $x['score']);
    return array_map(static fn($x) => $x['art'], array_slice($scored, 0, $limit));
}

/* Определяем проекты, релевантные вопросу или ответу, чтобы показать в Mini App кликабельные чипы. */
function ai_detect_projects(string $text, array $projects, int $limit = 3): array
{
    $norm = ai_norm($text);
    $found = [];
    foreach ($projects as $p) {
        $name = ai_norm((string) ($p['name'] ?? ''));
        $code = ai_norm((string) ($p['code'] ?? ''));
        if (($name !== '' && mb_strpos($norm, $name, 0, 'UTF-8') !== false)
            || ($code !== '' && mb_strpos($norm, $code, 0, 'UTF-8') !== false)) {
            $found[$p['slug']] = [
                'slug'  => $p['slug'],
                'name'  => $p['name'],
                'area'  => $p['area'],
                'price' => $p['priceLabel'] ?? '',
            ];
        }
    }
    if ($found) return array_slice(array_values($found), 0, $limit);

    // Если указана площадь (например «100 м2» или «на 120 квадратов») — подбираем ближайшие проекты
    if (preg_match('/\b(5\d|6\d|7\d|8\d|9\d|1\d\d|2\d\d)\s*(м2|м²|кв|квадрат)/u', $norm, $m)) {
        $target = (int) $m[1];
        $sorted = $projects;
        usort($sorted, static fn($a, $b) => abs((float) $a['area'] - $target) <=> abs((float) $b['area'] - $target));
        foreach (array_slice($sorted, 0, 2) as $p) {
            $found[$p['slug']] = [
                'slug'  => $p['slug'],
                'name'  => $p['name'],
                'area'  => $p['area'],
                'price' => $p['priceLabel'] ?? '',
            ];
        }
        return array_values($found);
    }

    // Если спрашивают про 3 спальни / 4 спальни / второй свет / барнхаус / террасу
    if (preg_match('/спальн|проект|подбер|подобрат|вариант|дом\s+до|барн|второй\s+свет/u', $norm)) {
        $wantBeds = 0;
        if (preg_match('/(\d)\s*спал/u', $norm, $mb)) $wantBeds = (int) $mb[1];
        $wantLight = (bool) preg_match('/второй\s+свет|двойн/u', $norm);
        $wantBarn  = (bool) preg_match('/барн/u', $norm);
        $picked = [];
        foreach ($projects as $p) {
            $ok = true;
            if ($wantBeds > 0 && (int) ($p['bedrooms'] ?? 0) !== $wantBeds) $ok = false;
            if ($wantLight && empty($p['secondLight'])) $ok = false;
            if ($wantBarn && empty($p['barn'])) $ok = false;
            if ($ok) $picked[] = $p;
        }
        if (!$picked) $picked = array_slice($projects, 0, 3);
        foreach (array_slice($picked, 0, $limit) as $p) {
            $found[$p['slug']] = [
                'slug'  => $p['slug'],
                'name'  => $p['name'],
                'area'  => $p['area'],
                'price' => $p['priceLabel'] ?? '',
            ];
        }
        return array_values($found);
    }

    return [];
}

function ai_build_system_prompt(array $kb, string $question, string $customPrompt = ''): string
{
    $projectsText = '';
    foreach (($kb['projects'] ?? []) as $p) {
        $projectsText .= sprintf(
            "- %s (%s): %s м², %s м, %d спальн., %s, срок %s. %s\n",
            $p['name'], $p['code'], $p['area'], $p['size'], (int) $p['bedrooms'],
            $p['priceSummary'] ?? '', $p['term'] ?? '', $p['highlights'] ?? ''
        );
    }

    $pricing = $kb['pricing'] ?? [];
    $rates = $pricing['ratePerM2'] ?? ['standart' => 57000, 'komfort' => 68000, 'pod_kluch' => 80000];
    $relArts = ai_pick_articles($question, $kb['articles'] ?? [], 3);
    $artsText = '';
    foreach ($relArts as $a) {
        $artsText .= "- {$a['title']}: {$a['summary']}\n";
    }

    $prompt = <<<PROMPT
Ты — опытный инженер-консультант строительной компании «Каркас Комфорт» (ООО «Каркас Комфорт», ИНН 6950240202, Тверь, ул. Серебряная, 12; ежедневно 08:00–20:00, тел. 8 (920) 171-69-69).
Регион работы: Тверь, Тверская область и север Московской области (Клин, Дмитров, Дубна, Солнечногорск).

ТВОЙ СТИЛЬ И ЖЁСТКИЕ ПРАВИЛА:
1. Отвечай на русском языке, спокойно, конкретно, как практик на стройке — без канцелярита, без воды и без штампов («индивидуальный подход», «команда профессионалов»).
2. Короткий, удобный для телефона ответ: 4–9 строк, списки с буллитами, реальные цифры.
3. НИКОГДА не выдумывай цены, площади, скидки, адреса, отзывы или ставки ипотеки «от X %» (закон ФЗ-38 о рекламе запрещает называть процент без банка и ПСК). Про ипотеку говори честно: компания аккредитована на строим.дом.рф (ID 4155, эскроу Банк ДОМ.РФ) и работает на Домклик, точные условия и ставку подбирает банк.
4. НЕ упоминай «бани и хозпостройки» и НЕ давай ссылок на Telegram (его нет в публичных каналах).
5. Всегда мягко подводи к следующему удобному шагу: открыть конкретный проект, посчитать в калькуляторе, записаться на живой просмотр стройки в выходные или оставить заявку на точную смету.

АКТУАЛЬНЫЕ СТАВКИ КАЛЬКУЛЯТОРА:
- Тёплый контур (каркас из сухой доски, утепление, фасад, кровля, окна, дверь): от {$rates['standart']} ₽/м².
- Вайт бокс (плюс электрика, отопление, вода/канализация, черновая отделка): от {$rates['komfort']} ₽/м².
- Под ключ с чистовой отделкой: от {$rates['pod_kluch']} ₽/м².
- Сроки сборки: до 90 м² — 1,5–2 мес., 90–150 м² — 2–3 мес., от 150 м² — 3–4 мес.
- Оплата поэтапная по договору (5–6 этапов: фундамент 10–16%, каркас 21–34%, кровля 14–22%, контур 17–28%, сети 19–24%, отделка 19%), без предоплаты за весь дом. Гарантия 5 лет.
- Типовой конструктив ПМЖ (на примере Гришкино/Олбово): ж/б сваи, каркас 45×145 мм, перекрытия и стропила 45×195 мм, утепление стен 145–150 мм, пола и кровли 195–200 мм, пол: фанера 20 мм + ЭППС 30 мм + ЦП-стяжка 70 мм + сетка от грызунов 6×6.

НАШИ 8 ТИПОВЫХ ПРОЕКТОВ:
{$projectsText}
ПОСТРОЕННЫЕ ОБЪЕКТЫ: 11 реальных объектов в Твери и Тверской области (Заволжский р-н, СНТ Курово, Неготино, Олбово, Гришкино, Удомля, Поддубье, Чуприяновка и др.), можно записаться на просмотр живой стройки в субботу или воскресенье.
PROMPT;

    if ($artsText !== '') {
        $prompt .= "\nРЕЛЕВАНТНЫЕ ФАКТЫ ИЗ НАШИХ ИНЖЕНЕРНЫХ СТАТЕЙ:\n" . $artsText;
    }
    if ($customPrompt !== '') {
        $prompt .= "\nДОПОЛНИТЕЛЬНЫЕ УКАЗАНИЯ ВЛАДЕЛЬЦА:\n" . $customPrompt;
    }
    return $prompt;
}

/* Вызов OpenAI-совместимого API (ProxyAPI.ru, VseGPT.ru, DeepSeek, OpenRouter, Timeweb AI) */
function ai_call_openai(string $baseUrl, string $apiKey, string $model, string $systemPrompt, array $messages): array
{
    $url = rtrim($baseUrl, '/');
    if (!str_ends_with($url, '/chat/completions')) {
        $url .= '/chat/completions';
    }
    $payloadMsgs = [['role' => 'system', 'content' => $systemPrompt]];
    foreach ($messages as $m) {
        $role = ($m['role'] ?? '') === 'assistant' ? 'assistant' : 'user';
        $text = trim((string) ($m['content'] ?? ''));
        if ($text !== '') $payloadMsgs[] = ['role' => $role, 'content' => mb_substr($text, 0, 1500)];
    }

    $body = json_encode([
        'model'       => $model,
        'messages'    => $payloadMsgs,
        'temperature' => 0.35,
        'max_tokens'  => 650,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 22,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $apiKey,
        ],
    ]);
    $raw  = (string) curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err  = curl_error($ch);
    curl_close($ch);

    if ($err !== '' || $code < 200 || $code >= 300) {
        return ['ok' => false, 'error' => $err !== '' ? $err : "HTTP $code: " . mb_substr($raw, 0, 180)];
    }
    $j = json_decode($raw, true);
    $reply = trim((string) ($j['choices'][0]['message']['content'] ?? ''));
    if ($reply === '') {
        return ['ok' => false, 'error' => 'Пустой ответ модели'];
    }
    return ['ok' => true, 'reply' => $reply, 'provider' => 'openai:' . $model];
}

/* Вызов YandexGPT Foundation Models (100% РФ / 152-ФЗ) */
function ai_call_yandex(string $apiKey, string $folderId, string $model, string $systemPrompt, array $messages): array
{
    $modelUri = str_starts_with($model, 'gpt://')
        ? $model
        : 'gpt://' . $folderId . '/' . ($model !== '' ? $model : 'yandexgpt/latest');

    $payloadMsgs = [['role' => 'system', 'text' => $systemPrompt]];
    foreach ($messages as $m) {
        $role = ($m['role'] ?? '') === 'assistant' ? 'assistant' : 'user';
        $text = trim((string) ($m['content'] ?? ''));
        if ($text !== '') $payloadMsgs[] = ['role' => $role, 'text' => mb_substr($text, 0, 1500)];
    }

    $body = json_encode([
        'modelUri'          => $modelUri,
        'completionOptions' => ['stream' => false, 'temperature' => 0.3, 'maxTokens' => '650'],
        'messages'          => $payloadMsgs,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    $ch = curl_init('https://llm.api.cloud.yandex.net/foundationModels/v1/completion');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 22,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Authorization: Api-Key ' . $apiKey,
            'x-folder-id: ' . $folderId,
        ],
    ]);
    $raw  = (string) curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err  = curl_error($ch);
    curl_close($ch);

    if ($err !== '' || $code < 200 || $code >= 300) {
        return ['ok' => false, 'error' => $err !== '' ? $err : "HTTP $code: " . mb_substr($raw, 0, 180)];
    }
    $j = json_decode($raw, true);
    $reply = trim((string) ($j['result']['alternatives'][0]['message']['text'] ?? ''));
    if ($reply === '') {
        return ['ok' => false, 'error' => 'Пустой ответ YandexGPT'];
    }
    return ['ok' => true, 'reply' => $reply, 'provider' => 'yandex:' . $model];
}

/* Умный встроенный инженерный ответчик по реальной базе знаний сайта (работает сразу без API-ключа). */
function ai_fallback_reply(string $question, array $kb): array
{
    $norm = ai_norm($question);
    $projects = $kb['projects'] ?? [];
    $rates = $kb['pricing']['ratePerM2'] ?? ['standart' => 57000, 'komfort' => 68000, 'pod_kluch' => 80000];
    $actions = [];

    // 1. Расчёт по площади (например: «сколько стоит дом 100 м2»)
    if (preg_match('/\b(5\d|6\d|7\d|8\d|9\d|1\d\d|2\d\d)\s*(м2|м²|кв|квадрат)/u', $norm, $m)) {
        $area = (int) $m[1];
        $k = $area * (int) $rates['standart'];
        $w = $area * (int) $rates['komfort'];
        $p = $area * (int) $rates['pod_kluch'];
        $term = $area <= 90 ? '1,5–2 месяца' : ($area <= 150 ? '2–3 месяца' : '3–4 месяца');
        $reply = "Ориентир по стоимости каркасного дома {$area} м²:\n"
            . "• Тёплый контур (коробка, утепление, фасад, кровля, окна): от " . ai_money($k) . "\n"
            . "• Вайт бокс (плюс сети и черновая отделка): от " . ai_money($w) . "\n"
            . "• Под ключ с чистовой отделкой: от " . ai_money($p) . "\n\n"
            . "Срок сборки — {$term}, оплата поэтапная (5–6 траншей по договору, без предоплаты за весь дом). "
            . "Ниже подобрал ближайшие готовые проекты — можно открыть планировку или настроить дом в калькуляторе.";
        return [
            'reply'    => $reply,
            'projects' => ai_detect_projects($question, $projects, 2),
            'actions'  => [['type' => 'calc', 'label' => "Рассчитать {$area} м² в калькуляторе", 'area' => $area], ['type' => 'lead', 'label' => 'Запросить точную смету']],
        ];
    }

    // 2. Модульный дом vs каркасник / газобетон
    if (preg_match('/модул|газобетон|кирпич|брус|лучше|сравн/u', $norm)) {
        $reply = "Главные отличия нашего каркасного дома ПМЖ от модульного и каменного:\n"
            . "• Против модульного дома: нет ограничений габарита фуры (2,5 м) и стыков между модулями — делаем просторные гостиные 23–33 м², второй свет и монолитный пол (фанера 20 мм + стяжка 70 мм с водяным тёплым полом).\n"
            . "• Против газобетона: сборка за 1,5–3 месяца в любое время года, дешевле фундамент, дом быстрее прогревается и держит тепло.\n"
            . "• Работаем по договору с ООО «Каркас Комфорт» с поэтапной оплатой и аккредитацией под эскроу ДОМ.РФ (ID 4155).\n\n"
            . "Под какую площадь и состав семьи выбираете дом? Подберу подходящие планировки.";
        return ['reply' => $reply, 'projects' => ai_detect_projects('3 спальни', $projects, 2), 'actions' => [['type' => 'calc', 'label' => 'Сравнить бюджет в калькуляторе']]];
    }

    // 3. Пирог стен, пола, кровли, утепление, зима
    if (preg_match('/пирог|утепл|стен|зим|холод|стяжк|пол|каркас|доск|мыши|грызун/u', $norm)) {
        $reply = "Конструктив наших домов для круглогодичного проживания (ПМЖ) в Тверской области:\n"
            . "• Силовой каркас: сухая строганая доска 45×145 мм (стены) и 45×195 мм (перекрытия и стропила).\n"
            . "• Утепление: стены 145–150 мм, пол и кровля 195–200 мм минеральной ватой с пароизоляцией и ветро-влагозащитной мембраной.\n"
            . "• Пол по грунту / сваям: сетка от грызунов 6×6, утепление 195–200 мм, фанера 20 мм, ЭППС 30 мм и цементно-песчаная стяжка 70 мм (под водяной тёплый пол).\n\n"
            . "Подробный послойный пирог и разрез 1–1 можно посмотреть прямо в досье проектов «Гришкино» и «Олбово» ниже.";
        return [
            'reply'    => $reply,
            'projects' => ai_detect_projects('Гришкино Олбово', $projects, 2),
            'actions'  => [['type' => 'visit', 'label' => 'Посмотреть узлы на живой стройке']],
        ];
    }

    // 4. Ипотека, эскроу, оплата по этапам, договор
    if (preg_match('/ипотек|эскроу|этап|оплат|аванс|кредит|договор|гарант|домклик|дом\s*рф/u', $norm)) {
        $reply = "Условия оплаты и безопасности сделки:\n"
            . "• Оплата строго по этапам договора (5–6 траншей: фундамент 10–16 %, каркас, кровля, тёплый контур, инженерные сети, отделка) — без предоплаты за весь дом.\n"
            . "• Эскроу и ипотека: ООО «Каркас Комфорт» внесено в реестр строим.дом.рф (ID 4155, Банк ДОМ.РФ) и работает на Домклик. Точную ставку и программу подбирает банк под ваши условия.\n"
            . "• Цена фиксируется в договоре, гарантия на дом — 5 лет.\n\n"
            . "Могу сразу посчитать разбивку платежей по этапам под нужную площадь — просто напишите её или откройте калькулятор.";
        return [
            'reply'    => $reply,
            'projects' => [],
            'actions'  => [['type' => 'calc', 'label' => 'Посмотреть этапы в калькуляторе'], ['type' => 'lead', 'label' => 'Получить консультацию по эскроу']],
        ];
    }

    // 5. Просмотр стройки / офис / контакты / регион
    if (preg_match('/просмотр|посмотрет|стройк|выходн|офис|адрес|телефон|где\s+стро|москов|клин|дмитров|конаков|завидов/u', $norm)) {
        $reply = "Работаем в Твери, по всей Тверской области и на севере Московской области (Конаково, Завидово, Клин, Дмитров, Дубна, Солнечногорск).\n"
            . "• Офис в Твери: ул. Серебряная, 12 — работаем ежедневно с 08:00 до 20:00 (без выходных).\n"
            . "• Живые стройки: можно приехать в субботу или воскресенье, покажем каркас, утепление и узлы на текущем объекте.\n"
            . "• Телефон: 8 (920) 171-69-69 или напишите нам напрямую в личку MAX.";
        return [
            'reply'    => $reply,
            'projects' => [],
            'actions'  => [['type' => 'visit', 'label' => 'Записаться на просмотр в выходные'], ['type' => 'dm', 'label' => 'Написать в личку MAX']],
        ];
    }

    // 6. Подбор проекта (по спальням, бюджету, террасе, второму свету)
    $picked = ai_detect_projects($question, $projects, 3);
    if ($picked || preg_match('/проект|подбер|подобрат|спал|цен|стоит|бюджет|млн|террас|барн/u', $norm)) {
        if (!$picked) $picked = ai_detect_projects('3 спальни', $projects, 3);
        $lines = [];
        foreach ($picked as $p) {
            $lines[] = "• «{$p['name']}» ({$p['area']} м²) — {$p['price']}";
        }
        $reply = "Под ваши параметры отлично подойдут эти проекты:\n" . implode("\n", $lines) . "\n\n"
            . "Нажмите на любой проект ниже, чтобы открыть планировку, экспликацию комнат и поэтапную оплату — или уточните желаемую площадь и бюджет, подберу точнее.";
        return [
            'reply'    => $reply,
            'projects' => $picked,
            'actions'  => [['type' => 'calc', 'label' => 'Открыть калькулятор'], ['type' => 'lead', 'label' => 'Запросить точную смету']],
        ];
    }

    // 7. Поиск по статьям сайта (мини-RAG fallback)
    $relArts = ai_pick_articles($question, $kb['articles'] ?? [], 2);
    if ($relArts) {
        $first = $relArts[0];
        $reply = "По вашему вопросу ({$first['title']}):\n"
            . "{$first['summary']}\n\n"
            . "Если уточните площадь дома и желаемую комплектацию (тёплый контур / вайт бокс / под ключ), я сразу посчитаю ориентир сметы и подберу подходящие проекты.";
        return [
            'reply'    => $reply,
            'projects' => [],
            'actions'  => [['type' => 'calc', 'label' => 'Посчитать смету'], ['type' => 'lead', 'label' => 'Задать вопрос инженеру']],
        ];
    }

    // 8. Общий вежливый ответ
    return [
        'reply'    => "Я инженер-консультант «Каркас Комфорт». Могу помочь с:\n"
            . "• расчётом стоимости дома (тёплый контур от 57 тыс./м², вайт бокс от 68 тыс./м², под ключ от 80 тыс./м²);\n"
            . "• подбором проекта из 8 готовых планировок под ваш бюджет и участок;\n"
            . "• вопросами по фундаменту, пирогу стен/пола, эскроу ДОМ.РФ и записи на просмотр стройки.\n\n"
            . "Напишите, какой дом планируете (площадь, этажность, бюджет) — сразу дам конкретный расчёт.",
        'projects' => [],
        'actions'  => [['type' => 'calc', 'label' => 'Калькулятор сметы'], ['type' => 'visit', 'label' => 'Посмотреть стройку в выходные']],
    ];
}

function ai_consultant_reply(array $conf, array $messages, array $context = []): array
{
    $kb = ai_kb_load();
    $lastUser = '';
    for ($i = count($messages) - 1; $i >= 0; $i--) {
        if (($messages[$i]['role'] ?? '') === 'user') {
            $lastUser = trim((string) ($messages[$i]['content'] ?? ''));
            break;
        }
    }
    if ($lastUser === '') {
        return ['ok' => false, 'error' => 'Пустой вопрос'];
    }

    $provider = trim((string) ($conf['ai_provider'] ?? 'auto'));
    $apiKey   = trim((string) ($conf['ai_api_key'] ?? ''));
    $baseUrl  = trim((string) ($conf['ai_base_url'] ?? 'https://api.proxyapi.ru/openai/v1'));
    $model    = trim((string) ($conf['ai_model'] ?? 'gpt-4o-mini'));
    $folderId = trim((string) ($conf['ai_folder_id'] ?? ''));
    $custom   = trim((string) ($conf['ai_system_extra'] ?? ''));

    // Ограничиваем историю последними 10 репликами
    $history = array_slice($messages, -10);
    $sysPrompt = ai_build_system_prompt($kb, $lastUser, $custom);
    if (!empty($context['user_name'])) {
        $sysPrompt .= "\nИмя собеседника: " . trim((string) $context['user_name']);
    }

    $llmRes = null;
    if ($apiKey !== '' && $provider !== 'builtin') {
        if ($provider === 'yandex' && $folderId !== '') {
            $llmRes = ai_call_yandex($apiKey, $folderId, $model !== '' ? $model : 'yandexgpt/latest', $sysPrompt, $history);
        } elseif ($provider === 'openai' || $provider === 'auto') {
            $llmRes = ai_call_openai($baseUrl !== '' ? $baseUrl : 'https://api.proxyapi.ru/openai/v1', $apiKey, $model !== '' ? $model : 'gpt-4o-mini', $sysPrompt, $history);
        }
    }

    if ($llmRes && !empty($llmRes['ok'])) {
        $replyText = (string) $llmRes['reply'];
        $projects = ai_detect_projects($lastUser . "\n" . $replyText, $kb['projects'] ?? [], 3);
        $actions = [];
        if (preg_match('/калькулятор|расч[её]т|смет|стоим/iu', $lastUser . ' ' . $replyText)) {
            $actions[] = ['type' => 'calc', 'label' => 'Открыть калькулятор'];
        }
        if (preg_match('/просмотр|стройк|выходн/iu', $lastUser . ' ' . $replyText)) {
            $actions[] = ['type' => 'visit', 'label' => 'Записаться на просмотр'];
        } else {
            $actions[] = ['type' => 'lead', 'label' => 'Запросить точную смету'];
        }
        return [
            'ok'       => true,
            'reply'    => $replyText,
            'mode'     => 'llm',
            'provider' => (string) ($llmRes['provider'] ?? 'llm'),
            'projects' => $projects,
            'actions'  => array_slice($actions, 0, 2),
        ];
    }

    $fb = ai_fallback_reply($lastUser, $kb);
    return [
        'ok'       => true,
        'reply'    => $fb['reply'],
        'mode'     => 'kb',
        'provider' => 'builtin-kb',
        'llm_err'  => $llmRes ? (string) ($llmRes['error'] ?? '') : '',
        'projects' => $fb['projects'] ?? [],
        'actions'  => $fb['actions'] ?? [],
    ];
}
