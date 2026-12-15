<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use App\Enums\TournamentStatus;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentGame;
use App\Models\TournamentPairing;
use App\Models\TournamentRound;
use App\Models\User;
use App\Services\AdminAudit;
use App\Support\Tournaments\Refusal;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/** Interventions of the administration in one pairing. All of them need a reason and leave a record. */
final class DecidePairing
{
    public function __construct(private readonly AdminAudit $audit, private readonly Bracket $bracket, private readonly NotifyEntries $notify) {}

    public function reschedule(User $admin, TournamentPairing $pairing, CarbonInterface $at, string $reason): void
    {
        $this->inside($pairing, function (Tournament $tournament, TournamentPairing $pairing) use ($admin, $at, $reason): void {
            Refusal::when(! $pairing->status->isOpen(), 'Só dá para remarcar um confronto que já tem os dois lados e ainda não terminou.');
            Refusal::when($pairing->status === PairingStatus::Live && $pairing->deadline_at === null, 'A partida está em andamento. Espere o fim dela para remarcar.');
            $before = $pairing->scheduled_at;
            $table = $pairing->replicate(['id']);
            $this->bracket->schedule($tournament, $pairing, $at);
            // After the pairing left it, so the end of that table means nothing.
            $this->bracket->closeTable($table);
            $this->audit->record($admin, 'tournaments.pairing_rescheduled', $pairing, $this->about($pairing) + ['before' => $before?->toIso8601String(), 'after' => $pairing->scheduled_at?->toIso8601String(), 'reason' => $reason]);
            $this->bracket->tellTime($tournament, $pairing);
        });
    }

    /** @param int|null $winner Entry that advances; null when both were missing. */
    public function walkover(User $admin, TournamentPairing $pairing, ?int $winner, string $reason): void
    {
        $this->inside($pairing, function (Tournament $tournament, TournamentPairing $pairing) use ($admin, $winner, $reason): void {
            Refusal::when($tournament->status !== TournamentStatus::Running || ! $pairing->status->isOpen(), 'Este confronto não está aberto.');
            Refusal::when($winner !== null && $pairing->sideOf($winner) === null, 'Quem avança precisa ser um dos dois lados.');
            $this->audit->record($admin, 'tournaments.walkover', $pairing, $this->about($pairing) + ['winner' => $winner, 'reason' => $reason]);
            $this->bracket->settle($tournament, $pairing, $winner, $winner === null ? PairingOutcome::DoubleWalkover : PairingOutcome::Walkover, 'Decisão da organização.');
        });
    }

    /**
     * Changes who won. While the next round of this side has not begun, the new winner just takes the place.
     * Afterwards it is only done with `$replay`: every later pairing that came from the wrong result is taken
     * back and played again.
     */
    public function correct(User $admin, TournamentPairing $pairing, int $winner, string $reason, bool $replay): void
    {
        $this->inside($pairing, function (Tournament $tournament, TournamentPairing $pairing) use ($admin, $winner, $reason, $replay): void {
            Refusal::when(! in_array($tournament->status, [TournamentStatus::Running, TournamentStatus::Finished], true), 'Este campeonato não aceita correções.');
            Refusal::when($pairing->status !== PairingStatus::Finished || in_array($pairing->outcome, [PairingOutcome::Bye, PairingOutcome::NoOpponent], true), 'Só dá para corrigir um confronto que teve dois lados e já terminou.');
            Refusal::when($pairing->sideOf($winner) === null, 'O vencedor precisa ser um dos dois lados.');
            Refusal::when($pairing->winner_entry_id === $winner, 'Este lado já é o vencedor.');
            Refusal::when(TournamentEntry::query()->whereKey($winner)->lockForUpdate()->first()?->isActive() !== true, 'Este lado desistiu ou foi desclassificado e não pode avançar.');

            $before = $pairing->winner_entry_id;
            $later = [];
            if ($pairing->round < $this->bracket->lastRound($tournament)) {
                $next = $this->bracket->next($pairing);
                $begun = ! in_array($next->status, [PairingStatus::Pending, PairingStatus::Scheduled], true);
                Refusal::when($begun && ! $replay, 'A rodada seguinte já começou ou já foi decidida. Para corrigir, confirme que os confrontos seguintes serão anulados e jogados de novo.');
                $later = $this->takeBack($next);
                if ($begun) {
                    // Nobody expects to play again: at least the whole check-in time is left to hear about it.
                    $notice = now()->addMinutes(config('games.tournaments.checkin_minutes'));
                    TournamentRound::query()->where('tournament_id', $tournament->id)->where('round', '>', $pairing->round)->where('starts_at', '<', $notice)->update(['starts_at' => $notice]);
                }
                if ($tournament->status === TournamentStatus::Finished) {
                    $this->bracket->clearTitles($tournament);
                    $tournament->update(['status' => TournamentStatus::Running, 'finished_at' => null, 'ticked_at' => now()]);
                }
            }
            $this->audit->record($admin, 'tournaments.result_corrected', $pairing, $this->about($pairing) + ['before' => $before, 'after' => $winner, 'taken_back' => $later, 'reason' => $reason]);
            $this->notify->entries($tournament, [$pairing->home_entry_id, $pairing->away_entry_id], 'A organização corrigiu o resultado do seu confronto.');
            $this->bracket->settle($tournament, $pairing, $winner, PairingOutcome::Corrected, 'Resultado corrigido pela organização.');
        });
    }

    /**
     * Empties a pairing and the ones after it that depend on its winner.
     *
     * @return list<string> Round and position of what had already been decided or begun.
     */
    private function takeBack(TournamentPairing $pairing): array
    {
        $taken = [];
        if (! in_array($pairing->status, [PairingStatus::Pending, PairingStatus::Scheduled], true)) {
            $taken[] = "{$pairing->round}.{$pairing->position}";
        }
        $following = TournamentPairing::query()->where('tournament_id', $pairing->tournament_id)->where('round', $pairing->round + 1)->where('position', intdiv($pairing->position, 2))->lockForUpdate()->first();
        if ($following !== null && $pairing->status === PairingStatus::Finished) {
            $taken = [...$taken, ...$this->takeBack($following)];
            $following->update([$pairing->position % 2 === 0 ? 'home_entry_id' : 'away_entry_id' => null]);
        }
        $table = $pairing->replicate(['id']);
        $pairing->update(['status' => PairingStatus::Pending, 'winner_entry_id' => null, 'outcome' => null, 'note' => null, 'home_wins' => 0, 'away_wins' => 0, 'game_room_id' => null, 'scheduled_at' => null, 'deadline_at' => null, 'announced_at' => null, 'decided_at' => null]);
        $pairing->present()->detach();
        $this->bracket->closeTable($table);
        TournamentGame::query()->where('tournament_pairing_id', $pairing->id)->whereNull('voided_at')->update(['voided_at' => now()]);

        return $taken;
    }

    /** @param callable(Tournament, TournamentPairing): void $decision */
    private function inside(TournamentPairing $pairing, callable $decision): void
    {
        DB::transaction(function () use ($pairing, $decision): void {
            $tournament = Tournament::lock($pairing->tournament_id);
            $decision($tournament, TournamentPairing::query()->whereKey($pairing->id)->lockForUpdate()->firstOrFail());
        }, 3);
    }

    /** @return array<string, mixed> */
    private function about(TournamentPairing $pairing): array
    {
        return ['tournament' => $pairing->tournament_id, 'round' => $pairing->round, 'position' => $pairing->position];
    }
}
