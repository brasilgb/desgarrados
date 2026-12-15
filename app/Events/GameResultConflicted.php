<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\GameMatch;

/** A second, different result arrived for a match that already had one. The first stays. */
final readonly class GameResultConflicted
{
    public function __construct(public GameMatch $match) {}
}
