<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use App\Models\PlayerProfile;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie as HttpCookie;

/**
 * Who is asking: a player account, a guest with a temporary session, or both (a guest who signed in
 * later keeps the seat). The guest key lives in an encrypted HttpOnly cookie; the database has its hash.
 */
final readonly class GameParticipant
{
    public const COOKIE = 'desgarrados_mesa';

    private function __construct(public ?PlayerProfile $profile, private ?string $guestKey) {}

    public static function fromRequest(Request $request): self
    {
        $user = $request->user();
        $key = $request->cookie(self::COOKIE);

        return new self(
            $user !== null && $user->is_active && $user->isPlayer() ? $user->playerProfile : null,
            is_string($key) && preg_match('/^[A-Za-z0-9]{48}$/', $key) === 1 ? $key : null,
        );
    }

    /** Same participant with a guest key, created when there is none. */
    public function asGuest(): self
    {
        return new self(null, $this->guestKey ?? Str::random(48));
    }

    public function guestHash(): ?string
    {
        return $this->guestKey === null ? null : hash('sha256', $this->guestKey);
    }

    public function cookie(): HttpCookie
    {
        return Cookie::make(self::COOKIE, (string) $this->guestKey, config('games.guest_session_hours') * 60, httpOnly: true, sameSite: 'lax');
    }

    public function seatIn(GameMatch $match): ?GameMatchPlayer
    {
        return $match->players->first(fn (GameMatchPlayer $player): bool => ($this->profile !== null && $player->player_profile_id === $this->profile->id)
            || ($this->guestKey !== null && $player->guest_hash !== null && hash_equals($player->guest_hash, (string) $this->guestHash())));
    }
}
