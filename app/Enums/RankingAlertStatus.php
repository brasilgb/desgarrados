<?php

declare(strict_types=1);

namespace App\Enums;

enum RankingAlertStatus: string
{
    case Pending = 'pending';
    /** Looked at: nothing wrong. */
    case Dismissed = 'dismissed';
    /** Looked at: it was manipulation. What to do about it is decided apart. */
    case Confirmed = 'confirmed';
}
