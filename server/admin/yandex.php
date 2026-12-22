<?php
/*  Подключение Яндекс API: Вордстат, Яндекс Директ (v5/v501) и Яндекс Метрика.
 *
 *  Все токены сохраняются только на сервере в api/settings.json (в git не попадают)
 *  и не отображаются повторно в полях формы.
 *  На странице есть живая проверка всех трёх API и управление защищённым
 *  мостом /admin/ads-bridge.php для парсинга семантики и выгрузки черновиков РК.
 */

declare(strict_types=1);
require __DIR__ . '/_boot.php';

session_boot();
csrf_check();
$me = require_owner();

$now    = settings_all();
$error  = '';
$checks = [];

function ya_http(string $method, string $url, array $headers = [], ?string $body = null, int $timeout = 20): array
{
    $ch = curl_init($url);
    $opts = [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 10,
    ];
    if ($body !== null) {
        $opts[CURLOPT_POSTFIELDS] = $body;
    }
    curl_setopt_array($ch, $opts);
    $raw  = curl_exec($ch);
    $err  = curl_error($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if ($raw === false) {
        return ['ok' => false, 'code' => 0, 'error' => $err ?: 'сетевая ошибка', 'data' => null, 'raw' => ''];
    }
    $decoded = json_decode((string) $raw, true);
    return [
        'ok'    => $code >= 200 && $code < 300,
        'code'  => $code,
        'error' => '',
        'data'  => is_array($decoded) ? $decoded : null,
        'raw'   => (string) $raw,
    ];
}

function ya_parse_regions(string $raw): array
{
    $parts = preg_split('/[\s,;]+/', trim($raw)) ?: [];
    $ids   = [];
    foreach ($parts as $p) {
        if ($p !== '' && ctype_digit($p)) {
            $ids[] = (int) $p;
        }
    }
    return $ids ?: [14, 10819, 1];
}

function ya_mask_status(string $val): string
{
    if ($val === '') return 'не задан';
    $tail = mb_substr($val, -4);
    return 'сохранён (••••' . $tail . ') — впишите новый, чтобы заменить';
}

$action = post('action', 30);

if ($action === 'save') {
    $directToken = !empty($_POST['clear_direct_token'])
        ? ''
        : (post('direct_token', 300) !== '' ? post('direct_token', 300) : (string) ($now['direct_token'] ?? ''));

    $wordstatToken = !empty($_POST['clear_wordstat_token'])
        ? ''
        : (post('wordstat_token', 300) !== '' ? post('wordstat_token', 300) : (string) ($now['wordstat_token'] ?? ''));

    $wordstatCloudKey = !empty($_POST['clear_wordstat_cloud_key'])
        ? ''
        : (post('wordstat_cloud_key', 300) !== '' ? post('wordstat_cloud_key', 300) : (string) ($now['wordstat_cloud_key'] ?? ''));

    $metrikaToken = !empty($_POST['clear_metrika_token'])
        ? ''
        : (post('metrika_token', 300) !== '' ? post('metrika_token', 300) : (string) ($now['metrika_token'] ?? ''));

    $provider = post('wordstat_provider', 20) === 'cloud' ? 'cloud' : 'direct';
    $counter  = preg_replace('/\D+/', '', post('metrika_counter', 20)) ?: '113852042';
    $regions  = implode(', ', ya_parse_regions(post('wordstat_regions', 120)));

    $values = [
        'direct_token'       => $directToken,
        'direct_login'       => post('direct_login', 120),
        'direct_sandbox'     => !empty($_POST['direct_sandbox']),
        'wordstat_provider'  => $provider,
        'wordstat_token'     => $wordstatToken,
        'wordstat_cloud_key' => $wordstatCloudKey,
        'wordstat_folder_id' => post('wordstat_folder_id', 120),
        'wordstat_regions'   => $regions,
        'metrika_counter'    => $counter,
        'metrika_token'      => $metrikaToken,
    ];

    settings_save($values);
    flash('Настройки Яндекс API сохранены.');
    redirect('/admin/yandex.php');
}

if ($action === 'bridge_gen') {
    $key = 'kk_ya_' . bin2hex(random_bytes(24));
    settings_save(['ads_bridge_token' => $key]);
    flash('Новый ключ моста создан (скопируйте сейчас, позже он скроется): ' . $key);
    redirect('/admin/yandex.php');
}

if ($action === 'bridge_off') {
    settings_save(['ads_bridge_token' => '']);
    flash('Ключ моста удалён. Удалённый доступ через /admin/ads-bridge.php отключён.');
    redirect('/admin/yandex.php');
}

if ($action === 'check') {
    $now = settings_all();

    /* 1. Проверка Яндекс Директ API v5 */
    $dToken = (string) ($now['direct_token'] ?? '');
    if ($dToken === '') {
        $checks[] = ['name' => 'Яндекс Директ API v5', 'ok' => false, 'msg' => 'Токен не задан.'];
    } else {
        $host = !empty($now['direct_sandbox']) ? 'https://api-sandbox.direct.yandex.com' : 'https://api.direct.yandex.com';
        $headers = [
            'Authorization: Bearer ' . $dToken,
            'Accept-Language: ru',
            'Content-Type: application/json; charset=utf-8',
        ];
        if (!empty($now['direct_login'])) {
            $headers[] = 'Client-Login: ' . (string) $now['direct_login'];
        }
        $payload = json_encode([
            'method' => 'get',
            'params' => [
                'SelectionCriteria' => (object) [],
                'FieldNames'        => ['Id', 'Name', 'Status', 'State'],
                'Page'              => ['Limit' => 5],
            ],
        ], JSON_UNESCAPED_UNICODE);
        $r = ya_http('POST', $host . '/json/v5/campaigns', $headers, $payload);
        if ($r['ok'] && isset($r['data']['result'])) {
            $cnt  = count($r['data']['result']['Campaigns'] ?? []);
            $mode = !empty($now['direct_sandbox']) ? 'песочница' : 'боевой кабинет';
            $checks[] = ['name' => 'Яндекс Директ API v5', 'ok' => true, 'msg' => "Подключено ($mode). В выборке кампаний: $cnt."];
        } else {
            $err = $r['data']['error']['error_detail'] ?? $r['data']['error']['error_string'] ?? $r['error'] ?: ('HTTP ' . $r['code']);
            $checks[] = ['name' => 'Яндекс Директ API v5', 'ok' => false, 'msg' => 'Ошибка: ' . $err];
        }
    }

    /* 2. Проверка Яндекс Вордстат API */
    $wProv = (string) ($now['wordstat_provider'] ?? 'direct');
    $regs  = ya_parse_regions((string) ($now['wordstat_regions'] ?? '14, 10819, 1'));
    if ($wProv === 'cloud') {
        $ck = (string) ($now['wordstat_cloud_key'] ?? '');
        $fi = (string) ($now['wordstat_folder_id'] ?? '');
        if ($ck === '' || $fi === '') {
            $checks[] = ['name' => 'Яндекс Вордстат (Yandex Cloud)', 'ok' => false, 'msg' => 'Укажите API-ключ и Folder ID Yandex Cloud.'];
        } else {
            $payload = json_encode([
                'folderId'   => $fi,
                'phrase'     => 'каркасный дом',
                'numPhrases' => 5,
                'regions'    => array_map('strval', $regs),
            ], JSON_UNESCAPED_UNICODE);
            $r = ya_http('POST', 'https://searchapi.api.cloud.yandex.net/v2/wordstat/topRequests', [
                'Authorization: Api-Key ' . $ck,
                'Content-Type: application/json',
            ], $payload);
            if ($r['ok'] && is_array($r['data'])) {
                $total = $r['data']['totalCount'] ?? count($r['data']['topRequests'] ?? []);
                $checks[] = ['name' => 'Яндекс Вордстат (Yandex Cloud)', 'ok' => true, 'msg' => "Подключено. Тест «каркасный дом»: $total показов/мес."];
            } else {
                $err = $r['data']['message'] ?? $r['error'] ?: ('HTTP ' . $r['code']);
                $checks[] = ['name' => 'Яндекс Вордстат (Yandex Cloud)', 'ok' => false, 'msg' => 'Ошибка: ' . $err];
            }
        }
    } else {
        $wToken = (string) (($now['wordstat_token'] ?? '') !== '' ? $now['wordstat_token'] : ($now['direct_token'] ?? ''));
        if ($wToken === '') {
            $checks[] = ['name' => 'Яндекс Вордстат API', 'ok' => false, 'msg' => 'Токен Вордстата (и Директа) не задан.'];
        } else {
            $payload = json_encode([
                'phrase'     => 'каркасный дом',
                'numPhrases' => 5,
                'regions'    => $regs,
            ], JSON_UNESCAPED_UNICODE);
            $r = ya_http('POST', 'https://api.wordstat.yandex.net/v1/topRequests', [
                'Authorization: Bearer ' . $wToken,
                'Content-Type: application/json; charset=utf-8',
            ], $payload);
            if ($r['ok'] && is_array($r['data'])) {
                $total = $r['data']['totalCount'] ?? count($r['data']['topRequests'] ?? []);
                $checks[] = ['name' => 'Яндекс Вордстат API', 'ok' => true, 'msg' => "Подключено. Тест «каркасный дом»: $total показов/мес."];
            } else {
                $err = $r['data']['error']['message'] ?? $r['data']['message'] ?? $r['error'] ?: ('HTTP ' . $r['code'] . ' ' . mb_substr(strip_tags($r['raw']), 0, 140));
                $checks[] = ['name' => 'Яндекс Вордстат API', 'ok' => false, 'msg' => 'Ошибка: ' . $err];
            }
        }
    }

    /* 3. Проверка Яндекс Метрика API */
    $mToken   = (string) (($now['metrika_token'] ?? '') !== '' ? $now['metrika_token'] : ($now['direct_token'] ?? ''));
    $mCounter = (string) ($now['metrika_counter'] ?? '113852042');
    if ($mToken === '') {
        $checks[] = ['name' => 'Яндекс Метрика API', 'ok' => false, 'msg' => 'Токен Метрики (и Директа) не задан.'];
    } else {
        $r = ya_http('GET', 'https://api-metrika.yandex.net/management/v1/counter/' . rawurlencode($mCounter), [
            'Authorization: OAuth ' . $mToken,
        ]);
        if ($r['ok'] && isset($r['data']['counter'])) {
            $cName = (string) ($r['data']['counter']['name'] ?? $mCounter);
            $rg    = ya_http('GET', 'https://api-metrika.yandex.net/management/v1/counter/' . rawurlencode($mCounter) . '/goals', [
                'Authorization: OAuth ' . $mToken,
            ]);
            $gCnt  = ($rg['ok'] && isset($rg['data']['goals'])) ? count($rg['data']['goals']) : 0;
            $checks[] = ['name' => 'Яндекс Метрика API', 'ok' => true, 'msg' => "Счётчик #$mCounter («$cName») подключён. Целей: $gCnt."];
        } else {
            $err = $r['data']['message'] ?? $r['error'] ?: ('HTTP ' . $r['code']);
            $checks[] = ['name' => 'Яндекс Метрика API', 'ok' => false, 'msg' => 'Ошибка: ' . $err];
        }
    }
}

layout_head('Яндекс API — Вордстат, Директ и Метрика', $me, 'yandex.php');
flash_show();
if ($error) echo '<p class="flash flash--err">' . h($error) . '</p>';

if ($checks) {
    foreach ($checks as $c) {
        $cls = $c['ok'] ? 'flash' : 'flash flash--err';
        $ico = $c['ok'] ? '✓ ' : '✗ ';
        echo '<p class="' . $cls . '"><b>' . $ico . h($c['name']) . ':</b> ' . h($c['msg']) . '</p>';
    }
}

echo '<h1>Яндекс API: Вордстат, Директ и Метрика</h1>';
echo '<p class="muted lead-text">Подключение для парсинга семантики, сквозной аналитики и выгрузки черновиков кампаний в Яндекс Директ. Все токены хранятся только на этом сервере в закрытом файле <code>api/settings.json</code> и никогда не попадают в репозиторий.</p>';

echo '<form method="post" class="form card">' . csrf_field() . '<input type="hidden" name="action" value="save">';

/* ---------- 1. Яндекс Директ ---------- */
echo '<h2>1. Яндекс Директ API v5 / v501</h2>';
echo '<p class="muted">OAuth-токен приложения Яндекс ID с правом <code>direct:api</code> (oauth.yandex.ru). Если выданы права сразу на Директ, Вордстат и Метрику — один токен сработает для всех трёх сервисов.</p>';
echo '<label>OAuth-токен Директа<input type="password" name="direct_token" value="" autocomplete="new-password" placeholder="'
    . h(ya_mask_status((string) ($now['direct_token'] ?? '')))
    . '"><small>Токен не показывается. Пустое поле оставит прежний.</small></label>';
if (($now['direct_token'] ?? '') !== '') {
    echo '<label style="display:flex;align-items:center;gap:8px;font-weight:400;"><input type="checkbox" name="clear_direct_token" value="1" style="width:auto;min-height:auto;"> Очистить сохранённый токен Директа</label>';
}
echo '<label>Логин рекламодателя (Client-Login)<input name="direct_login" value="' . h((string) ($now['direct_login'] ?? '')) . '" autocomplete="off" placeholder="например, karkascomfort"><small>Обязательно, если токен агентский или на другого представителя; для своего аккаунта можно указать свой логин без @yandex.ru.</small></label>';
$isSandbox = !empty($now['direct_sandbox']);
echo '<label style="display:flex;align-items:center;gap:8px;font-weight:400;"><input type="checkbox" name="direct_sandbox" value="1"' . ($isSandbox ? ' checked' : '') . ' style="width:auto;min-height:auto;"> Режим песочницы Директа (api-sandbox.direct.yandex.com)</label>';

/* ---------- 2. Яндекс Вордстат ---------- */
echo '<h2>2. Яндекс Вордстат API</h2>';
echo '<p class="muted">Поддерживаются оба варианта: прямой официальный <b>Вордстат API</b> (<code>api.wordstat.yandex.net</code>, OAuth-токен) и <b>Yandex Cloud Search API v2</b> (<code>searchapi.api.cloud.yandex.net</code>, API-ключ + Folder ID).</p>';
$prov = (string) ($now['wordstat_provider'] ?? 'direct');
echo '<label>Источник Вордстата<select name="wordstat_provider">'
    . '<option value="direct"' . ($prov === 'direct' ? ' selected' : '') . '>Прямой Яндекс Вордстат API (api.wordstat.yandex.net, OAuth)</option>'
    . '<option value="cloud"'  . ($prov === 'cloud'  ? ' selected' : '') . '>Yandex Cloud Search API v2 (API-ключ + Folder ID)</option>'
    . '</select></label>';
echo '<label>OAuth-токен Вордстата (для прямого API)<input type="password" name="wordstat_token" value="" autocomplete="new-password" placeholder="'
    . h(($now['wordstat_token'] ?? '') !== '' ? ya_mask_status((string) $now['wordstat_token']) : 'можно оставить пустым — возьмётся токен Директа')
    . '"><small>Заполняйте, только если для Вордстата используется отдельный OAuth-токен.</small></label>';
if (($now['wordstat_token'] ?? '') !== '') {
    echo '<label style="display:flex;align-items:center;gap:8px;font-weight:400;"><input type="checkbox" name="clear_wordstat_token" value="1" style="width:auto;min-height:auto;"> Очистить отдельный токен Вордстата</label>';
}
echo '<label>API-ключ Yandex Cloud (только если выбран Cloud)<input type="password" name="wordstat_cloud_key" value="" autocomplete="new-password" placeholder="'
    . h(ya_mask_status((string) ($now['wordstat_cloud_key'] ?? '')))
    . '"><small>Сервисный аккаунт с ролью search-api.webSearch.user.</small></label>';
if (($now['wordstat_cloud_key'] ?? '') !== '') {
    echo '<label style="display:flex;align-items:center;gap:8px;font-weight:400;"><input type="checkbox" name="clear_wordstat_cloud_key" value="1" style="width:auto;min-height:auto;"> Очистить API-ключ Yandex Cloud</label>';
}
echo '<label>Folder ID Yandex Cloud (только если выбран Cloud)<input name="wordstat_folder_id" value="' . h((string) ($now['wordstat_folder_id'] ?? '')) . '" autocomplete="off" placeholder="b1g..."></label>';
echo '<label>Регионы парсинга по умолчанию (GeoID через запятую)<input name="wordstat_regions" value="' . h((string) ($now['wordstat_regions'] ?? '14, 10819, 1')) . '" placeholder="14, 10819, 1"><small>14 — Тверь, 10819 — Тверская область, 1 — Москва и МО, 213 — Москва.</small></label>';

/* ---------- 3. Яндекс Метрика ---------- */
echo '<h2>3. Яндекс Метрика API</h2>';
echo '<p class="muted">Счётчик сайта уже установлен в коде: <b>113852042</b>. Права OAuth-токена: <code>metrika:read</code> (и <code>metrika:write</code>, если нужно создавать цели через API).</p>';
echo '<label>Номер счётчика Метрики<input name="metrika_counter" value="' . h((string) ($now['metrika_counter'] ?? '113852042')) . '" required placeholder="113852042"></label>';
echo '<label>OAuth-токен Метрики<input type="password" name="metrika_token" value="" autocomplete="new-password" placeholder="'
    . h(($now['metrika_token'] ?? '') !== '' ? ya_mask_status((string) $now['metrika_token']) : 'можно оставить пустым — возьмётся токен Директа')
    . '"><small>Заполняйте, только если для Метрики отдельный токен.</small></label>';
if (($now['metrika_token'] ?? '') !== '') {
    echo '<label style="display:flex;align-items:center;gap:8px;font-weight:400;"><input type="checkbox" name="clear_metrika_token" value="1" style="width:auto;min-height:auto;"> Очистить отдельный токен Метрики</label>';
}

echo '<button class="btn" type="submit">Сохранить настройки</button></form>';

/* ---------- Проверка всех 3 API ---------- */
echo '<form method="post" class="card card--narrow">' . csrf_field() . '<input type="hidden" name="action" value="check">';
echo '<h2>Проверка подключений</h2>';
echo '<p class="muted">Проверит живые ответы сразу по трём каналам: список кампаний в Директе, тестовый запрос «каркасный дом» в Вордстате и цели счётчика в Метрике.</p>';
echo '<button class="btn btn--ghost" type="submit">Проверить все подключения</button></form>';

/* ---------- Мост для ИИ-агента и CLI karkas-ads ---------- */
$bridgeSet = ($now['ads_bridge_token'] ?? '') !== '';
$bridgeUrl = 'https://' . ($_SERVER['HTTP_HOST'] ?? 'xn--80aa2abbmnbmggrx.xn--p1ai') . '/admin/ads-bridge.php';
echo '<form method="post" class="card card--narrow">' . csrf_field();
echo '<h2>Мост для CLI и ИИ-агента</h2>';
echo '<p class="muted">Позволяет локальной утилите <code>karkas-ads</code> парсить Вордстат, читать Метрику и выгружать <b>черновики</b> РК в Директ без передачи OAuth-токенов в чат. Методы запуска, модерации и удаления кампаний аппаратно заблокированы в коде моста.</p>';
echo '<p class="muted">Адрес моста: <code>' . h($bridgeUrl) . '</code><br>Статус ключа: <b>' . ($bridgeSet ? h(ya_mask_status((string) $now['ads_bridge_token'])) : 'отключён') . '</b></p>';
echo '<button class="btn btn--ghost" type="submit" name="action" value="bridge_gen">' . ($bridgeSet ? 'Перевыпустить ключ моста' : 'Сгенерировать ключ моста') . '</button> ';
if ($bridgeSet) {
    echo '<button class="btn btn--ghost" type="submit" name="action" value="bridge_off">Отключить мост</button>';
}
echo '</form>';

layout_foot();
