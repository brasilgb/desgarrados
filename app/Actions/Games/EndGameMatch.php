<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Events\GameMatchEnded;
use App\Models\GameMatch;
use App\Services\GameServer;
use App\Support\Tournaments\TournamentTable;
use Illuminate\Support\Facades\DB;

/**
 * Ends a match from the portal's side (cancelled, closed, account removed, expired) and closes its room.
 * The game server is told afterwards; if it cannot be reached it finds out on its own.
 */
final class EndGameMatch
{
    public function __construct(private readonly GameServer $server, private readonly RecordMatchStats $stats) {}

    /** False when the match had already ended or, with `$onlyWaiting`, when it had already started. */
    public function handle(GameMatch $match, GameEndReason $reason, ?int $winnerTeam = null, bool $onlyWaiting = false): bool
    {
        $tournaments = TournamentTable::of(collect([$match->room]));

        return DB::transaction(function () use ($match, $reason, $winnerTeam, $onlyWaiting, $tournaments): bool {
            TournamentTable::lock($tournaments);
            $match = GameMatch::query()->whereKey($match->id)->lockForUpdate()->firstOrFail();
            if (! $match->status->isActive() || ($onlyWaiting && $match->status !== GameMatchStatus::Waiting)) {
                return false;
            }
            $played = $match->status === GameMatchStatus::Playing;

            $match->update([
                'status' => $played ? $reason->status() : GameMatchStatus::Cancelled,
                'end_reason' => $reason,
                'winner_team' => $played && $reason->hasWinner() ? $winnerTeam : null,
                'ended_at' => now(),
            ]);
            $this->stats->handle($match);
            $match->room->update(['closed_at' => now(), 'invite_code' => null]);
            event(new GameMatchEnded($match));
            $room = $match->room->uuid;
            $public = $match->room->isPublic();
            DB::afterCommit(fn () => $this->server->refresh([$room], lobby: $public));

            return true;
        }, 3);
    }
}
