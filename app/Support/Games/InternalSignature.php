<?php

declare(strict_types=1);

namespace App\Support\Games;

/**
 * HMAC-SHA256 of the requests between Laravel and the game server. It covers the moment, the method, the
 * path and the body, so a captured request cannot be changed and stops working after a minute.
 * Mirrors services/game-server/src/signature.ts.
 */
final class InternalSignature
{
    public const TIMESTAMP_HEADER = 'X-Games-Timestamp';

    public const SIGNATURE_HEADER = 'X-Games-Signature';

    private const WINDOW_SECONDS = 60;

    private const MIN_SECRET_LENGTH = 32;

    public static function secret(): ?string
    {
        $secret = config('games.server.secret');

        return is_string($secret) && strlen($secret) >= self::MIN_SECRET_LENGTH ? $secret : null;
    }

    public static function sign(string $secret, string $timestamp, string $method, string $path, string $body): string
    {
        return hash_hmac('sha256', implode("\n", [$timestamp, strtoupper($method), $path, $body]), $secret);
    }

    public static function valid(string $secret, ?string $timestamp, ?string $signature, string $method, string $path, string $body): bool
    {
        return $timestamp !== null && $signature !== null && ctype_digit($timestamp)
            && abs(now()->getTimestamp() - (int) $timestamp) <= self::WINDOW_SECONDS
            && hash_equals(self::sign($secret, $timestamp, $method, $path, $body), $signature);
    }
}
