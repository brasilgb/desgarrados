<?php

namespace App\Support\Agenda;

use App\Models\RegionalEvent;
use Carbon\CarbonImmutable;

/** One event as an iCalendar file (RFC 5545), so people can add it to the calendar of the phone. */
final class EventCalendarFile
{
    public static function for(RegionalEvent $event, string $baseUrl): string
    {
        $zone = (string) config('agenda.timezone');
        $first = CarbonImmutable::parse($event->starts_on)->format('Y-m-d');
        $start = CarbonImmutable::parse($first.' '.($event->starts_at_time ?? '00:00'), $zone);
        $lastDay = CarbonImmutable::parse(CarbonImmutable::parse($event->ends_on ?? $event->starts_on)->format('Y-m-d'), $zone);
        $lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agenda Regional//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
            'UID:'.$event->slug.'@'.(parse_url($baseUrl, PHP_URL_HOST) ?: 'agenda'),
            'DTSTAMP:'.CarbonImmutable::now('UTC')->format('Ymd\THis\Z')];
        if ($event->starts_at_time !== null) {
            $end = $event->ends_at_time !== null ? CarbonImmutable::parse($lastDay->format('Y-m-d').' '.$event->ends_at_time, $zone) : null;
            $lines[] = 'DTSTART;TZID='.$zone.':'.$start->format('Ymd\THis');
            if ($end !== null && $end->gt($start)) {
                $lines[] = 'DTEND;TZID='.$zone.':'.$end->format('Ymd\THis');
            }
        } else {
            // A whole day: DTEND is the day after the last one.
            $lines[] = 'DTSTART;VALUE=DATE:'.$start->format('Ymd');
            $lines[] = 'DTEND;VALUE=DATE:'.$lastDay->addDay()->format('Ymd');
        }
        $place = collect([$event->venue, $event->address, $event->municipality.' - '.$event->state])->filter()->implode(', ');
        $lines[] = 'SUMMARY:'.self::escape(($event->event_status === 'cancelled' ? 'CANCELADO: ' : '').$event->name);
        $lines[] = 'LOCATION:'.self::escape($place);
        $lines[] = 'DESCRIPTION:'.self::escape(trim(($event->description ? $event->description."\n\n" : '').'Fonte: '.$event->source_name.($event->source_url ? ' — '.$event->source_url : '')));
        $lines[] = 'URL:'.$baseUrl.'/agenda-regional/'.$event->slug;
        $lines[] = 'STATUS:'.($event->event_status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED');
        array_push($lines, 'END:VEVENT', 'END:VCALENDAR');

        return implode("\r\n", array_map(self::fold(...), $lines))."\r\n";
    }

    private static function escape(string $text): string
    {
        // A lone CR is a line break for some calendar readers: no control character may reach the file.
        $text = (string) preg_replace('/[\x00-\x08\x0B-\x1F\x7F]/u', ' ', str_replace(["\r\n", "\r"], "\n", $text));

        return str_replace(['\\', ';', ',', "\n"], ['\\\\', '\;', '\\,', '\\n'], $text);
    }

    /** Lines longer than 75 octets continue on the next one, after a space, without cutting a character. */
    private static function fold(string $line): string
    {
        $out = '';
        $current = '';
        foreach (mb_str_split($line) as $char) {
            if (strlen($current.$char) > 75) {
                $out .= $current."\r\n ";
                $current = '';
            }
            $current .= $char;
        }

        return $out.$current;
    }
}
