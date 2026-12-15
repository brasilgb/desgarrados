<?php

declare(strict_types=1);

namespace App\Support\Tournaments;

use App\Enums\PairingStatus;
use App\Enums\TournamentStatus;
use App\Models\GameRoom;
use App\Models\Tournament;
use App\Models\TournamentPairing;
use Illuminate\Support\Collection;

/** The only door from the online tables to the championships. */
final class TournamentTable
{
    /**
     * Championships of these rooms. Ask it before the transaction begins: a plain read inside it would fix what
     * every other plain read sees, before the locks.
     *
     * @param  Collection<int, GameRoom>  $rooms
     * @return list<int>
     */
    public static function of(Collection $rooms): array
    {
        $rooms = $rooms->filter(fn (GameRoom $room): bool => $room->isTournament());

        return $rooms->isEmpty() ? [] : array_values(TournamentPairing::query()->whereIn('game_room_id', $rooms->pluck('id'))->distinct()->orderBy('tournament_id')->pluck('tournament_id')->all());
    }

    /**
     * Before any match is locked, so a result and a decision of the same championship never wait for each other
     * in opposite orders.
     *
     * @param  list<int>  $tournaments
     */
    public static function lock(array $tournaments): void
    {
        if ($tournaments !== []) {
            Tournament::query()->whereKey($tournaments)->orderBy('id')->lockForUpdate()->get('id');
        }
    }

    /** Why the next game cannot start, or null. */
    public static function problem(GameRoom $room): ?string
    {
        $pairing = self::pairing($room);
        $tournament = $pairing === null ? null : Tournament::lock($pairing->tournament_id);

        return match (true) {
            $tournament === null || $pairing->status !== PairingStatus::Live || $tournament->status !== TournamentStatus::Running => 'closed',
            $tournament->suspended_at !== null => 'suspended',
            default => null,
        };
    }

    /** Nobody can lose by absence while a game is being played. */
    public static function started(GameRoom $room): void
    {
        self::pairing($room)?->update(['deadline_at' => null]);
    }

    /**
     * What the table shows about the pairing.
     *
     * @return array{title: string, best_of: int, wins: list<int>, over: bool, suspended: bool, deadline: int|null}|null
     */
    public static function series(GameRoom $room): ?array
    {
        $pairing = $room->isTournament() ? TournamentPairing::query()->where('game_room_id', $room->id)->with('tournament')->first() : null;

        return $pairing === null ? null : [
            'title' => $pairing->tournament->title(),
            'best_of' => $pairing->tournament->best_of,
            'wins' => [$pairing->home_wins, $pairing->away_wins],
            'over' => $pairing->status !== PairingStatus::Live,
            'suspended' => $pairing->tournament->suspended_at !== null,
            'deadline' => $pairing->deadline_at?->getTimestampMs(),
        ];
    }

    /**
     * The championship of this table, also after the pairing went to another one.
     *
     * @return array{title: string, url: string}|null
     */
    public static function link(GameRoom $room): ?array
    {
        if (! $room->isTournament()) {
            return null;
        }
        $pairing = TournamentPairing::query()->where('game_room_id', $room->id)->orWhereHas('games', fn ($game) => $game->whereIn('game_match_id', $room->matches()->select('id')))->with('tournament')->first();

        return $pairing === null ? null : ['title' => $pairing->tournament->title(), 'url' => route('tournaments.show', $pairing->tournament)];
    }

    private static function pairing(GameRoom $room): ?TournamentPairing
    {
        return TournamentPairing::query()->where('game_room_id', $room->id)->lockForUpdate()->first();
    }
}
