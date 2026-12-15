<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Who plays for an entry. Slot 0 registered it; slot 1 is the partner.
 *
 * @property int $id
 * @property int $tournament_id
 * @property int $tournament_entry_id
 * @property int|null $player_profile_id
 * @property int $slot
 * @property-read PlayerProfile|null $profile
 * @property-read TournamentEntry $entry
 */
class TournamentMember extends Model
{
    protected $fillable = ['tournament_id', 'player_profile_id', 'slot'];

    protected function casts(): array
    {
        return [
            'tournament_id' => 'integer',
            'tournament_entry_id' => 'integer',
            'player_profile_id' => 'integer',
            'slot' => 'integer',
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

    public function nickname(): string
    {
        return $this->profile->nickname ?? GameMatchPlayer::REMOVED;
    }
}
