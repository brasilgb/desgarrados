<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Two sides of the bracket. The home side takes the even seats of the table, so a side is the team of the
 * game (GameCatalog::team). Changed only with the championship locked.
 *
 * @property int $id
 * @property int $tournament_id
 * @property int $round
 * @property int $position
 * @property int|null $home_entry_id
 * @property int|null $away_entry_id
 * @property int|null $winner_entry_id
 * @property PairingStatus $status
 * @property PairingOutcome|null $outcome
 * @property int $home_wins
 * @property int $away_wins
 * @property int|null $game_room_id
 * @property CarbonInterface|null $scheduled_at
 * @property CarbonInterface|null $deadline_at
 * @property CarbonInterface|null $announced_at
 * @property CarbonInterface|null $decided_at
 * @property string|null $note
 * @property-read Tournament $tournament
 * @property-read TournamentEntry|null $home
 * @property-read TournamentEntry|null $away
 * @property-read GameRoom|null $room
 * @property-read Collection<int, TournamentGame> $games
 * @property-read Collection<int, TournamentMember> $present
 */
class TournamentPairing extends Model
{
    protected $fillable = ['round', 'position', 'home_entry_id', 'away_entry_id', 'winner_entry_id', 'status', 'outcome', 'home_wins', 'away_wins', 'game_room_id', 'scheduled_at', 'deadline_at', 'announced_at', 'decided_at', 'note'];

    protected $attributes = ['home_wins' => 0, 'away_wins' => 0];

    protected function casts(): array
    {
        return [
            'status' => PairingStatus::class,
            'outcome' => PairingOutcome::class,
            'tournament_id' => 'integer',
            'round' => 'integer',
            'position' => 'integer',
            'home_entry_id' => 'integer',
            'away_entry_id' => 'integer',
            'winner_entry_id' => 'integer',
            'home_wins' => 'integer',
            'away_wins' => 'integer',
            'game_room_id' => 'integer',
            'scheduled_at' => 'datetime',
            'deadline_at' => 'datetime',
            'announced_at' => 'datetime',
            'decided_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Tournament, $this> */
    public function tournament(): BelongsTo
    {
        return $this->belongsTo(Tournament::class);
    }

    /** @return BelongsTo<TournamentEntry, $this> */
    public function home(): BelongsTo
    {
        return $this->belongsTo(TournamentEntry::class, 'home_entry_id');
    }

    /** @return BelongsTo<TournamentEntry, $this> */
    public function away(): BelongsTo
    {
        return $this->belongsTo(TournamentEntry::class, 'away_entry_id');
    }

    /** @return BelongsTo<GameRoom, $this> */
    public function room(): BelongsTo
    {
        return $this->belongsTo(GameRoom::class, 'game_room_id');
    }

    /** @return HasMany<TournamentGame, $this> Without the ones taken back by a correction. */
    public function games(): HasMany
    {
        return $this->hasMany(TournamentGame::class)->whereNull('voided_at')->orderBy('number');
    }

    /** @return BelongsToMany<TournamentMember, $this> Who confirmed presence. */
    public function present(): BelongsToMany
    {
        return $this->belongsToMany(TournamentMember::class, 'tournament_checkins');
    }

    /** @return int|null 0 for home, 1 for away. */
    public function sideOf(?int $entryId): ?int
    {
        return match (true) {
            $entryId === null => null,
            $entryId === $this->home_entry_id => 0,
            $entryId === $this->away_entry_id => 1,
            default => null,
        };
    }

    public function entryAt(int $side): ?int
    {
        return $side === 0 ? $this->home_entry_id : $this->away_entry_id;
    }

    public function loserId(): ?int
    {
        $side = $this->sideOf($this->winner_entry_id);

        return $side === null ? null : $this->entryAt(1 - $side);
    }

    /** Both sides have everybody confirmed or, with `$side`, only that one. */
    public function isPresent(?int $side = null): bool
    {
        $present = $this->present->modelKeys();

        return collect($side === null ? [0, 1] : [$side])->every(fn (int $one): bool => ($one === 0 ? $this->home : $this->away)?->members->every(fn (TournamentMember $member): bool => in_array($member->id, $present, true)) ?? false);
    }
}
