<?php

namespace App\Services\Agenda\Adapters;

use App\Services\Agenda\ExternalEvent;
use App\Services\Agenda\FetchFailed;
use Carbon\CarbonImmutable;
use DOMDocument;
use Throwable;

/**
 * Pages that publish their events as schema.org Event in application/ld+json. Only those blocks are read:
 * no other markup is interpreted, no script runs and no external entity is loaded.
 */
class JsonLdAdapter implements SourceAdapter
{
    private const STATUSES = ['eventcancelled' => 'cancelled', 'eventrescheduled' => 'rescheduled', 'eventpostponed' => 'postponed', 'eventmovedonline' => 'scheduled', 'eventscheduled' => 'scheduled'];

    /** @var array<string, int|string|null> */
    private array $stats = [];

    public function stats(): array
    {
        return $this->stats;
    }

    /** A page may show only the first events of a list: absences cannot be judged from it. */
    public function listsEverything(): bool
    {
        return false;
    }

    public function excludedIds(): array
    {
        return [];
    }

    public function contentTypes(): array
    {
        return ['text/html', 'application/xhtml+xml', 'application/ld+json', 'application/json'];
    }

    public function parse(string $body, string $baseUrl): array
    {
        $blocks = [];
        if (str_starts_with(ltrim($body), '{') || str_starts_with(ltrim($body), '[')) {
            $blocks[] = $body;
        } else {
            $document = new DOMDocument;
            $previous = libxml_use_internal_errors(true);
            $document->loadHTML('<?xml encoding="utf-8"?>'.$body, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
            foreach ($document->getElementsByTagName('script') as $script) {
                if (strtolower(trim($script->getAttribute('type'))) === 'application/ld+json') {
                    $blocks[] = $script->textContent;
                }
            }
        }
        if ($blocks === []) {
            throw new FetchFailed('A página não traz dados estruturados de eventos (schema.org Event).');
        }

        $events = [];
        $this->stats = ['ld_blocks' => count($blocks), 'event_nodes' => 0];
        foreach ($blocks as $block) {
            try {
                $data = json_decode($block, true, 32, JSON_THROW_ON_ERROR);
            } catch (Throwable) {
                continue;
            }
            foreach ($this->nodes($data) as $node) {
                $this->stats['event_nodes']++;
                if ($event = $this->event($node, $baseUrl)) {
                    $events[] = $event;
                }
            }
        }

        return $events;
    }

    /**
     * Event objects anywhere in the block: the root, a list, @graph or an ItemList.
     *
     * @return list<array<string, mixed>>
     */
    private function nodes(mixed $data, int $depth = 0): array
    {
        if (! is_array($data) || $depth > 6) {
            return [];
        }
        if (array_is_list($data)) {
            return array_merge(...array_map(fn ($item) => $this->nodes($item, $depth + 1), $data)) ?: [];
        }
        $types = array_map(fn ($type) => strtolower((string) $type), array_filter((array) ($data['@type'] ?? []), 'is_string'));
        if (array_filter($types, fn (string $type) => str_ends_with($type, 'event'))) {
            return [$data];
        }
        $found = [];
        foreach (['@graph', 'itemListElement', 'item', 'event', 'events', 'subEvent'] as $key) {
            if (isset($data[$key])) {
                $found = array_merge($found, $this->nodes($data[$key], $depth + 1));
            }
        }

        return $found;
    }

    /** @param array<string, mixed> $node */
    private function event(array $node, string $baseUrl): ?ExternalEvent
    {
        $title = self::string($node['name'] ?? null);
        if ($title === null) {
            return null;
        }
        [$startDate, $startTime] = self::moment($node['startDate'] ?? null);
        [$endDate, $endTime] = self::moment($node['endDate'] ?? null);
        $location = is_array($node['location'] ?? null) ? (array_is_list($node['location']) ? ($node['location'][0] ?? []) : $node['location']) : [];
        $address = is_array($location['address'] ?? null) ? $location['address'] : [];
        $status = strtolower((string) preg_replace('~^.*/~', '', (string) self::string($node['eventStatus'] ?? '')));
        $offers = is_array($node['offers'] ?? null) ? (array_is_list($node['offers']) ? ($node['offers'][0] ?? []) : $node['offers']) : [];
        $free = $node['isAccessibleForFree'] ?? null;
        $admission = $free === true || $free === 'true' || (isset($offers['price']) && is_numeric($offers['price']) && (float) $offers['price'] === 0.0) ? 'free'
            : ((isset($offers['price']) && is_numeric($offers['price']) && (float) $offers['price'] > 0) || $free === false || $free === 'false' ? 'paid' : null);
        $url = self::string($node['url'] ?? null);

        return new ExternalEvent(
            externalId: mb_substr((string) (self::string($node['@id'] ?? null) ?? $url ?? ''), 0, 190) ?: null,
            title: $title,
            startDate: $startDate,
            startTime: $startTime,
            endDate: $endDate,
            endTime: $endTime,
            description: self::string($node['description'] ?? null),
            location: self::string($location['name'] ?? null) ?? (is_string($node['location'] ?? null) ? $node['location'] : null),
            municipality: self::string($address['addressLocality'] ?? null),
            state: self::string($address['addressRegion'] ?? null),
            address: self::string($address['streetAddress'] ?? null),
            organizer: is_array($node['organizer'] ?? null) ? self::string($node['organizer']['name'] ?? ($node['organizer'][0]['name'] ?? null)) : self::string($node['organizer'] ?? null),
            url: $url !== null && ! preg_match('~^https?://~i', $url) ? rtrim($baseUrl, '/').'/'.ltrim($url, '/') : $url,
            status: self::STATUSES[$status] ?? 'scheduled',
            admission: $admission,
        );
    }

    /** @return array{0: CarbonImmutable|null, 1: string|null} */
    private static function moment(mixed $value): array
    {
        $text = self::string($value);
        if ($text === null) {
            return [null, null];
        }
        $zone = (string) config('agenda.timezone');
        try {
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $text)) {
                return [CarbonImmutable::createFromFormat('!Y-m-d', $text, $zone), null];
            }
            $moment = CarbonImmutable::parse($text, $zone)->setTimezone($zone);

            return [$moment->startOfDay(), $moment->format('H:i')];
        } catch (Throwable) {
            return [null, null];
        }
    }

    private static function string(mixed $value): ?string
    {
        if (is_array($value)) {
            $value = $value['@value'] ?? $value['name'] ?? null;
        }
        if (! is_scalar($value)) {
            return null;
        }
        $text = trim((string) $value);

        return $text === '' ? null : $text;
    }
}
