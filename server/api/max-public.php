<?php
/*  Публичный идентификатор бота MAX (только username, без секретов).
 *  Нужен смарт-мосту /go-max/, чтобы всегда знать актуальный @bot из админки
 *  (api/settings.json) без ручной правки site.json.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=300');

$conf = is_file(__DIR__ . '/config.php') ? (array) require __DIR__ . '/config.php' : [];
$saved = is_file(__DIR__ . '/settings.json')
    ? (json_decode((string) file_get_contents(__DIR__ . '/settings.json'), true) ?: [])
    : [];
$all = array_merge($conf, is_array($saved) ? $saved : []);
$bot = ltrim(trim((string) ($all['max_bot_username'] ?? '')), '@');

echo json_encode(['ok' => true, 'bot' => $bot], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
