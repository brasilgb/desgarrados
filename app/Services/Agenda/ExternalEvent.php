<?php

namespace App\Services\Agenda;

use Carbon\CarbonImmutable;

/** An event as a source describes it, before it is matched with the agenda. Only facts, no picture. */
final class ExternalEvent
{
    public function __construct(
        public readonly ?string $externalId,
        public readonly string $title,
        public readonly ?CarbonImmutable $startDate,
        public readonly ?string $startTime = null,
        public readonly ?CarbonImmutable $endDate = null,
        public readonly ?string $endTime = null,
        public readonly ?string $description = null,
        public readonly ?string $location = null,
        public readonly ?string $municipality = null,
        public readonly ?string $state = null,
        public readonly ?string $address = null,
        public readonly ?string $organizer = null,
        public readonly ?string $url = null,
        public readonly string $status = 'scheduled',
        public readonly ?string $admission = null,
        public readonly ?string $category = null,
        /** Line of the source file (CSV) or position in the feed, for per-row comparisons. */
        public readonly ?int $line = null,
        /** The date exactly as the source wrote it. */
        public readonly ?string $rawDate = null,
        /** Why a person should look at this item before it can enter: it is listed, and never imported. */
        public readonly ?string $hold = null,
    ) {}
}
