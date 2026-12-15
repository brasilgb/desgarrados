<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Support\Games\GameCatalog;
use App\Support\Games\Multiplayer;
use App\Support\Tournaments\TournamentTable;
use Illuminate\Support\Facades\DB;

/**
 * Starts the waiting match of a room, or its rematch, with the seed the game server drew. Repeating a
 * request whose answer was lost returns the match that already started.
 */
final class StartGameMatch
{
    public function __construct(private readonly Multiplayer $multiplayer) {}

    /**
     * @param  array{seed: string, first_seat: int, module_version: string}  $start
     * @param  list<string>|null  $players  Keys of who agreed, by seat.
     * @return string|null Why it cannot start, or null when the match is being played.
     */
    public function start(string $matchUuid, array $start, ?array $players = null): ?string
    {
        $tournaments = $this->tournaments($matchUuid);

        return DB::transaction(function () use ($matchUuid, $start, $players, $tournaments): ?string {
            TournamentTable::lock($tournaments);
            $match = GameMatch::query()->where('uuid', $matchUuid)->lockForUpdate()->first();
            if ($match === null || ($match->status !== GameMatchStatus::Waiting && $match->status !== GameMatchStatus::Playing)) {
                return 'closed';
            }
            if ($match->status === GameMatchStatus::Playing) {
                return null;
            }
            if ($match->room->expires_at->isPast()) {
                return 'expired';
            }
            // Someone left or changed places meanwhile: those people did not agree to this match.
            if ($players !== null && $match->players->map(fn (GameMatchPlayer $player): string => $player->key())->all() !== $players) {
                return 'changed';
            }
            if (($problem = $this->problem($match)) !== null) {
                return $problem;
            }
            $match->update($this->playing($start));
            $this->started($match->room);
            $match->room->update(['invite_hash' => $match->room->isPublic() ? null : $match->room->invite_hash, 'invite_code' => null]);

            return null;
        }, 3);
    }

    /** @param array{seed: string, first_seat: int, module_version: string} $start */
    public function rematch(string $matchUuid, array $start): ?string
    {
        $tournaments = $this->tournaments($matchUuid);

        return DB::transaction(function () use ($matchUuid, $start, $tournaments): ?string {
            TournamentTable::lock($tournaments);
            $previous = GameMatch::query()->where('uuid', $matchUuid)->first();
            $room = $previous === null ? null : GameRoom::query()->whereKey($previous->game_room_id)->lockForUpdate()->first();
            if ($previous === null || $room === null || $room->closed_at !== null) {
                return 'closed';
            }
            $current = $room->currentMatch;
            if ($current->id !== $previous->id) {
                return $current->number === $previous->number + 1 && $current->status === GameMatchStatus::Playing ? null : 'closed';
            }
            // In a championship, the deadline of the pairing is what counts.
            if ($previous->status->isActive() || $previous->ended_at === null || (! $room->isTournament() && $previous->ended_at->lt(now()->subMinutes(config('games.rematch_minutes'))))) {
                return 'expired';
            }
            if (($problem = $this->problem($previous)) !== null) {
                return $problem;
            }

            $match = $room->matches()->create(['number' => $previous->number + 1] + $this->playing($start));
            foreach ($previous->players as $player) {
                $match->players()->create($player->only(['seat', 'player_profile_id', 'guest_hash', 'is_guest', 'nickname', 'adult_declared_at']));
            }
            $this->started($room);

            return null;
        }, 3);
    }

    private function problem(GameMatch $match): ?string
    {
        $players = $match->players()->with('profile.user')->get();

        return match (true) {
            ! $this->multiplayer->enabled() => 'disabled',
            $players->count() !== GameCatalog::seats($match->room->game, $match->room->format) => 'closed',
            $players->contains(fn (GameMatchPlayer $player): bool => ! $player->is_guest && $player->profile?->user->is_active !== true) => 'player_removed',
            $match->room->isTournament() => TournamentTable::problem($match->room),
            default => null,
        };
    }

    private function started(GameRoom $room): void
    {
        if ($room->isTournament()) {
            TournamentTable::started($room);
        }
    }

    /** @return list<int> */
    private function tournaments(string $matchUuid): array
    {
        return TournamentTable::of(GameRoom::query()->whereHas('matches', fn ($query) => $query->where('uuid', $matchUuid))->get()->toBase());
    }

    /**
     * @param  array{seed: string, first_seat: int, module_version: string}  $start
     * @return array<string, mixed>
     */
    private function playing(array $start): array
    {
        return $start + ['status' => GameMatchStatus::Playing, 'started_at' => now(), 'last_action_at' => now()];
    }
}
