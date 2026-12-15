<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Actions\Games\EndGameMatch;
use App\Enums\AchievementKind;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use App\Enums\TournamentIncidentKind;
use App\Enums\TournamentStatus;
use App\Models\GameRoom;
use App\Models\PlayerAchievement;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentIncident;
use App\Models\TournamentPairing;
use App\Models\TournamentRound;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * Moves the bracket: opens tables, gives a pairing its winner and takes the winner to the next round. Every
 * method is called inside a transaction that already holds the championship (Tournament::lock).
 */
final class Bracket
{
    /** A table of a championship does not expire by itself: the deadlines of the pairing decide. */
    private const ROOM_DAYS = 30;

    public function __construct(private readonly EndGameMatch $end, private readonly GameServer $server, private readonly NotifyEntries $notify) {}

    /** Gives both sides a time. Never before the previous round has been over for the interval. */
    public function schedule(Tournament $tournament, TournamentPairing $pairing, ?\DateTimeInterface $at = null): void
    {
        $earliest = $pairing->round === 1 ? now() : now()->addMinutes($tournament->interval_minutes);
        $starts = $at ?? TournamentRound::query()->where('tournament_id', $tournament->id)->where('round', $pairing->round)->lockForUpdate()->firstOrFail()->starts_at;
        $starts = now()->parse($starts)->max($at === null ? $earliest : now());
        $pairing->present()->detach();
        $pairing->update(['status' => PairingStatus::Scheduled, 'game_room_id' => null, 'scheduled_at' => $starts, 'deadline_at' => $starts->addMinutes($tournament->tolerance_minutes), 'announced_at' => null]);
    }

    /** Opens a table only for the people of this pairing. */
    public function openTable(Tournament $tournament, TournamentPairing $pairing): void
    {
        $sides = [$this->entry($pairing->home_entry_id), $this->entry($pairing->away_entry_id)];
        $busy = TournamentPairing::query()->where('tournament_id', $tournament->id)->where('status', PairingStatus::Live)->whereKeyNot($pairing->id)
            ->where(fn ($query) => $query->whereIn('home_entry_id', [$pairing->home_entry_id, $pairing->away_entry_id])->orWhereIn('away_entry_id', [$pairing->home_entry_id, $pairing->away_entry_id]))->lockForUpdate()->exists();
        if ($busy || $sides[0] === null || $sides[1] === null) {
            throw new LogicException('An entry plays one pairing at a time, and a table needs both sides.');
        }

        $rules = GameCatalog::format($tournament->game, $tournament->format);
        $room = GameRoom::query()->create([
            'game' => $tournament->game, 'format' => $tournament->format, 'visibility' => GameRoomVisibility::Tournament,
            'rules_id' => $rules['rules_id'], 'rules_version' => $rules['rules_version'], 'config' => $tournament->config,
            'expires_at' => now()->addDays(self::ROOM_DAYS),
        ]);
        $match = $room->matches()->create(['number' => 1, 'status' => GameMatchStatus::Waiting]);
        foreach ($sides as $side => $entry) {
            foreach ($entry->members()->with('profile')->get() as $member) {
                $match->players()->create([
                    'seat' => $side + 2 * $member->slot, 'player_profile_id' => $member->player_profile_id, 'nickname' => $member->nickname(), 'adult_declared_at' => $member->profile?->adult_declared_at,
                ]);
            }
        }
        $pairing->update(['status' => PairingStatus::Live, 'game_room_id' => $room->id, 'deadline_at' => $this->grace($tournament, $pairing)]);
        $this->notify->entries($tournament, [$pairing->home_entry_id, $pairing->away_entry_id], 'A sua mesa está aberta. Entre e marque que está pronto.', "/jogos/mesas/{$room->uuid}");
    }

    /** How long both sides have to get ready from now on; nobody loses for arriving before the time. */
    public function grace(Tournament $tournament, TournamentPairing $pairing): \DateTimeInterface
    {
        return now()->max($pairing->scheduled_at ?? now())->addMinutes($tournament->tolerance_minutes);
    }

    /** The game had no winner: the same pairing again, at another table, with the score it already had. */
    public function replay(Tournament $tournament, TournamentPairing $pairing): void
    {
        $table = $pairing->replicate(['id']);
        $this->schedule($tournament, $pairing, now());
        $this->closeTable($table);
        $this->notify->entries($tournament, [$pairing->home_entry_id, $pairing->away_entry_id], "A partida terminou sem vencedor e será jogada de novo. Confirme a presença em até {$tournament->tolerance_minutes} minutos.");
    }

    /** After a pause, everybody has the whole tolerance again. */
    public function extendDeadlines(Tournament $tournament, bool $onlyLate = false): void
    {
        $until = now()->addMinutes($tournament->tolerance_minutes);
        TournamentPairing::query()->where('tournament_id', $tournament->id)->whereIn('status', [PairingStatus::Scheduled, PairingStatus::Live])->whereNotNull('deadline_at')->where('deadline_at', '<', $until)
            ->when($onlyLate, fn ($query) => $query->where('deadline_at', '<=', now()))->lockForUpdate()->get()
            ->each(function (TournamentPairing $pairing) use ($until, $onlyLate): void {
                $pairing->update(['deadline_at' => $until, 'announced_at' => null]);
                $this->refresh($pairing);
                if ($onlyLate) {
                    $this->incident($pairing, TournamentIncidentKind::ServiceFailure);
                }
            });
    }

    /** @param int|null $winner Entry that advances; null when neither does. */
    public function settle(Tournament $tournament, TournamentPairing $pairing, ?int $winner, PairingOutcome $outcome, ?string $note = null): void
    {
        $pairing->update(['status' => PairingStatus::Finished, 'winner_entry_id' => $winner, 'outcome' => $outcome, 'note' => $note, 'decided_at' => now(), 'deadline_at' => null]);
        // At the end of a game people are still looking at the table; in the other cases nobody is expected there.
        $outcome === PairingOutcome::Played ? $this->refresh($pairing) : $this->closeTable($pairing);
        if (in_array($outcome, [PairingOutcome::Walkover, PairingOutcome::DoubleWalkover], true)) {
            $this->incident($pairing, $outcome === PairingOutcome::Walkover ? TournamentIncidentKind::Walkover : TournamentIncidentKind::DoubleWalkover, array_filter(['note' => $note]));
        }

        if ($pairing->round === $this->lastRound($tournament)) {
            $this->finish($tournament, $pairing);

            return;
        }
        $this->tell($tournament, $pairing);
        $this->advance($tournament, $pairing);
    }

    /** Takes the winner to the next round and, when the other side is also known, gives that pairing a time. */
    public function advance(Tournament $tournament, TournamentPairing $pairing): void
    {
        $next = $this->next($pairing);
        $next->update([$pairing->position % 2 === 0 ? 'home_entry_id' : 'away_entry_id' => $pairing->winner_entry_id]);
        $this->resolve($tournament, $next);
    }

    /** Once both previous pairings are over: gives this one a time or, when somebody is missing, its result. */
    public function resolve(Tournament $tournament, TournamentPairing $pairing): void
    {
        $waiting = $pairing->round > 1 && TournamentPairing::query()->where('tournament_id', $tournament->id)->where('round', $pairing->round - 1)->whereIn('position', [2 * $pairing->position, 2 * $pairing->position + 1])
            ->lockForUpdate()->get()->contains(fn (TournamentPairing $feeder): bool => $feeder->status !== PairingStatus::Finished);
        if ($waiting) {
            return;
        }

        // Who gave up while waiting does not play.
        $sides = array_values(array_filter([$pairing->home_entry_id, $pairing->away_entry_id]));
        $here = array_values(array_filter($sides, fn (int $id): bool => $this->entry($id)?->isActive() === true));
        if (count($here) === 2) {
            $this->schedule($tournament, $pairing);
            $this->tellTime($tournament, $pairing);

            return;
        }
        $this->settle($tournament, $pairing, $here[0] ?? null, match (true) {
            count($sides) < 2 => PairingOutcome::NoOpponent,
            $here === [] => PairingOutcome::DoubleWalkover,
            default => PairingOutcome::Walkover,
        }, count($sides) < 2 ? null : 'Desistência ou desclassificação antes do confronto.');
    }

    public function next(TournamentPairing $pairing): TournamentPairing
    {
        return TournamentPairing::query()->where('tournament_id', $pairing->tournament_id)->where('round', $pairing->round + 1)->where('position', intdiv($pairing->position, 2))->lockForUpdate()->firstOrFail();
    }

    public function lastRound(Tournament $tournament): int
    {
        return (int) TournamentPairing::query()->where('tournament_id', $tournament->id)->lockForUpdate()->max('round');
    }

    /** Nobody plays there any more. Change the pairing first: a game that ends while it is live counts. */
    public function closeTable(TournamentPairing $pairing, GameEndReason $reason = GameEndReason::Admin): void
    {
        $room = $pairing->game_room_id === null ? null : GameRoom::query()->whereKey($pairing->game_room_id)->lockForUpdate()->first();
        if ($room === null || $room->closed_at !== null) {
            return;
        }
        if ($this->end->handle($room->currentMatch, $reason)) {
            return;
        }
        $room->update(['closed_at' => now()]);
        DB::afterCommit(fn () => $this->server->refresh([$room->uuid]));
    }

    /** The table shows the score of the pairing and its deadline. */
    public function refresh(TournamentPairing $pairing): void
    {
        $room = $pairing->room()->value('uuid');
        if ($room !== null) {
            DB::afterCommit(fn () => $this->server->refresh([$room]));
        }
    }

    /** @param array<string, mixed> $details */
    public function incident(TournamentPairing $pairing, TournamentIncidentKind $kind, array $details = []): void
    {
        TournamentIncident::query()->create(['tournament_id' => $pairing->tournament_id, 'tournament_pairing_id' => $pairing->id, 'kind' => $kind, 'details' => $details === [] ? null : $details]);
    }

    /** The final has a result. Called again when that result is corrected. */
    private function finish(Tournament $tournament, TournamentPairing $final): void
    {
        $champion = $this->entry($final->winner_entry_id);
        $runnerUp = $champion === null ? null : $this->entry($final->loserId());
        // Who gave up or was disqualified keeps no title.
        $runnerUp = $runnerUp?->isActive() === true ? $runnerUp : null;
        $tournament->update(['status' => TournamentStatus::Finished, 'finished_at' => now()]);
        $this->clearTitles($tournament);
        foreach ([[$champion, 1, AchievementKind::Champion], [$runnerUp, 2, AchievementKind::RunnerUp]] as [$entry, $place, $kind]) {
            $entry?->update(['placement' => $place]);
            foreach ($entry?->members()->whereNotNull('player_profile_id')->pluck('player_profile_id') ?? [] as $player) {
                PlayerAchievement::query()->create(['player_profile_id' => $player, 'tournament_id' => $tournament->id, 'kind' => $kind]);
            }
        }
        $this->notify->entries($tournament, [$champion?->id], 'Você é campeão! A conquista já está no seu perfil.');
        $this->notify->entries($tournament, [$runnerUp?->id], 'Você é vice-campeão! A conquista já está no seu perfil.');
        if ($champion === null) {
            $this->notify->entries($tournament, [$final->home_entry_id, $final->away_entry_id], 'O campeonato terminou sem campeão.');
        }
    }

    public function clearTitles(Tournament $tournament): void
    {
        PlayerAchievement::query()->where('tournament_id', $tournament->id)->delete();
        TournamentEntry::query()->where('tournament_id', $tournament->id)->whereNotNull('placement')->update(['placement' => null]);
    }

    private function tell(Tournament $tournament, TournamentPairing $pairing): void
    {
        $how = $pairing->outcome === PairingOutcome::Walkover ? ' por W.O.' : '';
        if ($pairing->outcome === PairingOutcome::DoubleWalkover) {
            $this->notify->entries($tournament, [$pairing->home_entry_id, $pairing->away_entry_id], 'Os dois lados faltaram, e ninguém avançou. A sua participação terminou.');
        } elseif ($pairing->outcome === PairingOutcome::NoOpponent) {
            $this->notify->entries($tournament, [$pairing->winner_entry_id], 'Você passou direto para a rodada seguinte: não há adversário.');
        } else {
            $this->notify->entries($tournament, [$pairing->winner_entry_id], "Você venceu o confronto{$how} e avançou.");
            $this->notify->entries($tournament, [$pairing->loserId()], "Você perdeu o confronto{$how}. A sua participação terminou.");
        }
    }

    public function tellTime(Tournament $tournament, TournamentPairing $pairing): void
    {
        $at = $pairing->scheduled_at?->setTimezone('America/Sao_Paulo')->format('d/m \à\s H\hi');
        foreach ([0, 1] as $side) {
            $rival = TournamentEntry::query()->with('members.profile')->find($pairing->entryAt(1 - $side));
            $this->notify->entries($tournament, [$pairing->entryAt($side)], "Próximo confronto: contra {$rival?->label()}, em {$at} (horário de Brasília).");
        }
    }

    private function entry(?int $id): ?TournamentEntry
    {
        return $id === null ? null : TournamentEntry::query()->whereKey($id)->lockForUpdate()->first();
    }
}
