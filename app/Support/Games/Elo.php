<?php

declare(strict_types=1);

namespace App\Support\Games;

/** The calculation of the points, and nothing else. A team is worth the average of its people. */
final class Elo
{
    /**
     * What each winner gains and each loser loses: the same number, so a match creates no points.
     *
     * @param  list<int>  $winners
     * @param  list<int>  $losers
     */
    public static function change(array $winners, array $losers, int $kFactor): int
    {
        $difference = array_sum($losers) / count($losers) - array_sum($winners) / count($winners);

        return (int) round($kFactor * (1 - 1 / (1 + 10 ** ($difference / 400))));
    }
}
