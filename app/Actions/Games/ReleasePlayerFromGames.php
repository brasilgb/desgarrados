<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Models\GameMatchPlayer;
use App\Models\PlayerProfile;

/** Takes a suspended or deleted player out of the online tables. */
final class ReleasePlayerFromGames
{
    public function __construct(private readonly EndGameMatch $end) {}

    /** Ends the open matches: the opponent wins the ones already being played. */
    public function leaveTables(PlayerProfile $player): void
    {
        GameMatchPlayer::query()
            ->where('player_profile_id', $player->id)
            ->whereHas('match', fn ($query) => $query->whereIn('status', [GameMatchStatus::Waiting, GameMatchStatus::Playing]))
            ->with('match')
            ->get()
            ->each(fn (GameMatchPlayer $seat) => $this->end->handle($seat->match, GameEndReason::AccountRemoved, 1 - $seat->seat));
    }

    /** Keeps the matches for the opponents, without anything that identifies the player. */
    public function anonymize(PlayerProfile $player): void
    {
        GameMatchPlayer::query()
            ->where('player_profile_id', $player->id)
            ->update(['player_profile_id' => null, 'nickname' => GameMatchPlayer::REMOVED]);
    }
}
