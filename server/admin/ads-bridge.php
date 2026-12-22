<?php
/*  Защищённый API-мост для локального CLI (karkas-ads) и ИИ-агентов
 *  контекстной рекламы («Каркас Комфорт»).
 *
 *  Авторизация: строго Bearer-токен из api/settings.json (ads_bridge_token).
 *  По умолчанию отключён (пустой ключ = 403).
 *
 *  Аппаратные предохранители:
 *  - НЕ отдаёт наружу сохранённые OAuth/API-токены.
 *  - В Яндекс Директе ЖЁСТКО ЗАБЛОКИРОВАНЫ методы запуска, модерации,
 *    удаления и разархивации (resume, moderate, delete, unarchive) —
 *    выгрузка возможна только в черновик / чтение / минусацию.
 */

declare(strict_types=1);
require __DIR__ . '/_boot.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function bridge_fail(int $code, string $message, array $extra = []): void
{
    http_response_code($code);
    echo json_encode(array_merge(['ok' => false, 'error' => $message], $extra), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function bridge_ok(array $payload): void
{
    echo json_encode(array_merge(['ok' => true], $payload), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function bridge_http(string $method, string $url, array $headers = [], ?string $body = null, int $timeout = 45): array
{
    $ch = curl_init($url);
    $opts = [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HEADER         => true,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 12,
    ];
    if ($body !== null) {
        $opts[CURLOPT_POSTFIELDS] = $body;
    }
    curl_setopt_array($ch, $opts);
    $raw = curl_exec($ch);
    $err = curl_error($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $hdrSize = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    curl_close($ch);
    if ($raw === false) {
        return ['ok' => false, 'code' => 0, 'error' => $err ?: 'curl_error', 'body' => '', 'headers' => ''];
    }
    return [
        'ok'      => $code >= 200 && $code < 300,
        'code'    => $code,
        'error'   => '',
        'headers' => substr((string) $raw, 0, $hdrSize),
        'body'    => substr((string) $raw, $hdrSize),
    ];
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    bridge_fail(405, 'Method Not Allowed');
}

$now    = settings_all();
$secret = (string) ($now['ads_bridge_token'] ?? '');
if ($secret === '') {
    bridge_fail(403, 'Мост отключён: сгенерируйте ключ в админке /admin/yandex.php');
}

$auth = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
if (!preg_match('/^Bearer\s+(.+)$/i', trim($auth), $m) || !hash_equals($secret, trim($m[1]))) {
    bridge_fail(401, 'Неверный ключ авторизации моста');
}

$input = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) {
    bridge_fail(400, 'Ожидается JSON в теле запроса');
}

$action = (string) ($input['action'] ?? '');

/* ---------- 1. ping / статус (без раскрытия токенов) ---------- */
if ($action === 'ping') {
    bridge_ok([
        'direct_configured'   => ($now['direct_token'] ?? '') !== '',
        'direct_login'        => (string) ($now['direct_login'] ?? ''),
        'direct_sandbox'      => !empty($now['direct_sandbox']),
        'wordstat_provider'   => (string) ($now['wordstat_provider'] ?? 'direct'),
        'wordstat_configured' => ($now['wordstat_provider'] ?? 'direct') === 'cloud'
            ? (($now['wordstat_cloud_key'] ?? '') !== '' && ($now['wordstat_folder_id'] ?? '') !== '')
            : ((($now['wordstat_token'] ?? '') !== '') || (($now['direct_token'] ?? '') !== '')),
        'wordstat_regions'    => (string) ($now['wordstat_regions'] ?? '14, 10819, 1'),
        'metrika_counter'     => (string) ($now['metrika_counter'] ?? '113852042'),
        'metrika_configured'  => ((($now['metrika_token'] ?? '') !== '') || (($now['direct_token'] ?? '') !== '')),
    ]);
}

/* ---------- 2. Яндекс Вордстат (прямой API или Yandex Cloud v2) ---------- */
if ($action === 'wordstat') {
    $endpoint = (string) ($input['endpoint'] ?? 'topRequests');
    $allowed  = ['topRequests', 'regions', 'dynamics', 'userInfo', 'getRegionsTree'];
    if (!in_array($endpoint, $allowed, true)) {
        bridge_fail(400, 'Недопустимый метод Вордстата');
    }
    $params = is_array($input['params'] ?? null) ? $input['params'] : [];
    $prov   = (string) ($now['wordstat_provider'] ?? 'direct');

    if ($prov === 'cloud') {
        $ck = (string) ($now['wordstat_cloud_key'] ?? '');
        $fi = (string) ($now['wordstat_folder_id'] ?? '');
        if ($ck === '' || $fi === '') {
            bridge_fail(400, 'Не настроены API-ключ и Folder ID Yandex Cloud');
        }
        $params['folderId'] = $fi;
        if (isset($params['regions']) && is_array($params['regions'])) {
            $params['regions'] = array_map('strval', $params['regions']);
        }
        $r = bridge_http(
            'POST',
            'https://searchapi.api.cloud.yandex.net/v2/wordstat/' . $endpoint,
            ['Authorization: Api-Key ' . $ck, 'Content-Type: application/json'],
            json_encode($params, JSON_UNESCAPED_UNICODE)
        );
    } else {
        $wToken = (string) (($now['wordstat_token'] ?? '') !== '' ? $now['wordstat_token'] : ($now['direct_token'] ?? ''));
        if ($wToken === '') {
            bridge_fail(400, 'Токен Вордстата не настроен');
        }
        if (isset($params['regions']) && is_array($params['regions'])) {
            $params['regions'] = array_map('intval', $params['regions']);
        }
        $r = bridge_http(
            'POST',
            'https://api.wordstat.yandex.net/v1/' . $endpoint,
            ['Authorization: Bearer ' . $wToken, 'Content-Type: application/json; charset=utf-8'],
            json_encode($params, JSON_UNESCAPED_UNICODE)
        );
    }

    $data = json_decode($r['body'], true);
    if (!$r['ok']) {
        bridge_fail($r['code'] ?: 502, 'Ошибка Вордстата', ['upstream' => $data ?? mb_substr($r['body'], 0, 500)]);
    }
    bridge_ok(['provider' => $prov, 'data' => $data ?? $r['body']]);
}

/* ---------- 3. Яндекс Метрика (GET чтение + создание целей POST /goals) ---------- */
if ($action === 'metrika') {
    $mToken = (string) (($now['metrika_token'] ?? '') !== '' ? $now['metrika_token'] : ($now['direct_token'] ?? ''));
    if ($mToken === '') {
        bridge_fail(400, 'Токен Метрики не настроен');
    }
    $method = strtoupper((string) ($input['method'] ?? 'GET'));
    $path   = (string) ($input['path'] ?? '');
    if ($path === '' || $path[0] !== '/' || strpos($path, '..') !== false) {
        bridge_fail(400, 'Некорректный путь Метрики');
    }
    if ($method === 'GET') {
        $r = bridge_http('GET', 'https://api-metrika.yandex.net' . $path, ['Authorization: OAuth ' . $mToken]);
    } elseif ($method === 'POST' && preg_match('#^/management/v1/counter/\d+/goals$#', $path)) {
        $body = json_encode($input['body'] ?? [], JSON_UNESCAPED_UNICODE);
        $r = bridge_http('POST', 'https://api-metrika.yandex.net' . $path, [
            'Authorization: OAuth ' . $mToken,
            'Content-Type: application/json; charset=utf-8',
        ], $body);
    } else {
        bridge_fail(403, 'Разрешено только чтение (GET) и создание целей (POST /goals)');
    }
    $data = json_decode($r['body'], true);
    if (!$r['ok']) {
        bridge_fail($r['code'] ?: 502, 'Ошибка Метрики', ['upstream' => $data ?? mb_substr($r['body'], 0, 500)]);
    }
    bridge_ok(['data' => $data ?? $r['body']]);
}

/* ---------- 4. Яндекс Директ API v5 / v501 + Reports API ---------- */
if ($action === 'direct') {
    $dToken = (string) ($now['direct_token'] ?? '');
    if ($dToken === '') {
        bridge_fail(400, 'Токен Директа не настроен');
    }
    $host = !empty($now['direct_sandbox']) ? 'https://api-sandbox.direct.yandex.com' : 'https://api.direct.yandex.com';
    $service = strtolower((string) ($input['service'] ?? ''));
    $ver     = ((string) ($input['version'] ?? 'v5')) === 'v501' ? 'v501' : 'v5';

    $allowedServices = [
        'campaigns', 'adgroups', 'ads', 'keywords', 'keywordbids',
        'sitelinks', 'adextensions', 'bidmodifiers', 'dictionaries',
        'clients', 'vcards', 'retargetinglists', 'audiencetargets', 'reports',
    ];
    if (!in_array($service, $allowedServices, true)) {
        bridge_fail(400, 'Сервис Директа не разрешён: ' . $service);
    }

    $headers = [
        'Authorization: Bearer ' . $dToken,
        'Accept-Language: ru',
        'Content-Type: application/json; charset=utf-8',
    ];
    if (!empty($now['direct_login'])) {
        $headers[] = 'Client-Login: ' . (string) $now['direct_login'];
    }

    if ($service === 'reports') {
        $headers[] = 'returnMoneyInMicros: false';
        $headers[] = 'skipReportHeader: true';
        $headers[] = 'skipReportSummary: true';
        if (!empty($input['processing_mode'])) {
            $headers[] = 'processingMode: ' . preg_replace('/[^a-z]/i', '', (string) $input['processing_mode']);
        }
        $body = json_encode($input['body'] ?? [], JSON_UNESCAPED_UNICODE);
        $r = bridge_http('POST', $host . '/json/v5/reports', $headers, $body, 55);
        if (!$r['ok'] && $r['code'] !== 201 && $r['code'] !== 202) {
            bridge_fail($r['code'] ?: 502, 'Ошибка Reports API', ['upstream' => mb_substr($r['body'], 0, 500)]);
        }
        bridge_ok(['http_code' => $r['code'], 'tsv' => $r['body']]);
    }

    $method = strtolower((string) ($input['method'] ?? 'get'));
    $blockedMethods = ['resume', 'moderate', 'delete', 'unarchive'];
    if (in_array($method, $blockedMethods, true)) {
        bridge_fail(403, 'Метод "' . $method . '" заблокирован предохранителем моста (только черновики, чтение и пауза)');
    }
    $allowedMethods = ['get', 'add', 'update', 'set', 'suspend', 'setauto'];
    if (!in_array($method, $allowedMethods, true)) {
        bridge_fail(400, 'Недопустимый метод Директа: ' . $method);
    }

    $payload = json_encode([
        'method' => $method,
        'params' => $input['params'] ?? (object) [],
    ], JSON_UNESCAPED_UNICODE);

    $r = bridge_http('POST', $host . '/json/' . $ver . '/' . $service, $headers, $payload, 45);
    $data = json_decode($r['body'], true);
    if (!$r['ok'] || isset($data['error'])) {
        bridge_fail($r['code'] ?: 502, 'Ошибка Директа API', ['upstream' => $data ?? mb_substr($r['body'], 0, 500)]);
    }
    bridge_ok(['data' => $data]);
}

bridge_fail(400, 'Неизвестное действие: ' . $action);
