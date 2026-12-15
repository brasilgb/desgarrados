<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\RankingAlertKind;
use App\Enums\RankingAlertStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property RankingAlertKind $kind
 * @property int $rating_ladder_id
 * @property int|null $player_profile_id
 * @property int|null $other_profile_id
 * @property int|null $game_match_id
 * @property int $occurrences
 * @property array<string, int>|null $details
 * @property RankingAlertStatus $status
 * @property int|null $reviewed_by
 * @property CarbonInterface|null $reviewed_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read RatingLadder $ladder
 * @property-read PlayerProfile|null $player
 * @property-read PlayerProfile|null $other
 * @property-read GameMatch|null $match
 */
class RankingAlert extends Model
{
    protected $fillable = ['kind', 'rating_ladder_id', 'player_profile_id', 'other_profile_id', 'game_match_id', 'occurrences', 'details', 'status', 'reviewed_by', 'reviewed_at'];

    protected $attributes = ['status' => 'pending', 'occurrences' => 1];

    protected function casts(): array
    {
        return ['kind' => RankingAlertKind::class, 'status' => RankingAlertStatus::class, 'details' => 'array', 'occurrences' => 'integer', 'reviewed_at' => 'datetime'];
    }

    /** @return BelongsTo<RatingLadder, $this> */
    public function ladder(): BelongsTo
    {
        return $this->belongsTo(RatingLadder::class, 'rating_ladder_id');
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function player(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'player_profile_id');
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function other(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'other_profile_id');
    }

    /** @return BelongsTo<GameMatch, $this> */
    public function match(): BelongsTo
    {
        return $this->belongsTo(GameMatch::class, 'game_match_id');
    }
}
