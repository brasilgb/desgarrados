<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\PortalSetting;

/** The switch of the classification and its parameters. While it is off, no match is worth points. */
final class RankingSettings
{
    public const ENABLED = 'games_ranking_enabled';

    public const PARAMETERS = 'games_ranking_parameters';

    public const KEYS = [self::ENABLED, self::PARAMETERS];

    public function enabled(): bool
    {
        return PortalSetting::query()->whereKey(self::ENABLED)->value('value') === '1';
    }

    public function setEnabled(bool $enabled): void
    {
        PortalSetting::query()->updateOrCreate(['key' => self::ENABLED], ['value' => $enabled ? '1' : '0']);
    }

    /** @return array{initial_rating: int, k_factor: int, min_matches: int, opponent_limit: int|null} */
    public function parameters(): array
    {
        $saved = json_decode((string) PortalSetting::query()->whereKey(self::PARAMETERS)->value('value'), true);
        $values = (is_array($saved) ? $saved : []) + config('games.ranking');

        return [
            'initial_rating' => (int) $values['initial_rating'],
            'k_factor' => (int) $values['k_factor'],
            'min_matches' => (int) $values['min_matches'],
            'opponent_limit' => $values['opponent_limit'] === null ? null : (int) $values['opponent_limit'],
        ];
    }

    /** @param array{initial_rating: int, k_factor: int, min_matches: int, opponent_limit: int|null} $parameters */
    public function setParameters(array $parameters): void
    {
        PortalSetting::query()->updateOrCreate(['key' => self::PARAMETERS], ['value' => json_encode($parameters, JSON_THROW_ON_ERROR)]);
    }
}
