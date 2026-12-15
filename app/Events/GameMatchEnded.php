<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\GameMatch;

/**
 * A match just got its end stored. Dispatched inside that transaction: what listens is stored together with the
 * result or not at all. The tables of the games know nothing about who listens.
 */
final readonly class GameMatchEnded
{
    /** @param array<int, int> $refused Actions that no page of the portal sends, by seat. */
    public function __construct(public GameMatch $match, public array $refused = []) {}
}
