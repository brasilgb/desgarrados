<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * One match of a room. The seed reveals every card: it is encrypted, hidden from serialization and only
 * ever sent to the game server.
 *
 * @property int $id
 * @property string $uuid
 * @property int $game_room_id
 * @property int $number
 * @property GameMatchStatus $status
 * @property GameEndReason|null $end_reason
 * @property string|null $module_version
 * @property int|null $first_seat
 * @property string|null $seed
 * @property int $last_seq
 * @property int|null $left_seat Who abandoned, when that ended the match.
 * @property int|null $winner_team
 * @property list<int>|null $score
 * @property CarbonInterface|null $started_at
 * @property CarbonInterface|null $last_action_at
 * @property CarbonInterface|null $ended_at
 * @property CarbonInterface|null $stats_recorded_at
 * @property Carbon|null $created_at
 * @property-read GameRoom $room
 * @property-read Collection<int, GameMatchPlayer> $players
 */
class GameMatch extends Model
{
    use HasUuids;

    protected $fillable = ['number', 'status', 'end_reason', 'module_version', 'first_seat', 'seed', 'last_seq', 'left_seat', 'winner_team', 'score', 'started_at', 'last_action_at', 'ended_at', 'stats_recorded_at'];

    protected $hidden = ['seed'];

    protected $attributes = ['last_seq' => 0];

    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'status' => GameMatchStatus::class,
            'end_reason' => GameEndReason::class,
            'first_seat' => 'integer',
            'seed' => 'encrypted',
            'last_seq' => 'integer',
            'left_seat' => 'integer',
            'winner_team' => 'integer',
            'score' => 'array',
            'started_at' => 'datetime',
            'last_action_at' => 'datetime',
            'ended_at' => 'datetime',
            'stats_recorded_at' => 'datetime',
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

    /** @return BelongsTo<GameRoom, $this> */
    public function room(): BelongsTo
    {
        return $this->belongsTo(GameRoom::class, 'game_room_id');
    }

    /** @return HasMany<GameMatchPlayer, $this> */
    public function players(): HasMany
    {
        return $this->hasMany(GameMatchPlayer::class)->orderBy('seat');
    }

    /** @return HasMany<GameMatchEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(GameMatchEvent::class)->orderBy('seq');
    }
}
