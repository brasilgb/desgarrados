<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canManageUsers();
    }

    /** Player accounts are handled in the "Jogadores" section, never through the staff screen. */
    public function view(User $user, User $target): bool
    {
        return $user->canManageUsers() && ! $target->isPlayer();
    }

    public function create(User $user): bool
    {
        return $user->canManageUsers();
    }

    public function update(User $user, User $target): bool
    {
        return $user->canManageUsers() && ! $target->isPlayer();
    }
}
