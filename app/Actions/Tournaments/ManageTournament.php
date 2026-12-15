<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use App\Enums\TournamentEntryStatus;
use App\Enums\TournamentStatus;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentPairing;
use App\Models\User;
use App\Services\AdminAudit;
use App\Support\Tournaments\Draw;
use App\Support\Tournaments\Refusal;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * The steps of a championship that the administration takes, from the publication to the end. Each one is a
 * single transaction, checks the state again with the championship locked and leaves a record. Asking twice
 * does it once.
 */
final class ManageTournament
{
    public function __construct(private readonly AdminAudit $audit, private readonly UpdateRules $rules, private readonly Bracket $bracket, private readonly NotifyEntries $notify) {}

    public function publish(User $admin, Tournament $tournament): void
    {
        DB::transaction(function () use ($admin, $tournament): void {
            $tournament = Tournament::lock($tournament->id);
            if ($tournament->status !== TournamentStatus::Draft) {
                return;
            }
            Refusal::when($tournament->registration_closes_at->isPast(), 'O fim das inscrições já passou. Ajuste as datas antes de publicar.');
            $seed = Draw::seed();
            $tournament->update(['status' => TournamentStatus::Published, 'published_at' => now(), 'draw_seed' => $seed, 'draw_commitment' => Draw::commitment($seed)]);
            $this->rules->handle($tournament);
            $this->audit->record($admin, 'tournaments.published', $tournament, ['commitment' => $tournament->draw_commitment]);
        }, 3);
    }

    /** Before the date set. */
    public function closeRegistration(User $admin, Tournament $tournament): void
    {
        DB::transaction(function () use ($admin, $tournament): void {
            $tournament = Tournament::lock($tournament->id);
            if ($tournament->status !== TournamentStatus::Published || $tournament->registration_closes_at->isPast()) {
                return;
            }
            Refusal::when($tournament->registration_opens_at->isFuture(), 'As inscrições ainda não abriram.');
            $tournament->update(['registration_closes_at' => now()]);
            $this->rules->handle($tournament);
            $this->audit->record($admin, 'tournaments.registration_closed', $tournament);
        }, 3);
    }

    /** The authorization of the administration; who decides the order is only the seed chosen at the publication. */
    public function draw(User $admin, Tournament $tournament): void
    {
        DB::transaction(function () use ($admin, $tournament): void {
            $tournament = Tournament::lock($tournament->id);
            if ($tournament->drawn_at !== null) {
                return;
            }
            Refusal::when($tournament->status !== TournamentStatus::Published, 'O campeonato precisa estar publicado.');
            Refusal::when($tournament->suspended_at !== null, 'O campeonato está suspenso.');
            Refusal::when($tournament->registration_closes_at->isFuture(), 'As inscrições ainda estão abertas.');
            $entries = TournamentEntry::query()->where('tournament_id', $tournament->id)->orderBy('confirmed_at')->orderBy('id')->lockForUpdate()->get();
            $confirmed = $entries->where('status', TournamentEntryStatus::Confirmed)->values();
            Refusal::when($confirmed->count() < 2, 'São necessárias pelo menos duas inscrições confirmadas.');

            $pending = $entries->where('status', TournamentEntryStatus::Pending);
            $this->notify->entries($tournament, array_values($pending->modelKeys()), 'As inscrições encerraram sem a confirmação do parceiro, e a sua dupla ficou de fora.');
            TournamentEntry::query()->whereKey($pending->modelKeys())->delete();
            $confirmed->each(fn (TournamentEntry $entry, int $index) => $entry->update(['number' => $index + 1]));

            $first = Draw::bracket($confirmed->count(), (string) $tournament->draw_seed);
            $rounds = Draw::rounds($confirmed->count());
            for ($round = 1; $round <= $rounds; $round++) {
                $tournament->rounds()->create(['round' => $round, 'starts_at' => $tournament->starts_at->addMinutes(($round - 1) * $tournament->round_minutes)]);
                for ($position = 0; $position < 2 ** ($rounds - $round); $position++) {
                    $tournament->pairings()->create(['round' => $round, 'position' => $position, 'status' => PairingStatus::Pending]);
                }
            }
            foreach ($first as $position => [$home, $away]) {
                $pairing = TournamentPairing::query()->where('tournament_id', $tournament->id)->where('round', 1)->where('position', $position)->lockForUpdate()->firstOrFail();
                $pairing->update(['home_entry_id' => $confirmed[$home - 1]->id, 'away_entry_id' => $away === null ? null : $confirmed[$away - 1]->id]);
                if ($away === null) {
                    $pairing->update(['status' => PairingStatus::Finished, 'outcome' => PairingOutcome::Bye, 'winner_entry_id' => $pairing->home_entry_id, 'decided_at' => now()]);
                    $this->bracket->next($pairing)->update([$position % 2 === 0 ? 'home_entry_id' : 'away_entry_id' => $pairing->home_entry_id]);
                }
            }
            $tournament->update(['status' => TournamentStatus::Drawn, 'drawn_at' => now()]);
            $this->audit->record($admin, 'tournaments.drawn', $tournament, ['entries' => $confirmed->count(), 'left_out' => $pending->count(), 'commitment' => $tournament->draw_commitment]);
            $this->notify->everyone($tournament, 'As chaves foram sorteadas. Veja contra quem você joga.');
        }, 3);
    }

    public function start(User $admin, Tournament $tournament): void
    {
        DB::transaction(function () use ($admin, $tournament): void {
            $tournament = Tournament::lock($tournament->id);
            if ($tournament->status === TournamentStatus::Running) {
                return;
            }
            Refusal::when($tournament->status !== TournamentStatus::Drawn, 'Gere as chaves antes de iniciar.');
            Refusal::when($tournament->suspended_at !== null, 'O campeonato está suspenso.');
            $tournament->update(['status' => TournamentStatus::Running, 'started_at' => now(), 'ticked_at' => now()]);
            $this->audit->record($admin, 'tournaments.started', $tournament);
            // The second round may already have pairings with both sides, when two byes meet.
            TournamentPairing::query()->where('tournament_id', $tournament->id)->whereIn('round', [1, 2])->orderBy('round')->orderBy('position')->pluck('id')->each(function (int $id) use ($tournament): void {
                $pairing = TournamentPairing::query()->whereKey($id)->lockForUpdate()->firstOrFail();
                if ($pairing->status === PairingStatus::Pending) {
                    $this->bracket->resolve($tournament, $pairing);
                }
            });
        }, 3);
    }

    /** A game being played goes on to its end; no other starts and no deadline counts. */
    public function suspend(User $admin, Tournament $tournament, string $reason): void
    {
        DB::transaction(function () use ($admin, $tournament, $reason): void {
            $tournament = Tournament::lock($tournament->id);
            Refusal::when($tournament->status === TournamentStatus::Draft || $tournament->status->isOver(), 'Só dá para suspender um campeonato publicado que ainda não terminou.');
            if ($tournament->suspended_at !== null) {
                return;
            }
            $tournament->update(['suspended_at' => now()]);
            $this->audit->record($admin, 'tournaments.suspended', $tournament, ['reason' => $reason]);
            $this->live($tournament)->each(fn (TournamentPairing $pairing) => $this->bracket->refresh($pairing));
            $this->notify->everyone($tournament, 'O campeonato foi suspenso pela organização. Os prazos estão parados.');
        }, 3);
    }

    public function resume(User $admin, Tournament $tournament): void
    {
        DB::transaction(function () use ($admin, $tournament): void {
            $tournament = Tournament::lock($tournament->id);
            if ($tournament->suspended_at === null || $tournament->status->isOver()) {
                return;
            }
            $tournament->update(['suspended_at' => null, 'ticked_at' => now()]);
            $this->bracket->extendDeadlines($tournament);
            $this->audit->record($admin, 'tournaments.resumed', $tournament);
            $this->notify->everyone($tournament, 'O campeonato foi retomado. Confira o horário do seu confronto.');
        }, 3);
    }

    public function cancel(User $admin, Tournament $tournament, string $reason): void
    {
        DB::transaction(function () use ($admin, $tournament, $reason): void {
            $tournament = Tournament::lock($tournament->id);
            if ($tournament->status === TournamentStatus::Cancelled) {
                return;
            }
            Refusal::when($tournament->status === TournamentStatus::Finished, 'O campeonato já terminou.');
            $tournament->update(['status' => TournamentStatus::Cancelled, 'finished_at' => now(), 'suspended_at' => null, 'closing_reason' => $reason]);
            TournamentPairing::query()->where('tournament_id', $tournament->id)->where('status', '!=', PairingStatus::Finished)->lockForUpdate()->get()->each(function (TournamentPairing $pairing): void {
                $pairing->update(['status' => PairingStatus::Cancelled, 'deadline_at' => null]);
                $this->bracket->closeTable($pairing);
            });
            $this->audit->record($admin, 'tournaments.cancelled', $tournament, ['reason' => $reason]);
            $this->notify->everyone($tournament, 'O campeonato foi cancelado pela organização.');
        }, 3);
    }

    /** New time of a round. Pairings of it that already have a time get the new one. */
    public function rescheduleRound(User $admin, Tournament $tournament, int $number, CarbonInterface $at): void
    {
        DB::transaction(function () use ($admin, $tournament, $number, $at): void {
            $tournament = Tournament::lock($tournament->id);
            $round = $tournament->rounds()->where('round', $number)->lockForUpdate()->first();
            Refusal::when($round === null || $tournament->status->isOver(), 'Esta rodada não pode ser remarcada.');
            $pairings = TournamentPairing::query()->where('tournament_id', $tournament->id)->where('round', $number)->lockForUpdate()->get();
            Refusal::when($pairings->contains(fn (TournamentPairing $pairing): bool => $pairing->status === PairingStatus::Live), 'Já há mesa aberta nesta rodada. Remarque só os confrontos que ainda não começaram.');
            $others = $tournament->rounds()->lockForUpdate()->get();
            Refusal::when($others->contains(fn ($other): bool => ($other->round < $number && $other->starts_at->gt($at)) || ($other->round > $number && $other->starts_at->lt($at))), 'O horário precisa ficar entre o da rodada anterior e o da seguinte.');
            $before = $round->starts_at;
            $round->update(['starts_at' => $at]);
            $pairings->where('status', PairingStatus::Scheduled)->each(function (TournamentPairing $pairing) use ($tournament): void {
                $this->bracket->schedule($tournament, $pairing);
                $this->bracket->tellTime($tournament, $pairing);
            });
            $this->audit->record($admin, 'tournaments.round_rescheduled', $tournament, ['round' => $number, 'before' => $before->toIso8601String(), 'after' => $at->toIso8601String()]);
        }, 3);
    }

    /** @return Collection<int, TournamentPairing> */
    private function live(Tournament $tournament): Collection
    {
        return TournamentPairing::query()->where('tournament_id', $tournament->id)->where('status', PairingStatus::Live)->lockForUpdate()->get()->toBase();
    }
}
