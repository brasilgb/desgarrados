<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Models\GameRoom;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use App\Support\Games\GameParticipant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Takes a free seat of a private table with the invite; the request already has the declaration of age. The
 * room row is locked: when two people confirm at the same time, the second one finds the seat taken, and the
 * unique seat of the match backs that up. The invite works until the last seat is taken.
 */
final class JoinGameRoom
{
    public function __construct(private readonly GameServer $server) {}

    /** @param int|null $seat The one chosen; null takes the next. */
    public function handle(GameRoom $room, GameParticipant $participant, ?string $guestNickname, ?int $seat = null): void
    {
        DB::transaction(function () use ($room, $participant, $guestNickname, $seat): void {
            $room = GameRoom::query()->whereKey($room->id)->lockForUpdate()->firstOrFail();
            $match = $room->currentMatch()->with('players')->firstOrFail();
            if ($participant->seatIn($match) !== null) {
                return;
            }
            $free = $room->freeSeats($match);
            if ($room->isPublic() || ! $room->inviteIsOpen() || $free === []) {
                throw ValidationException::withMessages(['invite' => 'Este convite não vale mais. Peça um novo a quem convidou.']);
            }

            if ($seat !== null && ! in_array($seat, $free, true)) {
                throw ValidationException::withMessages(['seat' => 'Esse lugar acabou de ser ocupado. Escolha outro.']);
            }
            $profile = $participant->profile;
            $match->players()->create([
                'seat' => $seat ?? $free[0],
                'player_profile_id' => $profile?->id,
                'guest_hash' => $profile === null ? $participant->guestHash() : null,
                'is_guest' => $profile === null,
                'nickname' => $profile === null ? $guestNickname : $profile->nickname,
                'adult_declared_at' => $profile === null ? now() : $profile->adult_declared_at,
            ]);
            $full = count($free) === 1;
            // In pairs the link is kept, hidden, until the match starts: if someone leaves, it works again.
            $room->update(['invite_used_at' => $full ? now() : null, 'invite_code' => $full && GameCatalog::seats($room->game, $room->format) === 2 ? null : $room->invite_code, 'expires_at' => now()->addMinutes(config('games.invite_minutes'))]);
            $uuid = $room->uuid;
            DB::afterCommit(fn () => $this->server->refresh([$uuid]));
        }, 3);
    }
}
