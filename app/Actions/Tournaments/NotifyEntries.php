<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Models\PlayerProfile;
use App\Models\Tournament;
use App\Models\TournamentMember;
use App\Notifications\TournamentNotice;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/** Internal notices, written only after the change they tell about is stored. A failure here undoes nothing. */
final class NotifyEntries
{
    /** @param list<int|null> $entries */
    public function entries(Tournament $tournament, array $entries, string $text, ?string $url = null): void
    {
        $this->members(TournamentMember::query()->whereIn('tournament_entry_id', array_filter($entries))->pluck('player_profile_id')->all(), $tournament, $text, $url);
    }

    public function everyone(Tournament $tournament, string $text): void
    {
        $this->members(TournamentMember::query()->where('tournament_id', $tournament->id)->pluck('player_profile_id')->all(), $tournament, $text);
    }

    public function player(PlayerProfile $player, Tournament $tournament, string $text, ?string $url = null): void
    {
        $this->members([$player->id], $tournament, $text, $url);
    }

    /** @param array<int, int|null> $profiles */
    private function members(array $profiles, Tournament $tournament, string $text, ?string $url = null): void
    {
        $profiles = array_filter($profiles);
        if ($profiles === []) {
            return;
        }
        $notice = TournamentNotice::about($tournament, $text, $url);
        DB::afterCommit(fn () => rescue(fn () => Notification::send(PlayerProfile::query()->whereKey($profiles)->with('user')->get()->pluck('user'), $notice)));
    }
}
