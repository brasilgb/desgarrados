<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Actions\Games\Ranking\RecordRankedResult;
use App\Enums\GameEndReason;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use Illuminate\Support\Facades\DB;

/**
 * Adds an ended match to the totals of its registered players, exactly once. Call it inside the
 * transaction that ended the match, or with the row locked. Matches without a winner only get the mark.
 * The classification has rules of its own (RecordRankedResult) and follows in the same transaction.
 */
final class RecordMatchStats
{
    public function __construct(private readonly RecordRankedResult $ranking) {}

    public function handle(GameMatch $match): void
    {
        if ($match->status->isActive() || $match->stats_recorded_at !== null) {
            return;
        }
        $match->update(['stats_recorded_at' => now()]);
        if ($match->winner_team === null) {
            return;
        }

        $players = $match->players()->get();
        // Always in the same order, so two matches of the same people do not wait for each other.
        foreach ($players->whereNotNull('player_profile_id')->sortBy('player_profile_id') as $player) {
            $won = $player->team === $match->winner_team;
            $totals = [
                'played' => 1,
                'won' => (int) $won,
                'completed' => (int) ($match->end_reason === GameEndReason::Completed),
                // In pairs, the partner of who left loses too, but did not leave.
                'abandoned' => (int) ($match->left_seat === $player->seat),
                'points_for' => $match->score[$player->team] ?? 0,
                'points_against' => $match->score[1 - $player->team] ?? 0,
            ];
            $row = [
                'player_profile_id' => $player->player_profile_id, 'game' => $match->room->game, 'format' => $match->room->format,
                'against_guests' => $players->contains(fn (GameMatchPlayer $other): bool => $other->is_guest),
            ];
            DB::table('player_game_stats')->insertOrIgnore([...$row, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('player_game_stats')->where($row)->incrementEach($totals, ['updated_at' => now()]);
        }
        $this->ranking->handle($match, $players);
    }
}
