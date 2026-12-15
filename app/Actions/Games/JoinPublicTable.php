<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Models\GameRoom;
use App\Models\PlayerProfile;
use App\Services\GameServer;
use Illuminate\Support\Facades\DB;

/**
 * Takes the free seat of a public table. The room row is locked: of two people tapping at the same time,
 * one sits and the other is told that the seat is gone. The unique seat of the match backs that up.
 */
final class JoinPublicTable
{
    public function __construct(private readonly PlayerSeats $seats, private readonly GameServer $server) {}

    /** False when the seat is no longer free. */
    public function handle(GameRoom $room, PlayerProfile $player): bool
    {
        return DB::transaction(function () use ($room, $player): bool {
            $this->seats->lock($player);
            $room = GameRoom::query()->whereKey($room->id)->where('visibility', GameRoomVisibility::Public)->lockForUpdate()->first();
            $match = $room?->currentMatch()->with('players')->first();
            if ($room === null || $match === null || $room->closed_at !== null || $room->expires_at->isPast() || $match->status !== GameMatchStatus::Waiting) {
                return false;
            }
            if ($match->players->contains('player_profile_id', $player->id)) {
                return true;
            }
            if ($match->players->count() !== 1) {
                return false;
            }
            $this->seats->ensureNoPublicTable($player);
            $this->seats->ensureRoomForAnother($player);

            $match->players()->create(['seat' => 1, 'player_profile_id' => $player->id, 'nickname' => $player->nickname, 'adult_declared_at' => $player->adult_declared_at]);
            $room->update(['expires_at' => now()->addMinutes(config('games.invite_minutes'))]);
            $uuid = $room->uuid;
            DB::afterCommit(fn () => $this->server->refresh([$uuid], lobby: true));

            return true;
        }, 3);
    }
}
