<?php

declare(strict_types=1);

namespace App\Actions\Players;

use App\Models\User;
use App\Services\AdminAudit;
use Illuminate\Support\Facades\DB;

/**
 * Deletes a player's own account. The profile goes with it (cascade). The audit trail keeps only that
 * account #id was closed by its owner, without name, e-mail or nickname. Future match history will be
 * anonymised here instead of deleted, so opponents' records stay consistent.
 */
final class DeletePlayerAccount
{
    public function __construct(private readonly AdminAudit $audit) {}

    public function handle(User $player): void
    {
        DB::transaction(function () use ($player): void {
            $this->audit->record(null, 'player.self_deleted', $player);
            DB::table('sessions')->where('user_id', $player->id)->delete();
            DB::table('password_reset_tokens')->where('email', $player->email)->delete();
            $player->delete();
        });
    }
}
