<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\TournamentStatus;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\User;
use App\Services\AdminAudit;
use App\Support\Tournaments\Refusal;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Creates and edits a championship. What may change shrinks with time: everything while nobody has registered,
 * then only what does not change the game people signed up for, and after the draw only the description.
 */
final class SaveTournament
{
    private const AFTER_REGISTRATIONS = ['name', 'edition', 'description', 'capacity', 'registration_closes_at', 'starts_at', 'extra_rules'];

    public function __construct(private readonly AdminAudit $audit, private readonly UpdateRules $rules) {}

    /** @param array<string, mixed> $data */
    public function create(User $admin, array $data): Tournament
    {
        return DB::transaction(function () use ($admin, $data): Tournament {
            $tournament = Tournament::query()->create($data + ['slug' => $this->slug($data), 'status' => TournamentStatus::Draft, 'created_by' => $admin->id]);
            $this->audit->record($admin, 'tournaments.created', $tournament, ['name' => $tournament->title()]);

            return $tournament;
        }, 3);
    }

    /** @param array<string, mixed> $data */
    public function update(User $admin, Tournament $tournament, array $data): Tournament
    {
        return DB::transaction(function () use ($admin, $tournament, $data): Tournament {
            $tournament = Tournament::lock($tournament->id);
            $allowed = self::editable($tournament);
            Refusal::when($allowed === [], 'Este campeonato já terminou e não pode ser editado.');
            $tournament->fill($allowed === null ? $data : Arr::only($data, $allowed));
            $confirmed = TournamentEntry::query()->where('tournament_id', $tournament->id)->where('status', 'confirmed')->lockForUpdate()->count();
            Refusal::when($tournament->capacity < $confirmed, "Já há {$confirmed} inscrições confirmadas: as vagas não podem ser menos que isso.");

            $changed = array_keys($tournament->getDirty());
            if ($changed === []) {
                return $tournament;
            }
            // The address is public from the publication on, so it stays.
            if ($tournament->status === TournamentStatus::Draft) {
                $tournament->slug = $this->slug($tournament->only(['name', 'edition']), $tournament->id);
            }
            $tournament->save();
            if ($tournament->status === TournamentStatus::Published) {
                $this->rules->handle($tournament);
            }
            $this->audit->record($admin, 'tournaments.updated', $tournament, ['fields' => $changed]);

            return $tournament;
        }, 3);
    }

    /** @return list<string>|null Null: everything. */
    public static function editable(Tournament $tournament): ?array
    {
        return match ($tournament->status) {
            TournamentStatus::Draft => null,
            TournamentStatus::Published => TournamentEntry::query()->where('tournament_id', $tournament->id)->lockForUpdate()->exists() ? self::AFTER_REGISTRATIONS : null,
            TournamentStatus::Drawn, TournamentStatus::Running => ['description'],
            default => [],
        };
    }

    /** @param array<string, mixed> $data */
    private function slug(array $data, ?int $ignore = null): string
    {
        $base = Str::slug(trim($data['name'].' '.($data['edition'] ?? ''))) ?: 'campeonato';
        $slug = $base;
        // The first ones are addresses of the pages themselves.
        for ($suffix = 2; in_array($slug, ['novo', 'convites', 'confrontos', 'inscricoes', 'ocorrencias'], true) || Tournament::query()->where('slug', $slug)->when($ignore, fn ($query) => $query->whereKeyNot($ignore))->exists(); $suffix++) {
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
