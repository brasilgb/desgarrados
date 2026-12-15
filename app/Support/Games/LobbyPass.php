<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\GameMatchPlayer;
use App\Models\PlayerProfile;

/**
 * Proves to the game server that a visitor of the hall has a player account, so presence counts people and
 * not tabs. Signed and stored nowhere. It opens no table and carries no name, only the key of the person.
 * Mirrors services/game-server/src/signature.ts.
 */
final class LobbyPass
{
    public static function issue(PlayerProfile $player): ?string
    {
        $secret = InternalSignature::secret();
        if ($secret === null) {
            return null;
        }
        $payload = GameMatchPlayer::keyOf($player->id).'.'.now()->addSeconds(config('games.lobby_pass_seconds'))->getTimestamp();

        return $payload.'.'.self::sign($secret, $payload);
    }

    /** The prefix keeps this signature from being valid for anything else made with the same secret. */
    public static function sign(string $secret, string $payload): string
    {
        return hash_hmac('sha256', "lobby-pass\n{$payload}", $secret);
    }
}
