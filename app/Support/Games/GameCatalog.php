<?php

declare(strict_types=1);

namespace App\Support\Games;

use Illuminate\Validation\Rule;

/**
 * Games with online tables. The rules run in packages/games-core; here is only what the portal needs to
 * open a room. `rules_id` and `rules_version` must exist in the module of the game.
 */
final class GameCatalog
{
    public const TRUCO = 'truco-gaucho';

    private const GAMES = [
        self::TRUCO => [
            'name' => 'Truco Gaúcho',
            'format' => 'individual',
            'seats' => 2,
            'rules_id' => 'truco-gaucho-1x1',
            'rules_version' => '2024.1',
        ],
    ];

    /** @return list<string> */
    public static function slugs(): array
    {
        return array_keys(self::GAMES);
    }

    /** @return array{name: string, format: string, seats: int, rules_id: string, rules_version: string} */
    public static function get(string $game): array
    {
        return self::GAMES[$game];
    }

    public static function name(string $game): string
    {
        return self::GAMES[$game]['name'] ?? $game;
    }

    /** @return array<string, list<mixed>> */
    public static function configRules(string $game): array
    {
        return match ($game) {
            self::TRUCO => ['target' => ['required', 'integer', Rule::in([12, 24])], 'flor' => ['required', 'boolean']],
            default => [],
        };
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    public static function config(string $game, array $validated): array
    {
        return match ($game) {
            self::TRUCO => ['target' => (int) $validated['target'], 'flor' => (bool) $validated['flor']],
            default => [],
        };
    }
}
