<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Points of one person in one ladder. Written only by the actions in App\Actions\Games\Ranking.
 *
 * @property int $id
 * @property int $rating_ladder_id
 * @property int $player_profile_id
 * @property int $rating
 * @property int $played
 * @property int $won
 * @property int $base_rating
 * @property int $base_played
 * @property int $base_won
 * @property-read PlayerProfile $profile
 */
class PlayerRating extends Model
{
    protected $fillable = ['rating_ladder_id', 'player_profile_id', 'rating', 'played', 'won', 'base_rating', 'base_played', 'base_won'];

    protected $attributes = ['played' => 0, 'won' => 0, 'base_played' => 0, 'base_won' => 0];

    protected function casts(): array
    {
        return [
            'rating_ladder_id' => 'integer', 'player_profile_id' => 'integer', 'rating' => 'integer', 'played' => 'integer', 'won' => 'integer',
            'base_rating' => 'integer', 'base_played' => 'integer', 'base_won' => 'integer',
        ];
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function profile(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'player_profile_id');
    }
}
