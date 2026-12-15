<?php

declare(strict_types=1);

namespace App\Actions\Players;

use App\Actions\Games\ReleasePlayerFromGames;
use App\Actions\Tournaments\LeaveTournament;
use App\Models\User;
use App\Services\AdminAudit;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/** Suspends or reactivates a player account and records who did it and why. */
final class ChangePlayerStatus
{
    public function __construct(private readonly AdminAudit $audit, private readonly ReleasePlayerFromGames $games, private readonly LeaveTournament $tournaments) {}

    public function suspend(User $admin, User $player, ?string $reason): void
    {
        $this->guard($player);

        DB::transaction(function () use ($admin, $player, $reason): void {
            $player->forceFill(['is_active' => false, 'remember_token' => null])->save();
            // End every open session at once; EnsureAccountIsActive also catches the next request.
            DB::table('sessions')->where('user_id', $player->id)->delete();
            if ($player->playerProfile !== null) {
                $this->tournaments->everywhere($player->playerProfile);
                $this->games->leaveTables($player->playerProfile);
            }
            $this->audit->record($admin, 'player.suspended', $player, array_filter(['reason' => $reason]));
        }, 3);
    }

    public function reactivate(User $admin, User $player, ?string $reason): void
    {
        $this->guard($player);

        DB::transaction(function () use ($admin, $player, $reason): void {
            $player->forceFill(['is_active' => true])->save();
            $this->audit->record($admin, 'player.reactivated', $player, array_filter(['reason' => $reason]));
        });
    }

    private function guard(User $player): void
    {
        if (! $player->isPlayer()) {
            throw new InvalidArgumentException('Only player accounts are managed here.');
        }
    }
}
