<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Models\GameRoom;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * At a public table of pairs, the host may keep the seat in front for a partner, with an invite that only
 * opens that seat. Giving it up lets anyone sit there.
 */
final class InvitePartner
{
    public function __construct(private readonly GameServer $server) {}

    /** False when the seat was already taken or the table is no longer waiting. */
    public function handle(GameRoom $room, bool $keep): bool
    {
        return DB::transaction(function () use ($room, $keep): bool {
            $room = GameRoom::query()->whereKey($room->id)->lockForUpdate()->firstOrFail();
            $match = $room->currentMatch()->with('players')->lockForUpdate()->firstOrFail();
            if (! $room->isPublic() || $room->closed_at !== null || GameCatalog::seats($room->game, $room->format) < 4 || $match->status !== GameMatchStatus::Waiting || $match->players->contains('seat', GameCatalog::PARTNER_SEAT)) {
                return false;
            }
            if ($keep && $room->inviteIsOpen()) {
                return true;
            }
            $room->update($keep ? self::invite() : ['invite_hash' => null, 'invite_code' => null, 'invite_used_at' => null]);
            $uuid = $room->uuid;
            DB::afterCommit(fn () => $this->server->refresh([$uuid], lobby: true));

            return true;
        }, 3);
    }

    /** @return array{invite_hash: string, invite_code: string, invite_used_at: null} A new secret link. */
    public static function invite(): array
    {
        $code = Str::random(43);

        return ['invite_hash' => hash('sha256', $code), 'invite_code' => $code, 'invite_used_at' => null];
    }
}
