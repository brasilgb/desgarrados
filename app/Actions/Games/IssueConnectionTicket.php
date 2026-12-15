<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Models\GameConnectionTicket;
use App\Models\GameMatchPlayer;
use Illuminate\Support\Str;

/** A random single-use key that opens one connection of one person, at the seat that person has when it is used. The database keeps only its hash. */
final class IssueConnectionTicket
{
    public function handle(GameMatchPlayer $seat): string
    {
        $ticket = Str::random(64);
        GameConnectionTicket::query()->create([
            'hash' => hash('sha256', $ticket),
            'game_match_id' => $seat->game_match_id,
            'game_match_player_id' => $seat->id,
            'expires_at' => now()->addSeconds(config('games.ticket_seconds')),
        ]);

        return $ticket;
    }
}
