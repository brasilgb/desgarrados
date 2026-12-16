<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\Tournament;

/** Which ways into Truco are open now, according to the switches of the panel. */
final class TrucoAccess
{
    public function __construct(private readonly Multiplayer $multiplayer, private readonly RankingSettings $ranking) {}

    /** @return array{onlineTables: bool, hall: bool, ranking: bool, tournaments: bool} */
    public function current(): array
    {
        return [
            'onlineTables' => $this->multiplayer->enabled(),
            'hall' => $this->multiplayer->lobbyEnabled(),
            'ranking' => $this->ranking->enabled(),
            'tournaments' => Tournament::query()->visible()->where('game', GameCatalog::TRUCO)->exists(),
        ];
    }
}
