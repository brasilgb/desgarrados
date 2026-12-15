<?php

declare(strict_types=1);

namespace App\Concerns;

use App\Models\PlayerProfile;

/** The online tables are for people of 18 or more, by declaration. Accounts declare once; guests, every time. */
trait RequiresAdult
{
    /** @return array<string, list<string>> */
    protected function adultRules(?PlayerProfile $player): array
    {
        return $player?->adult_declared_at !== null ? [] : ['adult' => ['accepted']];
    }

    /** @return array<string, string> */
    protected function adultMessages(): array
    {
        return ['adult.accepted' => 'As mesas online são para maiores de 18 anos. Marque a declaração para continuar.'];
    }
}
