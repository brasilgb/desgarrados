<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\TournamentEntryStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * One person or one pair in a championship.
 *
 * @property int $id
 * @property int $tournament_id
 * @property TournamentEntryStatus $status
 * @property int|null $number
 * @property int $rules_version
 * @property int|null $placement
 * @property CarbonInterface|null $confirmed_at
 * @property-read Tournament $tournament
 * @property-read Collection<int, TournamentMember> $members
 * @property-read TournamentInvitation|null $invitation
 */
class TournamentEntry extends Model
{
    protected $fillable = ['status', 'number', 'rules_version', 'placement', 'confirmed_at'];

    protected function casts(): array
    {
        return [
            'status' => TournamentEntryStatus::class,
            'number' => 'integer',
            'rules_version' => 'integer',
            'placement' => 'integer',
            'confirmed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Tournament, $this> */
    public function tournament(): BelongsTo
    {
        return $this->belongsTo(Tournament::class);
    }

    /** @return HasMany<TournamentMember, $this> */
    public function members(): HasMany
    {
        return $this->hasMany(TournamentMember::class)->orderBy('slot');
    }

    /** @return HasOne<TournamentInvitation, $this> */
    public function invitation(): HasOne
    {
        return $this->hasOne(TournamentInvitation::class);
    }

    /** Nicknames of now: a replaced one disappears everywhere. */
    public function label(): string
    {
        return $this->members->map(fn (TournamentMember $member): string => $member->nickname())->join(' e ');
    }

    public function isActive(): bool
    {
        return $this->status === TournamentEntryStatus::Confirmed;
    }
}
