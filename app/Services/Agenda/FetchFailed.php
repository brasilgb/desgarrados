<?php

namespace App\Services\Agenda;

use RuntimeException;

/** A source could not be read. Transient failures (timeout, 429, 5xx) are worth another try later. */
class FetchFailed extends RuntimeException
{
    public function __construct(string $message, public readonly bool $transient = false, public readonly ?int $status = null)
    {
        parent::__construct($message);
    }
}
