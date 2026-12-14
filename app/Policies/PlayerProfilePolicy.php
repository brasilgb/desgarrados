<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\PlayerProfile;
use App\Models\User;

class PlayerProfilePolicy
{
    /** The "Jogadores" section of the admin panel: administrators only. */
    public function viewAny(User $user): bool
    {
        return $user->canManageUsers();
    }

    public function view(User $user, PlayerProfile $profile): bool
    {
        return $user->canManageUsers();
    }

    /** Suspending or reactivating. Scores and histories have no admin edit path at all. */
    public function moderate(User $user, PlayerProfile $profile): bool
    {
        return $user->canManageUsers() && $profile->user_id !== $user->id;
    }

    /** Only the owner edits a profile, and only while the account is an active player account. */
    public function update(User $user, PlayerProfile $profile): bool
    {
        return $user->is_active && $user->isPlayer() && $profile->user_id === $user->id;
    }
}
