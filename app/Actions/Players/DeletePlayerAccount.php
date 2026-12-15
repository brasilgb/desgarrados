<?php

declare(strict_types=1);

namespace App\Actions\Players;

use App\Actions\Games\ReleasePlayerFromGames;
use App\Actions\Tournaments\LeaveTournament;
use App\Models\User;
use App\Services\AdminAudit;
use Illuminate\Support\Facades\DB;

/**
 * Deletes a player's own account. The profile goes with it (cascade). The audit trail keeps only that
 * account #id was closed by its owner, without name, e-mail or nickname. Online matches stay, without
 * anything that identifies the player, so the opponents keep their results.
 */
final class DeletePlayerAccount
{
    public function __construct(private readonly AdminAudit $audit, private readonly ReleasePlayerFromGames $games, private readonly LeaveTournament $tournaments) {}

    public function handle(User $player): void
    {
        DB::transaction(function () use ($player): void {
            if ($player->playerProfile !== null) {
                $this->tournaments->everywhere($player->playerProfile);
                $this->games->leaveTables($player->playerProfile);
                $this->games->anonymize($player->playerProfile);
            }
            $player->notifications()->delete();
            $this->audit->record(null, 'player.self_deleted', $player);
            DB::table('sessions')->where('user_id', $player->id)->delete();
            DB::table('password_reset_tokens')->where('email', $player->email)->delete();
            $player->delete();
        }, 3);
    }
}
