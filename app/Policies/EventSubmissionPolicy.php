<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\EventSubmission;
use App\Models\User;

/** Requests of the public hold private contacts: only the editorial team reads and decides them. */
class EventSubmissionPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canAccessAdmin();
    }

    /** One whose e-mail was not confirmed yet is nobody's business: it may have been typed by someone else. */
    public function view(User $user, EventSubmission $submission): bool
    {
        return $user->canAccessAdmin() && $submission->state !== 'awaiting_email';
    }

    public function decide(User $user, EventSubmission $submission): bool
    {
        return $this->view($user, $submission);
    }
}
