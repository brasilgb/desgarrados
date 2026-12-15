<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Models\GameRoom;
use App\Support\Games\GameParticipant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Takes the free seat of a private table with the invite; the request already has the declaration of age. The room row is locked: when two people confirm at the same time,
 * the second one finds the invite already used, and the unique seat of the match backs that up.
 */
final class JoinGameRoom
{
    public function handle(GameRoom $room, GameParticipant $participant, ?string $guestNickname): void
    {
        DB::transaction(function () use ($room, $participant, $guestNickname): void {
            $room = GameRoom::query()->whereKey($room->id)->lockForUpdate()->firstOrFail();
            $match = $room->currentMatch()->with('players')->firstOrFail();
            if ($participant->seatIn($match) !== null) {
                return;
            }
            if (! $room->inviteIsOpen() || $match->players->count() !== 1) {
                throw ValidationException::withMessages(['invite' => 'Este convite não vale mais. Peça um novo a quem convidou.']);
            }

            $profile = $participant->profile;
            $match->players()->create([
                'seat' => 1,
                'player_profile_id' => $profile?->id,
                'guest_hash' => $profile === null ? $participant->guestHash() : null,
                'is_guest' => $profile === null,
                'nickname' => $profile === null ? $guestNickname : $profile->nickname,
                'adult_declared_at' => $profile === null ? now() : $profile->adult_declared_at,
            ]);
            $room->update(['invite_used_at' => now(), 'invite_code' => null, 'expires_at' => now()->addMinutes(config('games.invite_minutes'))]);
        }, 3);
    }
}
