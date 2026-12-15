<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Who sat where in one match. The nickname is the one used in that match; when an account is deleted
 * the row stays, without the link and with a neutral name, so the opponent keeps the result.
 *
 * @property int $id
 * @property int $game_match_id
 * @property int $seat
 * @property int|null $player_profile_id
 * @property string|null $guest_hash
 * @property bool $is_guest
 * @property string $nickname
 * @property-read PlayerProfile|null $profile
 * @property-read GameMatch $match
 */
class GameMatchPlayer extends Model
{
    public const REMOVED = 'Jogador removido';

    protected $fillable = ['seat', 'player_profile_id', 'guest_hash', 'is_guest', 'nickname'];

    protected $hidden = ['guest_hash'];

    protected function casts(): array
    {
        return ['seat' => 'integer', 'player_profile_id' => 'integer', 'is_guest' => 'boolean'];
    }

    /** @return BelongsTo<GameMatch, $this> */
    public function match(): BelongsTo
    {
        return $this->belongsTo(GameMatch::class, 'game_match_id');
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function profile(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'player_profile_id');
    }
}
