<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\PortalSetting;
use App\Services\GameServer;

/** The switch of the online tables and whether they can be used right now. */
final class Multiplayer
{
    public const ENABLED = 'games_multiplayer_enabled';

    public function __construct(private readonly GameServer $server) {}

    public function enabled(): bool
    {
        return PortalSetting::query()->whereKey(self::ENABLED)->value('value') === '1';
    }

    public function setEnabled(bool $enabled): void
    {
        PortalSetting::query()->updateOrCreate(['key' => self::ENABLED], ['value' => $enabled ? '1' : '0']);
    }

    /** @return 'available'|'disabled'|'offline' */
    public function status(): string
    {
        return match (true) {
            ! $this->enabled() => 'disabled',
            ! $this->server->ready() => 'offline',
            default => 'available',
        };
    }

    /** Address the browser connects to. Defaults to a path of the portal itself, for a reverse proxy. */
    public function publicUrl(): string
    {
        $configured = config('games.server.public_url');

        return filled($configured)
            ? (string) $configured
            : (string) preg_replace('/^http/', 'ws', rtrim((string) config('app.url'), '/')).'/ws/jogos';
    }
}
