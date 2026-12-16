<?php

namespace App\Services\Agenda;

final class FetchResult
{
    public function __construct(
        public readonly int $status,
        public readonly string $body,
        public readonly string $contentType,
        public readonly string $finalUrl,
        public readonly ?string $etag,
        public readonly ?string $lastModified,
    ) {}

    public function notModified(): bool
    {
        return $this->status === 304;
    }
}
