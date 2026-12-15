<?php

/*
 * Online tables (DESG-10) and their public hall (DESG-12). The game server is a separate Node.js service (services/game-server). Without
 * the shared secret the internal endpoints answer 404 and the multiplayer stays unavailable; the rest of
 * the portal and the games against the computer do not depend on any of this.
 */
return [
    'server' => [
        // Signs the requests between Laravel and the game server, in both directions.
        'secret' => env('GAMES_INTERNAL_SECRET'),
        // Internal address of the game server (health and control). Never published.
        'internal_url' => env('GAMES_SERVER_INTERNAL_URL', 'http://game-server:8091'),
        // Address the browser opens (ws:// or wss://).
        'public_url' => env('GAMES_WS_URL'),
        'timeout' => (float) env('GAMES_SERVER_TIMEOUT', 2),
    ],

    // How long a table waits for its first match to start.
    'invite_minutes' => (int) env('GAMES_INVITE_MINUTES', 60),

    // Life of the ticket that opens one connection. Each ticket works once.
    'ticket_seconds' => (int) env('GAMES_TICKET_SECONDS', 60),

    // Life of the pass that counts a player as present in the hall. It opens no table, and it is reused by the
    // page when the connection drops.
    'lobby_pass_seconds' => (int) env('GAMES_LOBBY_PASS_SECONDS', 600),

    // Life of the temporary session of a guest, kept in an encrypted HttpOnly cookie.
    'guest_session_hours' => (int) env('GAMES_GUEST_SESSION_HOURS', 24),

    // Rooms waiting or playing at the same time, per player.
    'max_active_rooms' => (int) env('GAMES_MAX_ACTIVE_ROOMS', 3),

    // A finished match can have a rematch for this long.
    'rematch_minutes' => (int) env('GAMES_REMATCH_MINUTES', 30),

    // The detailed history of a match (nicknames, actions, cards) is deleted after this, for guests and
    // registered players alike, and so are the reports already decided. Only the totals of the players stay (player_game_stats).
    'retention_days' => max(1, (int) env('GAMES_RETENTION_DAYS', 30)),

    // A match with no action for this long is closed without a winner (the game server was off).
    'stale_match_hours' => (int) env('GAMES_STALE_MATCH_HOURS', 24),
];
