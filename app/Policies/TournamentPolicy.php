<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Tournament;
use App\Models\User;

/** Who manages championships and who may register. The dates and places are checked by the actions, with locks. */
class TournamentPolicy
{
    public function manage(User $user): bool
    {
        return $user->canManageUsers();
    }

    public function view(?User $user, Tournament $tournament): bool
    {
        return $tournament->published_at !== null;
    }

    /** The same people who may open an online table. */
    public function register(User $user): bool
    {
        return $user->is_active && $user->isPlayer() && $user->hasVerifiedEmail() && $user->playerProfile !== null;
    }
}
