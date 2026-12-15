<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Models\GameConnectionTicket;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Services\GameServer;
use Illuminate\Support\Facades\DB;

/** Before the match, a visitor moves to another free seat, and so chooses the partner. The host stays: the others sit around. */
final class ChangeSeat
{
    public function __construct(private readonly GameServer $server) {}

    /** False when the seat is not free or the match already started. */
    public function handle(GameRoom $room, GameMatchPlayer $player, int $seat): bool
    {
        return DB::transaction(function () use ($room, $player, $seat): bool {
            $room = GameRoom::query()->whereKey($room->id)->lockForUpdate()->firstOrFail();
            $match = $room->currentMatch()->with('players')->lockForUpdate()->firstOrFail();
            $current = $match->players->firstWhere('id', $player->id);
            if ($current?->seat === $seat) {
                return true;
            }
            if ($current === null || $current->seat === 0 || $match->status !== GameMatchStatus::Waiting || ! in_array($seat, $room->freeSeats($match), true)) {
                return false;
            }
            // A ticket names the seat, not the person.
            GameConnectionTicket::query()->where('game_match_id', $match->id)->whereIn('seat', [$current->seat, $seat])->delete();
            $current->update(['seat' => $seat]);
            [$uuid, $public] = [$room->uuid, $room->isPublic()];
            DB::afterCommit(fn () => $this->server->refresh([$uuid], lobby: $public));

            return true;
        }, 3);
    }
}
