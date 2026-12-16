<?php

namespace App\Support\Rights;

use DomainException;

/** Something tried to publish a work whose rights are not proven. */
class RightsNotCleared extends DomainException
{
    /** @param array<string, string> $problems */
    public function __construct(public readonly array $problems)
    {
        parent::__construct('Publicação bloqueada pela revisão autoral: '.implode(' ', $problems));
    }
}
