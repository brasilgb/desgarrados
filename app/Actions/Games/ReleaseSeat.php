<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Models\GameConnectionTicket;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use Illuminate\Support\Facades\DB;

/**
 * Before the match starts, a visitor gives the seat back and the others go on waiting: at a public table and
 * at a private one of pairs. In a private 1×1 there is nobody else to wait for: leaving ends it (EndGameMatch).
 */
final class ReleaseSeat
{
    public function __construct(private readonly GameServer $server) {}

    /** Whether the table goes on without one of its visitors. */
    public static function keepsTheTable(GameRoom $room): bool
    {
        return $room->isPublic() || GameCatalog::seats($room->game, $room->format) > 2;
    }

    /** @param string $key Of the person who leaves, wherever they sit now. */
    public function handle(GameRoom $room, string $key): bool
    {
        return DB::transaction(function () use ($room, $key): bool {
            $room = GameRoom::query()->whereKey($room->id)->lockForUpdate()->first();
            $match = $room?->currentMatch()->lockForUpdate()->first();
            $visitor = $match?->players()->where('seat', '!=', 0)->get()->first(fn (GameMatchPlayer $player): bool => $player->key() === $key);
            if ($room === null || $match === null || $visitor === null || $match->status !== GameMatchStatus::Waiting || ! self::keepsTheTable($room)) {
                return false;
            }
            $visitor->delete();
            // A ticket names the seat, not the person: none may survive for whoever sits there next.
            GameConnectionTicket::query()->where('game_match_id', $match->id)->where('seat', $visitor->seat)->delete();
            if ($room->invite_used_at !== null) {
                $room->update(['invite_used_at' => null]);
            }
            [$uuid, $public] = [$room->uuid, $room->isPublic()];
            DB::afterCommit(fn () => $this->server->refresh([$uuid], lobby: $public));

            return true;
        }, 3);
    }
}
