<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Models\GameMatch;
use App\Models\GameRoom;
use App\Models\PlayerProfile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

/** How many tables one account may hold. Call `lock` first, inside the transaction that takes the seat. */
final class PlayerSeats
{
    /** Serializes the requests of the same player, so no limit can be passed by parallel clicks. */
    public function lock(PlayerProfile $player): void
    {
        PlayerProfile::query()->whereKey($player->id)->lockForUpdate()->first();
    }

    public function ensureRoomForAnother(PlayerProfile $player): void
    {
        // The tables of a championship are opened by it, and cannot keep anyone from opening others.
        if ($this->active($player)->whereHas('room', fn (Builder $room) => $room->where('visibility', '!=', GameRoomVisibility::Tournament))->count() >= config('games.max_active_rooms')) {
            throw ValidationException::withMessages(['game' => 'Você já tem '.config('games.max_active_rooms').' mesas abertas. Termine ou cancele uma delas antes de abrir outra.']);
        }
    }

    /** One public table at a time: whoever sits at two leaves someone waiting. */
    public function ensureNoPublicTable(PlayerProfile $player): void
    {
        if ($this->publicTable($player) !== null) {
            throw ValidationException::withMessages(['game' => 'Você já está em uma mesa do salão. Termine ou saia dela antes de ir para outra.']);
        }
    }

    public function publicTable(PlayerProfile $player): ?GameRoom
    {
        return $this->active($player)
            ->whereHas('room', fn (Builder $room) => $room->where('visibility', GameRoomVisibility::Public))
            ->with('room')->latest('id')->first()?->room;
    }

    /** @return Builder<GameMatch> */
    private function active(PlayerProfile $player): Builder
    {
        return GameMatch::query()
            ->whereHas('players', fn (Builder $query) => $query->where('player_profile_id', $player->id))
            ->where(fn (Builder $query) => $query
                ->where('status', GameMatchStatus::Playing)
                ->orWhere(fn (Builder $waiting) => $waiting->where('status', GameMatchStatus::Waiting)->whereHas('room', fn (Builder $room) => $room->where('expires_at', '>', now()))));
    }
}
