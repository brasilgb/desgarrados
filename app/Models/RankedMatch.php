<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * What one match did to a ladder. Lives as long as the match; the order of the ids is the order of the points.
 *
 * @property int $id
 * @property int $rating_ladder_id
 * @property int $game_match_id
 * @property int $winner_team
 * @property int $k_factor
 * @property bool $limited
 * @property CarbonInterface $ended_at
 * @property CarbonInterface|null $invalidated_at
 * @property int|null $invalidated_by
 * @property string|null $invalidation_reason
 * @property-read RatingLadder $ladder
 * @property-read GameMatch $match
 * @property-read Collection<int, RankedMatchPlayer> $players
 */
class RankedMatch extends Model
{
    protected $fillable = ['rating_ladder_id', 'game_match_id', 'winner_team', 'k_factor', 'limited', 'ended_at', 'invalidated_at', 'invalidated_by', 'invalidation_reason'];

    protected function casts(): array
    {
        return ['winner_team' => 'integer', 'k_factor' => 'integer', 'limited' => 'boolean', 'ended_at' => 'datetime', 'invalidated_at' => 'datetime'];
    }

    public function counts(): bool
    {
        return ! $this->limited && $this->invalidated_at === null;
    }

    /** @return BelongsTo<RatingLadder, $this> */
    public function ladder(): BelongsTo
    {
        return $this->belongsTo(RatingLadder::class, 'rating_ladder_id');
    }

    /** @return BelongsTo<GameMatch, $this> */
    public function match(): BelongsTo
    {
        return $this->belongsTo(GameMatch::class, 'game_match_id');
    }

    /** @return HasMany<RankedMatchPlayer, $this> */
    public function players(): HasMany
    {
        return $this->hasMany(RankedMatchPlayer::class)->orderBy('seat');
    }
}
