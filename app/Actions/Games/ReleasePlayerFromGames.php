<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Models\GameMatchPlayer;
use App\Models\PlayerProfile;
use App\Models\PlayerReport;
use Illuminate\Support\Str;

/** Takes a suspended or deleted player out of the online tables. */
final class ReleasePlayerFromGames
{
    public function __construct(private readonly EndGameMatch $end, private readonly ReleaseSeat $release) {}

    /** Ends the open matches: the other team wins the ones already being played. */
    public function leaveTables(PlayerProfile $player): void
    {
        GameMatchPlayer::query()
            ->where('player_profile_id', $player->id)
            ->whereHas('match', fn ($query) => $query->whereIn('status', [GameMatchStatus::Waiting, GameMatchStatus::Playing]))
            ->with('match.room')
            ->get()
            ->each(function (GameMatchPlayer $seat): void {
                // At a table that can go on without this person, the host did nothing wrong: only the seat is freed.
                if ($seat->seat !== 0 && $seat->match->status === GameMatchStatus::Waiting && $this->release->handle($seat->match->room, $seat->key())) {
                    return;
                }
                $this->end->handle($seat->match, GameEndReason::AccountRemoved, 1 - $seat->team);
            });
    }

    /** Keeps the matches for the opponents, without anything that identifies the player. */
    public function anonymize(PlayerProfile $player): void
    {
        GameMatchPlayer::query()
            ->where('player_profile_id', $player->id)
            ->update(['player_profile_id' => null, 'nickname' => GameMatchPlayer::REMOVED, 'adult_declared_at' => null]);
        // The reports about the account leave with it (cascade); the ones it made stay without any trace of it.
        PlayerReport::query()->where('reporter_id', $player->id)
            ->each(fn (PlayerReport $report) => $report->update(['reporter_id' => null, 'reporter_key' => hash('sha256', Str::random(40))]));
    }
}
