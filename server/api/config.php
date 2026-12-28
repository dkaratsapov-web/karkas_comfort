<?php
/*  Настройки приёма заявок. Правится прямо на хостинге — код трогать не нужно.
    После изменений ничего пересобирать не надо.                              */

return [
    // Куда отправлять заявки. Можно несколько адресов через запятую.
    'to'            => 'karkascomfort@yandex.ru',

    // Адрес отправителя. ВАЖНО: домен должен совпадать с сайтом,
    // иначе почта Яндекса и Mail.ru отправит письма в спам.
    'from'          => 'site@xn--80aa2abbmnbmggrx.xn--p1ai',
    'from_name'     => 'Сайт Каркас Комфорт',

    'subject'       => 'Заявка с сайта каркаскомфорт.рф',

    // Через какой ящик отправлять письма. На VPS своей почтовой службы нет,
    // поэтому письма уходят через обычный ящик компании, как из почтовой
    // программы. Пустой 'smtp_host' оставляет старый путь — функцию mail(),
    // она работает на обычном хостинге. Пароль — для внешнего приложения:
    // у Яндекса это Яндекс ID → Безопасность → Пароли приложений.
    // Проще всего заполнить в админке: «Настройки заявок».
    'smtp_host'     => '',
    'smtp_port'     => 465,         // 465 — шифрование сразу, 587 — STARTTLS
    'smtp_user'     => '',
    'smtp_pass'     => '',

    // Дублировать заявки в Telegram — необязательно.
    // Токен получить у @BotFather, chat_id — у @userinfobot.
    // Для группы: добавьте бота в группу и возьмите её chat_id (начинается с -100).
    'telegram_token'   => '',
    'telegram_chat_id' => '',

    // Дублировать заявки в MAX — необязательно.
    // Бот заводится в MAX, токен берётся там же. Адресат: chat_id для
    // группы или канала, user_id для личного диалога — заполняется одно.
    // Оба значения проще получить кнопкой в админке: «Настройки заявок».
    'max_token'        => '',
    'max_bot_username' => '',
    'max_chat_id'      => '',
    'max_user_id'      => '',

    // Отправка заявки в CRM — необязательно.
    // 'crm_webhook' — адрес входящего вебхука (Битрикс24: «CRM → Настройки → Вебхуки»,
    // amoCRM: «Настройки → Интеграции → Входящий вебхук»).
    // 'crm_format':
    //   'json' — тело запроса JSON (подходит большинству сервисов и Make/n8n);
    //   'form' — обычная форма application/x-www-form-urlencoded (амоCRM-вебхуки, Битрикс24).
    // 'crm_fields' — соответствие имён: слева поле CRM, справа поле заявки.
    'crm_webhook'   => '',
    'crm_format'    => 'json',
    'crm_fields'    => [
        'name'    => 'name',
        'phone'   => 'phone',
        'comment' => 'message',
        'source'  => 'page',
    ],

    // Файл, куда пишутся все заявки (на случай проблем с почтой).
    // Лежит рядом со скриптом и закрыт от посторонних через .htaccess.
    'log_file'      => __DIR__ . '/leads.csv',

    // Защита от спама: не больше N заявок с одного IP за час.
    'rate_limit'    => 5,

    // Интеграции Яндекс API (заполняются владельцем в админке: «Настройки → Яндекс API»).
    // Токены хранятся только на сервере в api/settings.json и никогда не коммитятся в git.
    'direct_token'      => '',
    'direct_login'      => '',
    'direct_sandbox'    => false,
    'wordstat_provider' => 'direct',      // 'direct' (api.wordstat.yandex.net) или 'cloud' (Yandex Cloud Search API v2)
    'wordstat_token'    => '',            // пусто = использовать direct_token
    'wordstat_cloud_key'=> '',
    'wordstat_folder_id'=> '',
    'wordstat_regions'  => '14, 10819, 1', // Тверь, Тверская область, Москва и МО
    'metrika_counter'   => '113852042',
    'metrika_token'     => '',            // пусто = использовать direct_token
    'ads_bridge_token'  => '',            // Bearer-ключ для защищённого CLI-моста /admin/ads-bridge.php

    // ИИ-консультант в MAX Mini App (/api/max-ai.php) и в чате бота MAX (max-bot.php).
    // Ключи хранятся только на сервере в api/settings.json и никогда не коммитятся в git.
    'ai_provider'       => 'openai',      // 'openai' (ProxyAPI / VseGPT / DeepSeek / OpenRouter), 'yandex' (YandexGPT) или 'builtin'
    'ai_base_url'       => 'https://api.proxyapi.ru/openai/v1',
    'ai_model'          => 'gpt-4o-mini', // или 'deepseek-chat', 'yandexgpt/latest'
    'ai_api_key'        => '',            // если пусто — работает умная встроенная база знаний по данным сайта
    'ai_folder_id'      => '',            // нужен только для YandexGPT (Yandex Cloud)
    'ai_bot_auto_reply' => true,          // отвечать клиентам в личке бота MAX через ИИ-консультанта
    'ai_system_extra'   => '',            // доп. инструкции владельца для ИИ (акции, график, акценты)
];
