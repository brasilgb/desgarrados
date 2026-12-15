<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Models\GameConnectionTicket;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Services\GameServer;
use Illuminate\Support\Facades\DB;

/**
 * Before the match starts, the visitor of a public table gives the seat back and the table returns to the
 * hall. In a private table there is nobody else to wait for: leaving it ends the table (EndGameMatch).
 */
final class ReleaseSeat
{
    public function __construct(private readonly GameServer $server) {}

    /** @param string|null $key Only if the seat still belongs to this person. */
    public function handle(GameRoom $room, ?string $key = null): bool
    {
        return DB::transaction(function () use ($room, $key): bool {
            $room = GameRoom::query()->whereKey($room->id)->where('visibility', GameRoomVisibility::Public)->lockForUpdate()->first();
            $match = $room?->currentMatch()->lockForUpdate()->first();
            $visitor = $match?->players()->where('seat', 1)->first();
            if ($room === null || $match === null || ! $visitor instanceof GameMatchPlayer || $match->status !== GameMatchStatus::Waiting || ($key !== null && $visitor->key() !== $key)) {
                return false;
            }
            $visitor->delete();
            // A ticket names the seat, not the person: none may survive for whoever sits there next.
            GameConnectionTicket::query()->where('game_match_id', $match->id)->where('seat', 1)->delete();
            $uuid = $room->uuid;
            DB::afterCommit(fn () => $this->server->refresh([$uuid], lobby: true));

            return true;
        }, 3);
    }
}
