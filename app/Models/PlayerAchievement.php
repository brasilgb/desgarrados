<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\AchievementKind;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Champion or runner-up of a championship, on the profile of the player. Symbolic.
 *
 * @property int $player_profile_id
 * @property int $tournament_id
 * @property AchievementKind $kind
 * @property CarbonInterface $created_at
 * @property-read Tournament $tournament
 */
class PlayerAchievement extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['player_profile_id', 'tournament_id', 'kind'];

    protected function casts(): array
    {
        return [
            'kind' => AchievementKind::class,
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Tournament, $this> */
    public function tournament(): BelongsTo
    {
        return $this->belongsTo(Tournament::class);
    }
}
