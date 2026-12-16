<?php

namespace App\Services\Agenda\Adapters;

use App\Services\Agenda\ExternalEvent;
use App\Services\Agenda\FetchFailed;

/** Turns the text a source returned into events. Adapters parse; they never run anything they receive. */
interface SourceAdapter
{
    /** @return list<string> content types this adapter accepts */
    public function contentTypes(): array;

    /**
     * @return list<ExternalEvent>
     *
     * @throws FetchFailed when the content is not what the source promised
     */
    public function parse(string $body, string $baseUrl): array;
}
