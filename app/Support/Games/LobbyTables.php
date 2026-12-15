<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

/**
 * The public tables as the hall shows them: the nickname of the host, the rules and the state. Private
 * tables never enter these queries, and nothing here comes from inside a match.
 */
final class LobbyTables
{
    private const WAITING = 200;

    private const PLAYING = 20;

    private const ENDED = 5;

    private const ENDED_MINUTES = 5;

    public function __construct(private readonly Multiplayer $multiplayer) {}

    /** @return array{open: bool, playing: int, tables: list<array<string, mixed>>} */
    public function snapshot(): array
    {
        $waiting = $this->query()->where('status', GameMatchStatus::Waiting)
            ->whereHas('room', fn (Builder $room) => $room->where('expires_at', '>', now()))
            ->oldest('id')->limit(self::WAITING)->get();
        $playing = $this->query()->where('status', GameMatchStatus::Playing)->latest('id')->limit(self::PLAYING)->get();
        // Only tables where people played and that did not go on to a rematch, once each.
        $ended = $this->query()->where('ended_at', '>', now()->subMinutes(self::ENDED_MINUTES))->whereNotNull('started_at')
            ->whereDoesntHave('room.matches', fn (Builder $match) => $match->where('status', GameMatchStatus::Playing))
            ->latest('ended_at')->limit(self::ENDED * 4)->get()->unique('game_room_id')->take(self::ENDED);

        return [
            'open' => $this->multiplayer->lobbyEnabled(),
            'playing' => $playing->count() < self::PLAYING ? $playing->count() : $this->query()->where('status', GameMatchStatus::Playing)->count(),
            'tables' => [...$this->rows($waiting), ...$this->rows($playing), ...$this->rows($ended)],
        ];
    }

    /** @return Builder<GameMatch> */
    private function query(): Builder
    {
        return GameMatch::query()
            ->whereHas('room', fn (Builder $room) => $room->where('visibility', GameRoomVisibility::Public))
            ->with(['room', 'players']);
    }

    /**
     * @param  Collection<int, GameMatch>  $matches
     * @return list<array<string, mixed>>
     */
    private function rows(Collection $matches): array
    {
        return array_values($matches->map(fn (GameMatch $match): array => [
            'room' => $match->room->uuid,
            'game' => $match->room->game,
            'format' => $match->room->format,
            'host' => (string) $match->players->firstWhere('seat', 0)?->nickname,
            'config' => $match->room->config,
            'status' => $match->status->isActive() ? $match->status->value : 'ended',
            'seats' => GameCatalog::seats($match->room->game, $match->room->format),
            'taken' => $match->players->count(),
            // Seats for who is in the hall; one may be kept for an invited partner.
            'open' => count($match->room->freeSeats($match)),
            // Who took the other seats, for the game server only: it never reaches a browser.
            'visitors' => array_values($match->players->where('seat', '!=', 0)->map(fn (GameMatchPlayer $player): string => $player->key())->all()),
            'since' => ($match->status->isActive() ? $match->started_at ?? $match->created_at : $match->ended_at)?->getTimestampMs(),
        ])->all());
    }
}
