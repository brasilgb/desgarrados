<?php

declare(strict_types=1);

namespace App\Enums;

enum PairingStatus: string
{
    /** Waits for the winners of the previous round. */
    case Pending = 'pending';
    /** Both sides known, waiting for everybody to confirm presence. */
    case Scheduled = 'scheduled';
    /** The table is open: a game is being played or about to be. */
    case Live = 'live';
    case Finished = 'finished';
    case Cancelled = 'cancelled';

    /** Has both sides and no winner yet. */
    public function isOpen(): bool
    {
        return $this === self::Scheduled || $this === self::Live;
    }
}
