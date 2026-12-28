<?php
/*  HTTP API ИИ-консультанта для MAX Mini App (/max-app/).
 *  Принимает POST JSON: { messages: [{role, content}], user_name?: string, max_init_data?: string }
 *  Возвращает JSON: { ok: true, reply: "...", mode: "llm"|"kb", projects: [...], actions: [...] }
 */

declare(strict_types=1);
date_default_timezone_set('Europe/Moscow');

ini_set('log_errors', '1');
ini_set('display_errors', '0');
ini_set('error_log', __DIR__ . '/admin-error.log');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Только POST'], JSON_UNESCAPED_UNICODE);
    exit;
}

require_once __DIR__ . '/ai-consultant.php';

$conf = is_file(__DIR__ . '/config.php') ? (array) require __DIR__ . '/config.php' : [];
if (is_file(__DIR__ . '/settings.json')) {
    $ov = json_decode((string) file_get_contents(__DIR__ . '/settings.json'), true);
    if (is_array($ov)) $conf = array_merge($conf, $ov);
}

/* Простая защита от флуда: не более 30 сообщений в час с одного IP */
$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
$rlFile = sys_get_temp_dir() . '/kk_ai_rl_' . md5($ip) . '.json';
$now = time();
$hits = is_file($rlFile) ? (json_decode((string) @file_get_contents($rlFile), true) ?: []) : [];
$hits = array_values(array_filter($hits, static fn($t) => is_int($t) && ($now - $t) < 3600));
if (count($hits) >= 40) {
    http_response_code(429);
    echo json_encode(['ok' => false, 'error' => 'Слишком много вопросов подряд. Подождите пару минут или напишите нам напрямую в личку MAX.'], JSON_UNESCAPED_UNICODE);
    exit;
}
$hits[] = $now;
@file_put_contents($rlFile, json_encode($hits), LOCK_EX);

$raw = file_get_contents('php://input') ?: '';
$req = json_decode($raw, true);
if (!is_array($req)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Неверный формат запроса'], JSON_UNESCAPED_UNICODE);
    exit;
}

$messages = [];
if (!empty($req['messages']) && is_array($req['messages'])) {
    foreach (array_slice($req['messages'], -10) as $m) {
        if (!is_array($m)) continue;
        $role = ($m['role'] ?? '') === 'assistant' ? 'assistant' : 'user';
        $text = trim((string) ($m['content'] ?? ''));
        if ($text !== '') $messages[] = ['role' => $role, 'content' => mb_substr($text, 0, 1000)];
    }
} elseif (!empty($req['message'])) {
    $messages[] = ['role' => 'user', 'content' => mb_substr(trim((string) $req['message']), 0, 1000)];
}

if (!$messages) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Напишите ваш вопрос'], JSON_UNESCAPED_UNICODE);
    exit;
}

$res = ai_consultant_reply($conf, $messages, [
    'user_name' => trim((string) ($req['user_name'] ?? '')),
]);

echo json_encode([
    'ok'       => !empty($res['ok']),
    'reply'    => (string) ($res['reply'] ?? ''),
    'mode'     => (string) ($res['mode'] ?? 'kb'),
    'projects' => $res['projects'] ?? [],
    'actions'  => $res['actions'] ?? [],
    'error'    => (string) ($res['error'] ?? ''),
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
