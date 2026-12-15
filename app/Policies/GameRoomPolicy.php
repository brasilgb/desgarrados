<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\GameRoom;
use App\Models\User;

/** Who opens and who supervises the online tables. Sitting at one depends on the invite, not on this policy. */
class GameRoomPolicy
{
    public function create(User $user): bool
    {
        return $user->is_active && $user->isPlayer() && $user->hasVerifiedEmail() && $user->playerProfile !== null;
    }

    /** "Mesas de jogos" in the admin panel. No ability here ever shows cards. */
    public function viewAny(User $user): bool
    {
        return $user->canManageUsers();
    }

    public function close(User $user, GameRoom $room): bool
    {
        return $user->canManageUsers();
    }

    public function moderateReports(User $user): bool
    {
        return $user->canManageUsers();
    }

    public function configure(User $user): bool
    {
        return $user->canManageUsers();
    }
}
