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

    /**
     * What the last parse saw before any editorial decision: lines, header, items left out and why.
     *
     * @return array<string, int|string|null>
     */
    public function stats(): array;

    /** Whether one read lists the whole calendar (absences can be judged), or only a page or the latest items. */
    public function listsEverything(): bool;

    /**
     * Identifiers the last parse saw but left out by an editorial filter: they are in the source, so an
     * event with one of them is not absent.
     *
     * @return list<string>
     */
    public function excludedIds(): array;
}
