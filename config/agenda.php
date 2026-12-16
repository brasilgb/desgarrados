<?php

/*
 * Motor de importação da Agenda Regional (DESG-22). Nada é publicado sem revisão enquanto
 * AGENDA_AUTO_PUBLISH for false; mesmo ligado, só vale para fontes oficiais aprovadas no painel.
 */
return [
    'auto_publish_enabled' => (bool) env('AGENDA_AUTO_PUBLISH', false),

    // Cliente genérico: o importador não se identifica com dados de pessoas nem do servidor.
    'user_agent' => env('AGENDA_USER_AGENT', 'Mozilla/5.0 (compatible; AgendaImporter/1.0)'),

    'max_bytes' => (int) env('AGENDA_MAX_BYTES', 2 * 1024 * 1024),
    'max_redirects' => 3,
    'max_events_per_import' => 1000,

    // Intervalo mínimo entre dois pedidos ao mesmo domínio, em segundos.
    'host_interval_seconds' => (int) env('AGENDA_HOST_INTERVAL', 10),

    // "Divulgue seu evento" (DESG-23): limites por IP e por e-mail, validade do link e prazos de limpeza.
    'submissions' => [
        'per_ip_hour' => (int) env('AGENDA_ENVIOS_POR_IP', 5),
        'per_email_day' => (int) env('AGENDA_ENVIOS_POR_EMAIL', 3),
        'resend_per_ip_hour' => (int) env('AGENDA_REENVIOS_POR_IP', 10),
        'resend_per_email_hour' => (int) env('AGENDA_REENVIOS_POR_EMAIL', 3),
        // Todas as mensagens a um mesmo endereço, somando envios e reenvios.
        'messages_per_email_day' => (int) env('AGENDA_MENSAGENS_POR_EMAIL', 6),
        'token_hours' => (int) env('AGENDA_LINK_HORAS', 24),
        'abandoned_days' => (int) env('AGENDA_ABANDONADOS_DIAS', 7),
        'contact_days' => (int) env('AGENDA_CONTATO_DIAS', 90),
    ],

    'timezone' => 'America/Sao_Paulo',
];
