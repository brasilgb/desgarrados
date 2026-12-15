<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Models\GameMatch;
use App\Models\GameRoom;
use App\Models\PlayerProfile;
use App\Support\Games\GameCatalog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Opens a private room with its invite and seats its creator. */
final class CreateGameRoom
{
    /** @param array<string, mixed> $config Already validated. */
    public function handle(PlayerProfile $creator, string $game, array $config): GameRoom
    {
        $definition = GameCatalog::get($game);

        return DB::transaction(function () use ($creator, $game, $config, $definition): GameRoom {
            // Serializes the requests of the same player, so the limit cannot be passed by parallel clicks.
            PlayerProfile::query()->whereKey($creator->id)->lockForUpdate()->first();
            if ($this->activeRooms($creator) >= config('games.max_active_rooms')) {
                throw ValidationException::withMessages(['game' => 'Você já tem '.config('games.max_active_rooms').' mesas abertas. Termine ou cancele uma delas antes de criar outra.']);
            }

            $code = Str::random(43);
            $room = GameRoom::query()->create([
                'game' => $game,
                'format' => $definition['format'],
                'rules_id' => $definition['rules_id'],
                'rules_version' => $definition['rules_version'],
                'config' => $config,
                'created_by' => $creator->id,
                'invite_hash' => hash('sha256', $code),
                'invite_code' => $code,
                'expires_at' => now()->addMinutes(config('games.invite_minutes')),
            ]);
            $match = $room->matches()->create(['number' => 1, 'status' => GameMatchStatus::Waiting]);
            $match->players()->create(['seat' => 0, 'player_profile_id' => $creator->id, 'nickname' => $creator->nickname]);

            return $room;
        }, 3);
    }

    private function activeRooms(PlayerProfile $player): int
    {
        return GameMatch::query()
            ->whereHas('players', fn (Builder $query) => $query->where('player_profile_id', $player->id))
            ->where(fn (Builder $query) => $query
                ->where('status', GameMatchStatus::Playing)
                ->orWhere(fn (Builder $waiting) => $waiting->where('status', GameMatchStatus::Waiting)->whereHas('room', fn (Builder $room) => $room->where('expires_at', '>', now()))))
            ->count();
    }
}
