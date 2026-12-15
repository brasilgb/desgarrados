<?php

declare(strict_types=1);

namespace App\Enums;

/** Suspension is not here: it is a pause of any of these (`tournaments.suspended_at`). */
enum TournamentStatus: string
{
    case Draft = 'draft';
    /** Visible. Whether people can register depends only on the dates. */
    case Published = 'published';
    /** The bracket exists and nobody changes the entries any more. */
    case Drawn = 'drawn';
    case Running = 'running';
    case Finished = 'finished';
    case Cancelled = 'cancelled';

    public function isOver(): bool
    {
        return $this === self::Finished || $this === self::Cancelled;
    }
}
