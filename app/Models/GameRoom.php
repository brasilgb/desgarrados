<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\GameRoomVisibility;
use App\Support\Games\GameCatalog;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * An online table: the rules and who may sit. Private ones have an invite; public ones are listed in the hall, and one of pairs may keep a seat for an invited partner. What happens in it belongs to its matches.
 *
 * @property int $id
 * @property string $uuid
 * @property string $game
 * @property string $format
 * @property GameRoomVisibility $visibility
 * @property string $rules_id
 * @property string $rules_version
 * @property array<string, mixed> $config
 * @property int|null $created_by
 * @property string|null $invite_hash
 * @property string|null $invite_code
 * @property CarbonInterface|null $invite_used_at
 * @property CarbonInterface $expires_at
 * @property CarbonInterface|null $closed_at
 * @property Carbon|null $created_at
 * @property-read GameMatch $currentMatch
 */
class GameRoom extends Model
{
    use HasUuids;

    protected $fillable = ['game', 'format', 'visibility', 'rules_id', 'rules_version', 'config', 'created_by', 'invite_hash', 'invite_code', 'invite_used_at', 'expires_at', 'closed_at'];

    protected $hidden = ['invite_hash', 'invite_code'];

    protected $attributes = ['visibility' => 'private'];

    protected function casts(): array
    {
        return [
            'config' => 'array',
            'visibility' => GameRoomVisibility::class,
            'invite_code' => 'encrypted',
            'invite_used_at' => 'datetime',
            'expires_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    /** @return list<string> */
    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    /** @return HasMany<GameMatch, $this> */
    public function matches(): HasMany
    {
        return $this->hasMany(GameMatch::class);
    }

    /** @return HasOne<GameMatch, $this> */
    public function currentMatch(): HasOne
    {
        return $this->hasOne(GameMatch::class)->ofMany('number', 'max');
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'created_by');
    }

    public function isPublic(): bool
    {
        return $this->visibility === GameRoomVisibility::Public;
    }

    /** Its players, its end and its next match belong to a championship. */
    public function isTournament(): bool
    {
        return $this->visibility === GameRoomVisibility::Tournament;
    }

    /** @return list<int> Seats anyone with access may take, in the order they are given. The one kept for an invited partner is not here. */
    public function freeSeats(GameMatch $match): array
    {
        $reserved = $this->isPublic() && $this->inviteIsOpen() ? [GameCatalog::PARTNER_SEAT] : [];

        return array_values(array_diff(GameCatalog::seatOrder(GameCatalog::seats($this->game, $this->format)), $match->players->pluck('seat')->all(), $reserved));
    }

    public function inviteIsOpen(): bool
    {
        return $this->invite_hash !== null && $this->closed_at === null && $this->invite_used_at === null && $this->expires_at->isFuture();
    }
}
