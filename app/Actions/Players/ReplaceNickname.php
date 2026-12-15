<?php

declare(strict_types=1);

namespace App\Actions\Players;

use App\Enums\GameMatchStatus;
use App\Models\BlockedNickname;
use App\Models\GameMatchPlayer;
use App\Models\PlayerProfile;
use App\Notifications\NicknameReplaced;
use App\Services\GameServer;
use App\Support\Nickname;
use Illuminate\Support\Facades\DB;

/**
 * Takes a nickname refused by the administration out of every table and forbids its use from now on. An
 * account gets a neutral one and may choose another in its profile.
 */
final class ReplaceNickname
{
    public function __construct(private readonly GameServer $server) {}

    public function handle(string $nickname, ?PlayerProfile $player): void
    {
        DB::transaction(function () use ($nickname, $player): void {
            BlockedNickname::query()->createOrFirst(['nickname_key' => Nickname::key($nickname)]);
            $neutral = $this->neutral($player === null ? 'visita' : 'vivente');

            $seats = GameMatchPlayer::query()->where('nickname', $nickname)
                ->when($player === null, fn ($query) => $query->where('is_guest', true), fn ($query) => $query->where('player_profile_id', $player->id));
            $open = (clone $seats)->whereHas('match', fn ($match) => $match->whereIn('status', [GameMatchStatus::Waiting, GameMatchStatus::Playing]))->with('match.room')->get();
            $seats->update(['nickname' => $neutral]);

            // The person may have changed it before the decision.
            if ($player !== null && $player->nickname === $nickname) {
                $player->update(['nickname' => $neutral]);
                DB::afterCommit(fn () => $player->user->notify(new NicknameReplaced($neutral)));
            }
            if ($open->isNotEmpty()) {
                $rooms = array_values(array_unique($open->map(fn (GameMatchPlayer $seat): string => $seat->match->room->uuid)->all()));
                DB::afterCommit(fn () => $this->server->refresh($rooms, lobby: true));
            }
        }, 3);
    }

    private function neutral(string $prefix): string
    {
        do {
            $nickname = $prefix.random_int(10000, 99999999);
        } while (PlayerProfile::query()->where('nickname_key', $nickname)->exists());

        return $nickname;
    }
}
