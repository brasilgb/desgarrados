<?php

declare(strict_types=1);

namespace App\Enums;

/** Symbolic only: worth no money, credit or advantage. */
enum AchievementKind: string
{
    case Champion = 'champion';
    case RunnerUp = 'runner_up';

    public function label(): string
    {
        return $this === self::Champion ? 'Campeão' : 'Vice-campeão';
    }
}
