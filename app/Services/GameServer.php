<?php

declare(strict_types=1);

namespace App\Services;

use App\Support\Games\InternalSignature;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Laravel's side of the game server: state and notices. Every call is short and may fail: the database
 * decides, and the server also checks it by itself (every stored action and every few seconds).
 */
final class GameServer
{
    private const READY_CACHE = 'games.server.ready';

    /** Answers from a short cache, so an offline server does not slow the pages down. */
    public function ready(): bool
    {
        if (InternalSignature::secret() === null) {
            return false;
        }

        return Cache::remember(self::READY_CACHE, 5, fn (): bool => ($this->stats()['ready'] ?? false) === true);
    }

    /** @return array<string, mixed>|null Null when the server does not answer. */
    public function stats(): ?array
    {
        return $this->call('GET', '/internal/stats');
    }

    /**
     * Tells the server that the database changed: these rooms (someone sat or left, cancelled, closed) and,
     * with `$lobby`, the list of the hall.
     *
     * @param  list<string>  $rooms
     */
    public function refresh(array $rooms, bool $lobby = false): bool
    {
        return ($rooms === [] && ! $lobby) || $this->call('POST', '/internal/refresh', ['rooms' => $rooms, 'lobby' => $lobby]) !== null;
    }

    /**
     * Public tables with a free seat whose host is there right now, the oldest first.
     *
     * @return list<string>
     */
    public function openTables(): array
    {
        $tables = $this->call('GET', '/internal/lobby')['tables'] ?? [];

        return is_array($tables) ? array_values(array_filter($tables, is_string(...))) : [];
    }

    /**
     * @param  array<string, mixed>|null  $data
     * @return array<string, mixed>|null
     */
    private function call(string $method, string $path, ?array $data = null): ?array
    {
        $secret = InternalSignature::secret();
        if ($secret === null) {
            return null;
        }

        $body = $data === null ? '' : (string) json_encode($data);
        $timestamp = (string) now()->getTimestamp();

        try {
            $response = Http::timeout(config('games.server.timeout'))->connectTimeout(1)->withHeaders([
                InternalSignature::TIMESTAMP_HEADER => $timestamp,
                InternalSignature::SIGNATURE_HEADER => InternalSignature::sign($secret, $timestamp, $method, $path, $body),
            ])->withBody($body, 'application/json')->send($method, rtrim((string) config('games.server.internal_url'), '/').$path);

            return $response->successful() ? (array) $response->json() : null;
        } catch (Throwable) {
            return null;
        }
    }
}
