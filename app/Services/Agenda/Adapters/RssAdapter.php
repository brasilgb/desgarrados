<?php

namespace App\Services\Agenda\Adapters;

use App\Services\Agenda\ExternalEvent;
use App\Services\Agenda\FetchFailed;
use Carbon\CarbonImmutable;
use SimpleXMLElement;
use Throwable;

/**
 * RSS 2.0 and Atom. The publication date of an item is NOT the date of the event: only items that carry
 * the event date (RSS event module ev:startdate, or an iCalendar-style dtstart) become events. The others
 * are counted as invalid, never guessed.
 */
class RssAdapter implements SourceAdapter
{
    /** @var array<string, int|string|null> */
    private array $stats = [];

    public function stats(): array
    {
        return $this->stats;
    }

    /** Feeds carry the latest items only: absences cannot be judged from them. */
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
        return ['application/rss+xml', 'application/atom+xml', 'application/xml', 'text/xml'];
    }

    public function parse(string $body, string $baseUrl): array
    {
        // Entities and DTDs are refused before parsing (XXE, "billion laughs").
        // Only UTF-8: in UTF-16 the check below would not see the declarations.
        if (str_contains($body, "\0") || str_starts_with($body, "\xFE\xFF") || str_starts_with($body, "\xFF\xFE") || ! mb_check_encoding($body, 'UTF-8')) {
            throw new FetchFailed('O feed precisa estar em UTF-8.');
        }
        if (preg_match('/<!(DOCTYPE|ENTITY)/i', $body)) {
            throw new FetchFailed('O feed traz declarações de entidade e foi recusado.');
        }
        $previous = libxml_use_internal_errors(true);
        $xml = simplexml_load_string($body, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOCDATA | (defined('LIBXML_NO_XXE') ? LIBXML_NO_XXE : 0));
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        if ($xml === false) {
            throw new FetchFailed('O feed não é um XML válido.');
        }

        $items = $xml->channel->item ?? $xml->entry ?? [];
        $events = [];
        $this->stats = ['items' => 0, 'without_title' => 0];
        foreach ($items as $item) {
            $this->stats['items']++;
            $title = trim((string) $item->title);
            if ($title === '') {
                $this->stats['without_title']++;

                continue;
            }
            $ev = $item->children('http://purl.org/rss/1.0/modules/event/');
            $start = trim((string) ($ev->startdate ?? '')) ?: trim((string) ($item->dtstart ?? ''));
            $end = trim((string) ($ev->enddate ?? '')) ?: trim((string) ($item->dtend ?? ''));
            $link = trim((string) ($item->link['href'] ?? $item->link ?? ''));
            [$startDate, $startTime] = self::moment($start);
            [$endDate, $endTime] = self::moment($end);
            $events[] = new ExternalEvent(
                externalId: mb_substr(trim((string) ($item->guid ?? $item->id ?? '')) ?: $link, 0, 190) ?: null,
                title: $title,
                startDate: $startDate,
                startTime: $startTime,
                endDate: $endDate,
                endTime: $endTime,
                description: trim(strip_tags((string) ($item->description ?? $item->summary ?? ''))) ?: null,
                location: trim((string) ($ev->location ?? '')) ?: null,
                organizer: trim((string) ($ev->organizer ?? '')) ?: null,
                url: $link ?: null,
                line: (int) $this->stats['items'],
                rawDate: $start !== '' ? mb_substr($start, 0, 40) : null,
            );
        }

        return $events;
    }

    /** @return array{0: CarbonImmutable|null, 1: string|null} */
    private static function moment(string $value): array
    {
        if ($value === '') {
            return [null, null];
        }
        $zone = (string) config('agenda.timezone');
        try {
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
                return [CarbonImmutable::createFromFormat('!Y-m-d', $value, $zone), null];
            }
            $moment = CarbonImmutable::parse($value, $zone)->setTimezone($zone);

            return [$moment->startOfDay(), $moment->format('H:i')];
        } catch (Throwable) {
            return [null, null];
        }
    }
}
