<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Support\Tournaments\TournamentTable;

/**
 * A room as the game server needs it. INTERNAL: it has the seed and every action, so it only travels in
 * answers to signed requests.
 */
final class GameRoomPayload
{
    /** @return array<string, mixed> */
    public static function make(GameRoom $room): array
    {
        $match = $room->currentMatch()->with('players')->firstOrFail();

        return [
            'room' => $room->uuid,
            'game' => $room->game,
            'format' => $room->format,
            'visibility' => $room->visibility->value,
            'rules' => ['id' => $room->rules_id, 'version' => $room->rules_version],
            'config' => $room->config,
            'match' => [
                'id' => $match->uuid,
                'number' => $match->number,
                'status' => $match->status->value,
                'end_reason' => $match->end_reason?->value,
                'winner' => $match->winner_team,
                'left' => $match->left_seat,
                'score' => $match->score,
                'module_version' => $match->module_version,
                'first_seat' => $match->first_seat,
                'seed' => $match->seed,
                'entries' => $match->events()->toBase()->get(['seq', 'seat', 'action_id', 'automatic', 'action', 'events'])->map(fn (object $event): array => [
                    'seq' => (int) $event->seq,
                    'seat' => (int) $event->seat,
                    'action_id' => $event->action_id,
                    'automatic' => (bool) $event->automatic,
                    'action' => json_decode($event->action, true),
                    'events' => json_decode($event->events, true),
                ])->all(),
            ],
            // Seat only an invited partner may take, at a public table of pairs.
            'kept' => $room->isPublic() && $room->inviteIsOpen() ? GameCatalog::PARTNER_SEAT : null,
            'series' => TournamentTable::series($room),
            'closed' => $room->closed_at !== null,
            'players' => $match->players->map(fn (GameMatchPlayer $player): array => [
                'seat' => $player->seat,
                'key' => $player->key(),
                'nickname' => $player->nickname,
                'kind' => $player->is_guest ? 'guest' : 'player',
            ])->all(),
        ];
    }
}
