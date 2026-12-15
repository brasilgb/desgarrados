<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\PortalSetting;
use App\Services\GameServer;

/** The switch of the online tables and whether they can be used right now. */
final class Multiplayer
{
    public const ENABLED = 'games_multiplayer_enabled';

    /** The hall with the public tables. Depends on the switch above. */
    public const LOBBY_ENABLED = 'games_lobby_enabled';

    public const KEYS = [self::ENABLED, self::LOBBY_ENABLED];

    public function __construct(private readonly GameServer $server) {}

    public function enabled(): bool
    {
        return $this->read(self::ENABLED);
    }

    public function setEnabled(bool $enabled): void
    {
        $this->write(self::ENABLED, $enabled);
    }

    /** Its own switch, whatever the state of the online tables. */
    public function lobbySwitch(): bool
    {
        return $this->read(self::LOBBY_ENABLED);
    }

    public function lobbyEnabled(): bool
    {
        return PortalSetting::query()->whereKey(self::KEYS)->where('value', '1')->count() === count(self::KEYS);
    }

    public function setLobbyEnabled(bool $enabled): void
    {
        $this->write(self::LOBBY_ENABLED, $enabled);
    }

    /** @return 'available'|'disabled'|'offline' */
    public function lobbyStatus(): string
    {
        return match (true) {
            ! $this->lobbyEnabled() => 'disabled',
            ! $this->server->ready() => 'offline',
            default => 'available',
        };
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

    private function read(string $key): bool
    {
        return PortalSetting::query()->whereKey($key)->value('value') === '1';
    }

    private function write(string $key, bool $enabled): void
    {
        PortalSetting::query()->updateOrCreate(['key' => $key], ['value' => $enabled ? '1' : '0']);
    }
}
