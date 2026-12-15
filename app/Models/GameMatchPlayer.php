<?php

declare(strict_types=1);

namespace App\Models;

use App\Support\Games\GameCatalog;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Who sat where in one match. The nickname is the one used in that match; when an account is deleted
 * the row stays, without the link and with a neutral name, so the opponent keeps the result.
 *
 * @property int $id
 * @property int $game_match_id
 * @property int $seat
 * @property int $team Follows the seat.
 * @property int|null $player_profile_id
 * @property string|null $guest_hash
 * @property bool $is_guest
 * @property string $nickname
 * @property CarbonInterface|null $adult_declared_at
 * @property-read PlayerProfile|null $profile
 * @property-read GameMatch $match
 */
class GameMatchPlayer extends Model
{
    public const REMOVED = 'Jogador removido';

    protected $fillable = ['seat', 'player_profile_id', 'guest_hash', 'is_guest', 'nickname', 'adult_declared_at'];

    protected $hidden = ['guest_hash'];

    protected function casts(): array
    {
        return ['seat' => 'integer', 'team' => 'integer', 'player_profile_id' => 'integer', 'is_guest' => 'boolean', 'adult_declared_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::saving(function (self $player): void {
            $player->team = GameCatalog::team($player->seat);
        });
    }

    /**
     * Who is at the seat, as the game server sees it: the same person has the same key in every match of every
     * room, so a freed seat cannot be taken back with an old session. It says nothing about the account.
     */
    public function key(): string
    {
        return self::keyOf($this->player_profile_id, $this->guest_hash);
    }

    public static function keyOf(?int $profileId, ?string $guestHash = null): string
    {
        return substr(hash_hmac('sha256', $profileId !== null ? "player:{$profileId}" : 'guest:'.$guestHash, (string) config('app.key')), 0, 32);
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
