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

    public const INDIVIDUAL = 'individual';

    public const PAIRS = 'duplas';

    /** In front of the host, who always has seat 0. */
    public const PARTNER_SEAT = 2;

    private const GAMES = [
        self::TRUCO => [
            'name' => 'Truco Gaúcho',
            'formats' => [
                'individual' => ['label' => 'Individual', 'seats' => 2, 'rules_id' => 'truco-gaucho-1x1', 'rules_version' => '2024.1'],
                'duplas' => ['label' => 'Em duplas', 'seats' => 4, 'rules_id' => 'truco-gaucho-2x2', 'rules_version' => '2024.1'],
            ],
        ],
    ];

    /** @return list<string> */
    public static function slugs(): array
    {
        return array_keys(self::GAMES);
    }

    /** @return list<string> Of one game, or of all of them. */
    public static function formats(?string $game = null): array
    {
        return array_values(array_unique(array_merge(...array_map(fn (array $item): array => array_keys($item['formats']), array_values($game === null ? self::GAMES : [self::GAMES[$game]])))));
    }

    /** @return array{label: string, seats: int, rules_id: string, rules_version: string} */
    public static function format(string $game, string $format): array
    {
        return self::GAMES[$game]['formats'][$format];
    }

    public static function formatLabel(string $game, string $format): string
    {
        return self::GAMES[$game]['formats'][$format]['label'] ?? $format;
    }

    public static function seats(string $game, string $format): int
    {
        return self::format($game, $format)['seats'];
    }

    /** Partners face each other: seats 0 and 2 against 1 and 3. In 1×1 the team is the seat. */
    public static function team(int $seat): int
    {
        return $seat % 2;
    }

    /** @return list<int> The seats in the order they are given to who does not choose: first the partner of the host. */
    public static function seatOrder(int $seats): array
    {
        return $seats === 2 ? [1] : [self::PARTNER_SEAT, 1, 3];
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

    /**
     * The rules chosen for a table, in words.
     *
     * @param  array<string, mixed>  $config
     */
    public static function configText(string $game, array $config): string
    {
        return match ($game) {
            self::TRUCO => "Partidas de {$config['target']} tentos, ".($config['flor'] ? 'com flor' : 'sem flor').'.',
            default => '',
        };
    }
}
