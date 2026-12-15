<?php

declare(strict_types=1);

namespace App\Enums;

/** Besides waiting, what the administration decided. */
enum PlayerReportStatus: string
{
    case Pending = 'pending';
    case Dismissed = 'dismissed';
    case Renamed = 'renamed';
    case Suspended = 'suspended';
}
