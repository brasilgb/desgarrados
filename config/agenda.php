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

    'timezone' => 'America/Sao_Paulo',
];
