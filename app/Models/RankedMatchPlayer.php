<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Facades\DB;

/**
 * Points of one person in one match.
 *
 * @property int $id
 * @property int $ranked_match_id
 * @property int|null $player_profile_id
 * @property int $seat
 * @property int $team
 * @property int $rating_before
 * @property int $change
 * @property-read RankedMatch $rankedMatch
 */
class RankedMatchPlayer extends Model
{
    public $timestamps = false;

    protected $fillable = ['player_profile_id', 'seat', 'team', 'rating_before', 'change'];

    protected function casts(): array
    {
        return ['player_profile_id' => 'integer', 'seat' => 'integer', 'team' => 'integer', 'rating_before' => 'integer', 'change' => 'integer'];
    }

    /**
     * Matches where the two were opponents, one row each: `a` is the first person, `b` the second and `m` the
     * match. Locked, because it is read while the ladder is held.
     */
    public static function between(RatingLadder $ladder, int $one, int $other, CarbonInterface $since): Builder
    {
        return DB::table('ranked_match_players as a')
            ->join('ranked_match_players as b', fn (JoinClause $join) => $join->on('b.ranked_match_id', 'a.ranked_match_id')->on('b.team', '!=', 'a.team'))
            ->join('ranked_matches as m', 'm.id', 'a.ranked_match_id')
            ->where('a.player_profile_id', $one)->where('b.player_profile_id', $other)
            ->where('m.rating_ladder_id', $ladder->id)->where('m.ended_at', '>', $since)
            ->sharedLock();
    }

    /** @return BelongsTo<RankedMatch, $this> */
    public function rankedMatch(): BelongsTo
    {
        return $this->belongsTo(RankedMatch::class);
    }
}
