<?php

namespace App\Services\Agenda\Adapters;

use App\Services\Agenda\ExternalEvent;
use App\Services\Agenda\FetchFailed;
use Carbon\CarbonImmutable;
use Throwable;

/** iCalendar (RFC 5545): one event per VEVENT. Recurrence rules are not expanded: only the first date. */
class IcsAdapter implements SourceAdapter
{
    /** @var array<string, int|string|null> */
    private array $stats = [];

    public function stats(): array
    {
        return $this->stats;
    }

    /** A calendar cut before its end is not a whole calendar. */
    public function listsEverything(): bool
    {
        return ($this->stats['closed'] ?? 0) === 1;
    }

    public function excludedIds(): array
    {
        return [];
    }

    public function contentTypes(): array
    {
        return ['text/calendar', 'text/plain', 'application/octet-stream', 'application/ics'];
    }

    public function parse(string $body, string $baseUrl): array
    {
        if (! str_contains($body, 'BEGIN:VCALENDAR')) {
            throw new FetchFailed('O arquivo não é um calendário iCalendar.');
        }
        // Long lines continue on the next one, after a space or a tab.
        $lines = explode("\n", (string) preg_replace("/\r?\n[ \t]/", '', str_replace("\r\n", "\n", $body)));
        $events = [];
        $current = null;
        $this->stats = ['vevents' => 0, 'without_summary' => 0, 'closed' => preg_match('/^END:VCALENDAR\s*$/m', $body) === 1 ? 1 : 0];
        foreach ($lines as $line) {
            $line = rtrim($line, "\r");
            if ($line === 'BEGIN:VEVENT') {
                $current = [];

                continue;
            }
            if ($line === 'END:VEVENT') {
                $this->stats['vevents']++;
                if ($current !== null && ($event = $this->event($current, count($events) + 1))) {
                    $events[] = $event;
                } else {
                    $this->stats['without_summary']++;
                }
                $current = null;

                continue;
            }
            if ($current === null || ! str_contains($line, ':')) {
                continue;
            }
            [$name, $value] = explode(':', $line, 2);
            $parameters = explode(';', $name);
            $property = strtoupper(array_shift($parameters));
            $current[$property] ??= ['value' => $value, 'params' => $parameters];
        }

        return $events;
    }

    /** @param array<string, array{value: string, params: list<string>}> $properties */
    private function event(array $properties, int $position): ?ExternalEvent
    {
        $title = self::text($properties['SUMMARY']['value'] ?? '');
        if ($title === '') {
            return null;
        }
        [$startDate, $startTime] = self::moment($properties['DTSTART'] ?? null);
        [$endDate, $endTime] = self::moment($properties['DTEND'] ?? null);
        // An all-day DTEND is the day after the last one.
        if ($endDate && $endTime === null && $startTime === null && $startDate && $endDate->gt($startDate)) {
            $endDate = $endDate->subDay();
        }
        if ($endDate && $startDate && $endDate->equalTo($startDate) && $endTime === null) {
            $endDate = null;
        }
        $status = match (strtoupper(trim($properties['STATUS']['value'] ?? ''))) {
            'CANCELLED' => 'cancelled', default => 'scheduled',
        };

        return new ExternalEvent(
            externalId: isset($properties['UID']) ? mb_substr(trim($properties['UID']['value']), 0, 190) : null,
            title: $title,
            startDate: $startDate,
            startTime: $startTime,
            endDate: $endDate,
            endTime: $endTime,
            description: self::text($properties['DESCRIPTION']['value'] ?? '') ?: null,
            location: self::text($properties['LOCATION']['value'] ?? '') ?: null,
            organizer: isset($properties['ORGANIZER']) ? (self::param($properties['ORGANIZER']['params'], 'CN') ?: null) : null,
            url: isset($properties['URL']) ? trim($properties['URL']['value']) : null,
            status: $status,
            line: $position,
            rawDate: isset($properties['DTSTART']) ? mb_substr($properties['DTSTART']['value'], 0, 40) : null,
        );
    }

    /**
     * @param  array{value: string, params: list<string>}|null  $property
     * @return array{0: CarbonImmutable|null, 1: string|null}
     */
    private static function moment(?array $property): array
    {
        if ($property === null) {
            return [null, null];
        }
        $value = trim($property['value']);
        $zone = (string) config('agenda.timezone');
        try {
            if (preg_match('/^(\d{8})$/', $value)) {
                return [CarbonImmutable::createFromFormat('!Ymd', $value, $zone), null];
            }
            if (preg_match('/^(\d{8}T\d{6})(Z?)$/', $value, $match)) {
                $source = $match[2] === 'Z' ? 'UTC' : (self::param($property['params'], 'TZID') ?: $zone);
                $moment = CarbonImmutable::createFromFormat('Ymd\THis', $match[1], $source)->setTimezone($zone);

                return [$moment->startOfDay(), $moment->format('H:i')];
            }
        } catch (Throwable) {
            return [null, null];
        }

        return [null, null];
    }

    /** @param list<string> $params */
    private static function param(array $params, string $name): ?string
    {
        foreach ($params as $param) {
            if (stripos($param, $name.'=') === 0) {
                return trim(substr($param, strlen($name) + 1), '"');
            }
        }

        return null;
    }

    private static function text(string $value): string
    {
        return trim(str_replace(['\\n', '\\N', '\\,', '\;', '\\\\'], ["\n", "\n", ',', ';', '\\'], $value));
    }
}
