<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\GameEndReason;
use App\Enums\GameRoomVisibility;
use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use App\Enums\TournamentIncidentKind;
use App\Events\GameMatchEnded;
use App\Events\GameResultConflicted;
use App\Models\GameMatch;
use App\Models\Tournament;
use App\Models\TournamentGame;
use App\Models\TournamentPairing;

/**
 * Listens to the end of the matches and keeps the ones of championships, in the same transaction: a result that
 * was stored has already moved the bracket. The same match never counts twice (also a unique key).
 */
final class RecordTournamentGame
{
    public function __construct(private readonly Bracket $bracket) {}

    public function ended(GameMatchEnded $event): void
    {
        $match = $event->match;
        $pairing = $this->pairing($match);
        if ($pairing === null || $pairing->status !== PairingStatus::Live || TournamentGame::query()->where('game_match_id', $match->id)->lockForUpdate()->exists()) {
            return;
        }
        $tournament = Tournament::lock($pairing->tournament_id);
        $number = (int) TournamentGame::query()->where('tournament_pairing_id', $pairing->id)->lockForUpdate()->max('number') + 1;
        $reason = $match->end_reason ?? GameEndReason::Infrastructure;
        TournamentGame::query()->forceCreate([
            'tournament_pairing_id' => $pairing->id, 'number' => $number, 'game_match_id' => $match->id, 'winner_side' => $match->winner_team,
            'score' => $match->score, 'end_reason' => $reason, 'ended_at' => $match->ended_at ?? now(),
        ]);
        if ($event->refused !== [] && max($event->refused) >= config('games.ranking.alerts.refused_actions')) {
            $this->bracket->incident($pairing, TournamentIncidentKind::RefusedActions, ['game' => $number, 'by_seat' => $event->refused]);
        }

        if ($match->winner_team === null) {
            $this->bracket->incident($pairing, TournamentIncidentKind::NoWinner, ['game' => $number, 'reason' => $reason->label()]);
            $this->bracket->replay($tournament, $pairing);

            return;
        }
        if ($reason !== GameEndReason::Completed) {
            $this->bracket->incident($pairing, TournamentIncidentKind::Abandonment, ['game' => $number, 'reason' => $reason->label()]);
        }
        $column = $match->winner_team === 0 ? 'home_wins' : 'away_wins';
        $pairing->update([$column => $pairing->{$column} + 1]);
        if ($pairing->{$column} >= $tournament->winsNeeded()) {
            $this->bracket->settle($tournament, $pairing, $pairing->entryAt($match->winner_team), PairingOutcome::Played);

            return;
        }
        $pairing->update(['deadline_at' => now()->addMinutes($tournament->tolerance_minutes)]);
        $this->bracket->refresh($pairing);
    }

    public function conflicted(GameResultConflicted $event): void
    {
        $pairing = $this->pairing($event->match);
        if ($pairing !== null) {
            $this->bracket->incident($pairing, TournamentIncidentKind::ConflictingResult);
        }
    }

    private function pairing(GameMatch $match): ?TournamentPairing
    {
        return $match->room->visibility === GameRoomVisibility::Tournament ? TournamentPairing::query()->where('game_room_id', $match->game_room_id)->lockForUpdate()->first() : null;
    }
}
