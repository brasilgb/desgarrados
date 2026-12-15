<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\TournamentStatus;
use App\Support\Games\GameCatalog;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A championship by direct elimination. Everything that changes one locks its row first (`lock`), so
 * registrations, results and decisions of the same championship never mix.
 *
 * @property int $id
 * @property string $slug
 * @property string $name
 * @property string|null $edition
 * @property string|null $description
 * @property string $game
 * @property string $format
 * @property array<string, mixed> $config
 * @property int $best_of
 * @property int $capacity Entries: people in 1×1, pairs in 2×2.
 * @property TournamentStatus $status
 * @property CarbonInterface $registration_opens_at
 * @property CarbonInterface $registration_closes_at
 * @property CarbonInterface $starts_at
 * @property int $round_minutes
 * @property int $tolerance_minutes
 * @property int $interval_minutes
 * @property string|null $extra_rules
 * @property int $rules_version
 * @property string|null $draw_seed Secret until the draw.
 * @property string|null $draw_commitment
 * @property CarbonInterface|null $drawn_at
 * @property CarbonInterface|null $published_at
 * @property CarbonInterface|null $started_at
 * @property CarbonInterface|null $suspended_at
 * @property CarbonInterface|null $finished_at
 * @property string|null $closing_reason
 * @property CarbonInterface|null $ticked_at
 * @property int|null $created_by
 * @property-read Collection<int, TournamentEntry> $entries
 * @property-read Collection<int, TournamentPairing> $pairings
 * @property-read Collection<int, TournamentRound> $rounds
 */
class Tournament extends Model
{
    protected $fillable = ['slug', 'name', 'edition', 'description', 'game', 'format', 'config', 'best_of', 'capacity', 'status', 'registration_opens_at', 'registration_closes_at', 'starts_at', 'round_minutes', 'tolerance_minutes', 'interval_minutes', 'extra_rules', 'rules_version', 'draw_seed', 'draw_commitment', 'drawn_at', 'published_at', 'started_at', 'suspended_at', 'finished_at', 'closing_reason', 'ticked_at', 'created_by'];

    protected $hidden = ['draw_seed'];

    protected function casts(): array
    {
        return [
            'config' => 'array',
            'status' => TournamentStatus::class,
            'draw_seed' => 'encrypted',
            'best_of' => 'integer',
            'capacity' => 'integer',
            'round_minutes' => 'integer',
            'tolerance_minutes' => 'integer',
            'interval_minutes' => 'integer',
            'rules_version' => 'integer',
            'registration_opens_at' => 'datetime',
            'registration_closes_at' => 'datetime',
            'starts_at' => 'datetime',
            'drawn_at' => 'datetime',
            'published_at' => 'datetime',
            'started_at' => 'datetime',
            'suspended_at' => 'datetime',
            'finished_at' => 'datetime',
            'ticked_at' => 'datetime',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /** Held until the end of the transaction. What is decided afterwards must also be read with locks. */
    public static function lock(int $id): self
    {
        return self::query()->whereKey($id)->lockForUpdate()->firstOrFail();
    }

    /**
     * What anyone may see.
     *
     * @param  Builder<Tournament>  $query
     */
    #[Scope]
    protected function visible(Builder $query): void
    {
        $query->whereNotNull('published_at');
    }

    public function title(): string
    {
        return trim("{$this->name} {$this->edition}");
    }

    public function registrationIsOpen(): bool
    {
        return $this->status === TournamentStatus::Published && $this->suspended_at === null && $this->registration_opens_at->isPast() && $this->registration_closes_at->isFuture();
    }

    /** @return 'draft'|'scheduled'|'open'|'closed'|'running'|'finished'|'cancelled' As the pages show it. */
    public function phase(): string
    {
        return match (true) {
            $this->status === TournamentStatus::Published && $this->registration_opens_at->isFuture() => 'scheduled',
            $this->status === TournamentStatus::Published && $this->registration_closes_at->isFuture() => 'open',
            $this->status === TournamentStatus::Published, $this->status === TournamentStatus::Drawn => 'closed',
            default => $this->status->value,
        };
    }

    public function winsNeeded(): int
    {
        return intdiv($this->best_of, 2) + 1;
    }

    /** People in each entry. */
    public function teamSize(): int
    {
        return intdiv(GameCatalog::seats($this->game, $this->format), 2);
    }

    /** @return HasMany<TournamentEntry, $this> */
    public function entries(): HasMany
    {
        return $this->hasMany(TournamentEntry::class)->orderBy('id');
    }

    /** @return HasMany<TournamentMember, $this> */
    public function members(): HasMany
    {
        return $this->hasMany(TournamentMember::class);
    }

    /** @return HasMany<TournamentPairing, $this> */
    public function pairings(): HasMany
    {
        return $this->hasMany(TournamentPairing::class)->orderBy('round')->orderBy('position');
    }

    /** @return HasMany<TournamentRound, $this> */
    public function rounds(): HasMany
    {
        return $this->hasMany(TournamentRound::class)->orderBy('round');
    }

    /** @return HasMany<TournamentRules, $this> */
    public function rules(): HasMany
    {
        return $this->hasMany(TournamentRules::class)->orderByDesc('version');
    }

    /** @return HasMany<TournamentIncident, $this> */
    public function incidents(): HasMany
    {
        return $this->hasMany(TournamentIncident::class);
    }

    /** @return HasMany<PlayerAchievement, $this> */
    public function achievements(): HasMany
    {
        return $this->hasMany(PlayerAchievement::class);
    }
}
