<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A pair that waits for this person to accept.
 *
 * @property int $id
 * @property int $tournament_entry_id
 * @property int $player_profile_id
 * @property-read TournamentEntry $entry
 * @property-read PlayerProfile $profile
 */
class TournamentInvitation extends Model
{
    protected $fillable = ['tournament_entry_id', 'player_profile_id'];

    protected function casts(): array
    {
        return [
            'player_profile_id' => 'integer',
            'tournament_entry_id' => 'integer',
        ];
    }

    /** @return BelongsTo<TournamentEntry, $this> */
    public function entry(): BelongsTo
    {
        return $this->belongsTo(TournamentEntry::class, 'tournament_entry_id');
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function profile(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'player_profile_id');
    }
}
