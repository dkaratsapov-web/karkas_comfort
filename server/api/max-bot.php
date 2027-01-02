<?php
/*  Бот MAX: приём событий.
 *
 *  Сюда MAX шлёт всё, что происходит с ботом: его добавили в чат,
 *  написали сообщение, нажали кнопку под заявкой. Адрес этой страницы
 *  задаётся один раз из админки кнопкой «Подключить бота».
 *
 *  Отвечать нужно за 30 секунд и кодом 200: иначе MAX считает доставку
 *  неудачной, повторяет её, а через 8 часов отписывает бота совсем.
 *  Поэтому отвечаем сразу, а разбираемся потом.
 *
 *  Состояние живёт рядом, в api/: max-chats.json (где бот),
 *  leads-state.json (что с заявкой), settings.json (токен и получатель).
 */

declare(strict_types=1);

/* Время всюду московское: сервер живёт по UTC, и в карточке заявки
   стояло «15:18», когда в чате было 18:18 — менеджер видел время
   на три часа раньше, чем звонил клиент. */
date_default_timezone_set('Europe/Moscow');


ini_set('log_errors', '1');
ini_set('display_errors', '0');
ini_set('error_log', __DIR__ . '/admin-error.log');

require __DIR__ . '/max.php';
require __DIR__ . '/max-card.php';
require_once __DIR__ . '/ai-consultant.php';

const CHATS_FILE  = __DIR__ . '/max-chats.json';
const STATE_FILE  = __DIR__ . '/leads-state.json';
const LEADS_FILE  = __DIR__ . '/leads.jsonl';
const CONF_FILE   = __DIR__ . '/settings.json';
const BOT_LOG     = __DIR__ . '/max-bot.log';

/* ---------- хранилища ---------- */

function jload(string $file, array $fallback = []): array
{
    if (!is_file($file)) return $fallback;
    $data = json_decode((string) file_get_contents($file), true);
    return is_array($data) ? $data : $fallback;
}

function jsave(string $file, array $data): bool
{
    $tmp = $file . '.tmp';
    $ok  = file_put_contents($tmp, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX) !== false;
    if (!$ok) return false;
    @chmod($tmp, 0660);
    return rename($tmp, $file);
}

/* Короткий дневник: без него разбираться, почему бот молчит,
   приходится вслепую. Храним последние 200 записей. */
function blog(string $text): void
{
    $line = date('c') . ' ' . $text;
    @file_put_contents(BOT_LOG, $line . "\n", FILE_APPEND | LOCK_EX);
    if (@filesize(BOT_LOG) > 200000) {
        $keep = array_slice(file(BOT_LOG) ?: [], -200);
        @file_put_contents(BOT_LOG, implode('', $keep), LOCK_EX);
    }
}

function settings(): array
{
    $conf = is_file(__DIR__ . '/config.php') ? (array) require __DIR__ . '/config.php' : [];
    return array_merge($conf, jload(CONF_FILE));
}

/* ---------- заявки ---------- */

function lead_find(string $id): ?array
{
    if (!is_file(LEADS_FILE)) return null;
    foreach (array_reverse(file(LEADS_FILE, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: []) as $line) {
        $row = json_decode($line, true);
        if (is_array($row) && ($row['id'] ?? '') === $id) return $row;
    }
    return null;
}

function leads_last(int $count = 5, ?string $status = null): array
{
    if (!is_file(LEADS_FILE)) return [];
    $state = jload(STATE_FILE);
    $out   = [];
    foreach (array_reverse(file(LEADS_FILE, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: []) as $line) {
        $row = json_decode($line, true);
        if (!is_array($row) || empty($row['id'])) continue;
        $row['status'] = $state[$row['id']]['status'] ?? 'new';
        if ($status !== null && $row['status'] !== $status) continue;
        $out[] = $row;
        if (count($out) >= $count) break;
    }
    return $out;
}

function lead_state_set(string $id, array $patch): void
{
    $all = jload(STATE_FILE);
    $all[$id] = array_merge($all[$id] ?? [], $patch, ['updated' => date('c')]);
    jsave(STATE_FILE, $all);
}

/* ---------- ответ MAX: сразу и коротко ---------- */

function done(int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo '{"ok":true}';
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
}

/* ---------- проверка запроса ---------- */

$conf   = settings();
$token  = (string) ($conf['max_token'] ?? '');
$secret = (string) ($conf['max_secret'] ?? '');
$domain = (string) ($conf['domain'] ?? 'xn--80aa2abbmnbmggrx.xn--p1ai');

/* Отвечая «нет доступа», помечаем ответ своим заголовком: снаружи
   403 от бота и 403 от запрета nginx выглядят одинаково, а разница
   решающая — в первом случае адрес работает, во втором события
   до бота не доходят вовсе. */
header('X-Max-Bot: ready');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    exit('Только POST');
}

/* Секрет MAX присылает в заголовке. Сравниваем в постоянном времени:
   обычное сравнение по времени ответа подсказывает длину совпадения. */
$given = (string) ($_SERVER['HTTP_X_MAX_BOT_API_SECRET'] ?? '');
if ($secret !== '' && !hash_equals($secret, $given)) {
    blog('чужой запрос: секрет не совпал');
    http_response_code(403);
    exit('Нет доступа');
}

$raw    = file_get_contents('php://input') ?: '';
$update = json_decode($raw, true);
if (!is_array($update)) {
    blog('не разобрал тело события');
    done();
    exit;
}

done();   /* дальше MAX уже не ждёт */

$type = (string) ($update['update_type'] ?? '');

/* ---------- где живёт бот ---------- */

function chat_remember(int|string $chatId, string $title = '', string $kind = 'chat', array $extra = []): void
{
    $all = jload(CHATS_FILE);
    $key = (string) $chatId;
    $prev = is_array($all[$key] ?? null) ? $all[$key] : [];
    $all[$key] = array_merge($prev, [
        'chat_id' => $key,
        'title'   => $title !== '' ? $title : ($prev['title'] ?? ''),
        'kind'    => $kind,
        'seen'    => date('c'),
    ], $extra);
    jsave(CHATS_FILE, $all);
}

function chat_get(int|string $chatId): array
{
    $all = jload(CHATS_FILE);
    $row = $all[(string) $chatId] ?? [];
    return is_array($row) ? $row : [];
}

function decode_start_payload(string $raw): array
{
    $raw = trim($raw);
    if ($raw === '') return [];
    if (!str_starts_with($raw, 't_')) {
        return ['utm_campaign' => mb_substr($raw, 0, 100)];
    }
    $b64 = strtr(substr($raw, 2), '-_', '+/');
    $pad = strlen($b64) % 4;
    if ($pad > 0) $b64 .= str_repeat('=', 4 - $pad);
    $decoded = base64_decode($b64, true);
    if (!is_string($decoded) || $decoded === '') return [];
    parse_str($decoded, $p);
    if (!is_array($p)) return [];
    $map = [
        'y'  => 'yclid',
        'm'  => 'ym_uid',
        's'  => 'utm_source',
        'd'  => 'utm_medium',
        'c'  => 'utm_campaign',
        'n'  => 'utm_content',
        'k'  => 'utm_term',
        'tb' => 'tab',
        'a'  => 'area',
        'pr' => 'project',
        'tr' => 'tier',
        'of' => 'offer',
    ];
    $out = [];
    foreach ($map as $short => $full) {
        if (isset($p[$short]) && is_string($p[$short]) && trim($p[$short]) !== '') {
            $out[$full] = mb_substr(trim($p[$short]), 0, 120);
        }
    }
    return $out;
}

function extract_ru_phone(string $text): string
{
    if (!preg_match('/(?:\+?7|8)?[\s\-\(\)]*\d{3}[\s\-\(\)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}/u', $text, $m)) {
        return '';
    }
    $digits = preg_replace('/\D+/', '', $m[0]) ?? '';
    if (strlen($digits) === 10 && $digits[0] === '9') {
        $digits = '7' . $digits;
    } elseif (strlen($digits) === 11 && $digits[0] === '8') {
        $digits = '7' . substr($digits, 1);
    }
    if (strlen($digits) !== 11 || $digits[0] !== '7') return '';
    return sprintf('+7 (%s) %s-%s-%s', substr($digits, 1, 3), substr($digits, 4, 3), substr($digits, 7, 2), substr($digits, 9, 2));
}

function append_bot_lead(string $name, string $phone, string $message, array $track, string $senderId, string $chatId): array
{
    $id = date('Ymd-His') . '-' . substr(bin2hex(random_bytes(3)), 0, 6);
    $lead = [
        'id'           => $id,
        'date'         => date('c'),
        'name'         => $name !== '' ? $name : 'Клиент MAX',
        'phone'        => $phone,
        'project'      => !empty($track['area']) ? ('Дом ' . $track['area'] . ' м² (чат бота MAX)') : 'Запрос из чата бота MAX',
        'message'      => mb_substr($message, 0, 1000),
        'page'         => '/max-bot/',
        'source'       => !empty($track['yclid']) || !empty($track['utm_source']) ? 'MAX Bot (Директ)' : 'MAX Bot',
        'utm_source'   => (string) ($track['utm_source'] ?? 'max'),
        'utm_medium'   => (string) ($track['utm_medium'] ?? 'bot'),
        'utm_campaign' => (string) ($track['utm_campaign'] ?? ''),
        'utm_content'  => (string) ($track['utm_content'] ?? ''),
        'utm_term'     => (string) ($track['utm_term'] ?? ''),
        'yclid'        => (string) ($track['yclid'] ?? ''),
        'ym_uid'       => (string) ($track['ym_uid'] ?? ''),
        'max_user_id'  => $senderId,
        'max_chat_id'  => $chatId,
        'status'       => 'new',
    ];
    @file_put_contents(LEADS_FILE, json_encode($lead, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);
    lead_state_set($id, ['status' => 'new', 'via' => 'max-bot']);
    return $lead;
}

function chat_forget(int|string $chatId): void
{
    $all = jload(CHATS_FILE);
    unset($all[(string) $chatId]);
    jsave(CHATS_FILE, $all);
}

/** Первый чат, куда добавили бота, сразу становится получателем
 *  заявок: иначе владельцу пришлось бы искать и вписывать номер чата
 *  руками, а это ровно то, чего мы избегаем. */
function target_set_if_empty(string $chatId): bool
{
    $now = jload(CONF_FILE);
    if (!empty($now['max_chat_id']) || !empty($now['max_user_id'])) return false;
    $now['max_chat_id'] = $chatId;
    jsave(CONF_FILE, $now);
    return true;
}

function is_staff_chat(string $chatId, array $conf, string $userId = ''): bool
{
    $staffChat = trim((string) ($conf['max_chat_id'] ?? ''));
    $staffUser = trim((string) ($conf['max_user_id'] ?? ''));
    if ($staffChat !== '' && $chatId !== '' && $chatId === $staffChat) return true;
    if ($staffUser !== '' && $userId !== '' && $userId === $staffUser) return true;
    if ($staffUser !== '' && $chatId !== '' && $chatId === $staffUser) return true;
    return false;
}

function client_welcome_text(string $name = '', array $track = []): string
{
    $intro = '';
    if (!empty($track['area'])) {
        $intro = "📐 Вижу, вас интересует дом около {$track['area']} м² — откройте калькулятор по кнопке ниже, площадь уже подставлена.\n\n";
    } elseif (($track['offer'] ?? '') === 'escrow') {
        $intro = "🏦 Работаем официально по эскроу Банк ДОМ.РФ (строим.дом.рф ID 4155) и Домклик.\n\n";
    } elseif (($track['offer'] ?? '') === 'ai') {
        $intro = "🤖 Задайте любой вопрос по цене, пирогу стен или подбору проекта прямо здесь — отвечу за несколько секунд.\n\n";
    }

    return "🏡 Здравствуйте" . ($name !== '' ? ", $name" : '') . "!\n\n"
        . "Это «КаркасКомфорт» — строим каркасные дома под ключ в Твери, Тверской и Московской областях!\n\n"
        . $intro
        . "📋 В нашем мини-приложении прямо внутри MAX вы можете:\n"
        . "- рассчитать смету дома за 1 минуту;\n"
        . "- посмотреть проекты с планировками и ценами;\n"
        . "- полистать фото реальных построенных домов;\n"
        . "- пообщаться с ИИ-консультантом по сметам, пирогу стен и подбору проекта\n\n"
        . "👇 Нажмите синюю кнопку «Открыть» внизу экрана — или просто напишите ваш вопрос (или номер телефона для расчёта) прямо сюда.";
}

/* ---------- разбор события ---------- */

switch ($type) {

    case 'bot_added': {
        $chatId = (string) ($update['chat_id'] ?? '');
        /* Событие названия чата не содержит — спрашиваем его у MAX,
           иначе в админке чат виден одним номером. */
        $about = max_chat($token, $chatId);
        chat_remember(
            $chatId,
            $about['ok'] ? trim((string) ($about['data']['title'] ?? '')) : '',
            $about['ok'] && ($about['data']['type'] ?? '') !== ''
                ? (string) $about['data']['type']
                : (!empty($update['is_channel']) ? 'channel' : 'chat')
        );
        $first = target_set_if_empty($chatId);
        blog("бот добавлен в чат $chatId" . ($first ? ', он выбран получателем заявок' : ''));
        max_send($token, ['chat_id' => $chatId], $first
            ? "Готово: заявки с сайта будут приходить сюда.\n\nПод каждой заявкой будут кнопки: взять в работу, встреча, договор, отказ. Статус сразу попадёт в карточку клиента на сайте."
            : "Бот на месте. Чтобы заявки приходили в этот чат, выберите его получателем в админке сайта: Настройки заявок → MAX.");
        break;
    }

    case 'bot_removed': {
        $chatId = (string) ($update['chat_id'] ?? '');
        chat_forget($chatId);
        blog("бот удалён из чата $chatId");
        break;
    }

    case 'chat_title_changed': {
        chat_remember((string) ($update['chat_id'] ?? ''), (string) ($update['title'] ?? ''));
        break;
    }

    case 'bot_started': {
        $chatId  = (string) ($update['chat_id'] ?? '');
        $name    = (string) ($update['user']['first_name'] ?? $update['user']['name'] ?? '');
        $payload = (string) ($update['payload'] ?? $update['start_payload'] ?? '');
        $track   = decode_start_payload($payload);
        $extra   = $track ? ['track' => $track] : [];
        chat_remember($chatId, $name, 'dialog', $extra);
        if ($track) {
            blog("старт из рекламы chat=$chatId src=" . ($track['utm_source'] ?? '') . " camp=" . ($track['utm_campaign'] ?? '') . " yclid=" . ($track['yclid'] ?? ''));
        }
        max_send($token, ['chat_id' => $chatId], client_welcome_text($name, $track));
        break;
    }

    case 'message_callback': {
        $cbId     = (string) ($update['callback']['callback_id'] ?? '');
        $cbChat   = (string) ($update['message']['recipient']['chat_id'] ?? $update['callback']['chat_id'] ?? '');
        $cbUserId = (string) ($update['callback']['user']['user_id'] ?? '');
        $payload  = (string) ($update['callback']['payload'] ?? '');
        $who      = trim((string) ($update['callback']['user']['first_name'] ?? '') . ' ' . (string) ($update['callback']['user']['last_name'] ?? ''));
        if ($who === '') $who = (string) ($update['callback']['user']['username'] ?? 'сотрудник');

        if (!is_staff_chat($cbChat, $conf, $cbUserId)) {
            blog("отклонён callback из чужого чата chat=$cbChat user=$cbUserId");
            break;
        }
        if (!str_starts_with($payload, 'st:')) { blog("нажата кнопка без смысла: $payload"); break; }
        [, $status, $leadId] = array_pad(explode(':', $payload, 3), 3, '');
        if (!isset(MAX_STATUSES[$status]) || $leadId === '') { blog("непонятный статус: $payload"); break; }

        $lead = lead_find($leadId);
        if (!$lead) {
            max_answer($token, $cbId, "Заявка не найдена — возможно, её уже удалили.");
            blog("заявка $leadId не найдена");
            break;
        }

        lead_state_set($leadId, ['status' => $status, 'by' => $who, 'via' => 'max']);
        $text = max_lead_card($lead, $status, $who);
        max_answer($token, $cbId, $text, max_lead_buttons($lead, $status, $domain));
        blog("заявка $leadId: статус «" . MAX_STATUSES[$status] . "» поставил $who");
        break;
    }

    case 'message_created': {
        $msg      = $update['message'] ?? [];
        $text     = trim((string) ($msg['body']['text'] ?? ''));
        $chatId   = (string) ($msg['recipient']['chat_id'] ?? '');
        $senderId = (string) ($msg['sender']['user_id'] ?? '');
        $senderNm = trim((string) ($msg['sender']['first_name'] ?? '') . ' ' . (string) ($msg['sender']['last_name'] ?? ''));
        if ($senderNm === '') $senderNm = (string) ($msg['sender']['name'] ?? $msg['sender']['username'] ?? 'клиент MAX');
        $kind     = (string) ($msg['recipient']['chat_type'] ?? 'dialog');
        if ($chatId === '' || $text === '') break;
        chat_remember($chatId, $kind === 'dialog' ? $senderNm : '', $kind === 'dialog' ? 'dialog' : $kind);

        $cmd     = mb_strtolower(ltrim($text, '/'));
        $isStaff = is_staff_chat($chatId, $conf, $kind === 'dialog' ? $senderId : '');

        /* В общем чате бот молчит, пока к нему не обратились командой:
           иначе он влезал бы в каждую рабочую переписку. */
        if ($kind !== 'dialog' && !str_starts_with($text, '/')) break;

        if (in_array($cmd, ['start', 'начать', 'помощь', 'help'], true)) {
            if ($isStaff) {
                max_send($token, ['chat_id' => $chatId],
                    "Служебный режим (рабочий чат):\n"
                    . "/zayavki — последние пять заявок\n"
                    . "/novye — только новые\n"
                    . "/chat — идентификатор этого чата\n\n"
                    . "Заявки с сайта и MAX Mini App приходят сюда с кнопками статусов.");
            } else {
                $firstName = trim((string) ($msg['sender']['first_name'] ?? ''));
                max_send($token, ['chat_id' => $chatId], client_welcome_text($firstName));
            }
            break;
        }

        /* Команда /chat разрешена только в групповых чатах или для сотрудников (чтобы настроить админку). */
        if (in_array($cmd, ['chat', 'chatid', 'чат'], true) && ($isStaff || $kind !== 'dialog')) {
            max_send($token, ['chat_id' => $chatId], "Идентификатор этого чата: $chatId\nВпишите его в админке, если заявки должны приходить именно сюда.");
            break;
        }

        /* 152-ФЗ: выгрузка заявок СТРОГО только в доверенном рабочем чате менеджеров! */
        if (in_array($cmd, ['zayavki', 'заявки', 'novye', 'новые'], true)) {
            if (!$isStaff) {
                blog("заблокирована попытка /$cmd из неавторизованного чата $chatId");
                max_send($token, ['chat_id' => $chatId],
                    "🏡 Для расчёта дома и подбора проекта нажмите синюю кнопку «Открыть» внизу экрана 👇");
                break;
            }
            $onlyNew = in_array($cmd, ['novye', 'новые'], true);
            $leads   = leads_last(5, $onlyNew ? 'new' : null);
            if (!$leads) {
                max_send($token, ['chat_id' => $chatId], $onlyNew ? 'Новых заявок нет.' : 'Заявок пока нет.');
                break;
            }
            foreach ($leads as $lead) {
                max_send($token, ['chat_id' => $chatId],
                    max_lead_card($lead, (string) $lead['status']),
                    max_lead_buttons($lead, (string) $lead['status'], $domain));
            }
            break;
        }

        /* Клиентское сообщение в личку — автозахват телефона в CRM, связный диалог
           с ИИ-консультантом и дублирование с UTM/yclid в рабочий чат менеджеров. */
        if ($kind === 'dialog' && !$isStaff) {
            $chatData = chat_get($chatId);
            $track    = is_array($chatData['track'] ?? null) ? $chatData['track'] : [];
            $history  = is_array($chatData['ai_history'] ?? null) ? $chatData['ai_history'] : [];
            $phone    = extract_ru_phone($text);

            $staffTo = !empty($conf['max_chat_id'])
                ? ['chat_id' => (string) $conf['max_chat_id']]
                : (!empty($conf['max_user_id']) ? ['user_id' => (string) $conf['max_user_id']] : null);

            /* Если клиент написал номер телефона прямо в чат — сразу создаём карточку заявки! */
            if ($phone !== '') {
                $lead = append_bot_lead($senderNm, $phone, $text, $track, $senderId, $chatId);
                if ($staffTo !== null) {
                    max_send($token, $staffTo, max_lead_card($lead, 'new'), max_lead_buttons($lead, 'new', $domain));
                }
                max_send($token, ['chat_id' => $chatId],
                    "✅ Спасибо, $senderNm! Записал ваш номер $phone и передал инженеру — свяжемся в ближайшее время, чтобы подготовить точную смету.\n\n"
                    . "👇 Пока ждёте, можно посмотреть проекты с планировками и посчитать варианты в мини-приложении (кнопка «Открыть» внизу).");
                blog("автозаявка из чата MAX $chatId ($senderNm, $phone, camp=" . ($track['utm_campaign'] ?? '') . ")");
                break;
            }

            $autoAi = !array_key_exists('ai_bot_auto_reply', $conf) || !empty($conf['ai_bot_auto_reply']);
            $aiAnswer = '';
            $aiMode = '';
            if ($autoAi) {
                $aiMsgs = array_slice($history, -6);
                $aiMsgs[] = ['role' => 'user', 'content' => $text];
                $aiRes = ai_consultant_reply($conf, $aiMsgs, ['user_name' => $senderNm]);
                if (!empty($aiRes['ok']) && !empty($aiRes['reply'])) {
                    $aiAnswer = trim((string) $aiRes['reply']);
                    $aiMode = (string) ($aiRes['mode'] ?? 'kb');
                    $aiMsgs[] = ['role' => 'assistant', 'content' => mb_substr($aiAnswer, 0, 900)];
                    chat_remember($chatId, $senderNm, 'dialog', ['ai_history' => array_slice($aiMsgs, -8)]);
                }
            }

            if ($staffTo !== null) {
                $srcParts = array_filter([
                    (string) ($track['utm_source'] ?? ''),
                    (string) ($track['utm_campaign'] ?? ''),
                    (string) ($track['utm_term'] ?? ''),
                ]);
                $srcLine = $srcParts ? ("\nИсточник: " . implode(' / ', $srcParts) . (!empty($track['yclid']) ? ' (Директ)' : '')) : '';
                $staffMsg = "💬 Вопрос от клиента в боте MAX\n"
                    . "От: $senderNm" . ($senderId !== '' ? " (user_id: $senderId)" : '') . $srcLine . "\n\n"
                    . "Вопрос:\n" . mb_substr($text, 0, 1200);
                if ($aiAnswer !== '') {
                    $staffMsg .= "\n\n🤖 ИИ-консультант (" . ($aiMode === 'llm' ? 'нейросеть' : 'база знаний') . ") ответил:\n"
                        . mb_substr($aiAnswer, 0, 800);
                }
                max_send($token, $staffTo, $staffMsg);
            }

            if ($aiAnswer !== '') {
                max_send($token, ['chat_id' => $chatId],
                    $aiAnswer . "\n\n👇 Подобрать проект, посчитать смету или открыть полный чат с ИИ-гидом можно по синей кнопке «Открыть» внизу экрана (или оставьте номер телефона — инженер перезвонит с точной сметой).");
            } else {
                max_send($token, ['chat_id' => $chatId],
                    "✅ Спасибо! Записал ваш вопрос и передал специалисту — ответим в ближайшее время.\n\n"
                    . "👇 Пока ждёте, можете рассчитать смету и посмотреть проекты в мини-приложении (кнопка «Открыть» внизу) или позвонить нам: 📞 8 (920) 171-69-69.");
            }
            blog("вопрос из диалога $chatId ($senderNm, ai=$aiMode): " . mb_substr($text, 0, 120));
        }
        break;
    }

    default:
        blog("событие без обработчика: $type");
}
