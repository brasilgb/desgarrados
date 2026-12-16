<?php

namespace App\Services\Agenda\Adapters;

use App\Services\Agenda\EventNormalizer;
use App\Services\Agenda\ExternalEvent;
use App\Services\Agenda\FetchFailed;
use Carbon\CarbonImmutable;
use Throwable;

/**
 * Public spreadsheets exported as CSV (e.g. the calendars of the MTG on Google Sheets). The columns are
 * named in the settings of the source:
 *
 *   {"columns": {"title": "EVENTO", "municipality": "MUNICÍPIO", "date": "DATA DO EVENTO", "time": "HORÁRIO",
 *    "location": "LOCAL", "region": "RT"}, "year": 2026, "exclude": ["reunião", "prazo"],
 *    "only_with": {"seminário": ["cultural", "campeira"]}}
 *
 * "exclude" leaves a row out. "only_with" is narrower, and comes after it: a row with that word enters only
 * with one of the themes, written as a whole word; without any, it is held for a person to look at.
 *
 * Dates are free text in these sheets. Only clear forms are read ("10/01", "10 a 12/01", "10 e 11 de
 * janeiro", "28/02 a 02/03"); anything else is left without a date and counted as invalid, never guessed.
 */
class CsvAdapter implements SourceAdapter
{
    private const MONTHS = ['janeiro' => 1, 'fevereiro' => 2, 'marco' => 3, 'abril' => 4, 'maio' => 5, 'junho' => 6, 'julho' => 7, 'agosto' => 8, 'setembro' => 9, 'outubro' => 10, 'novembro' => 11, 'dezembro' => 12,
        'jan' => 1, 'fev' => 2, 'mar' => 3, 'abr' => 4, 'mai' => 5, 'jun' => 6, 'jul' => 7, 'ago' => 8, 'set' => 9, 'out' => 10, 'nov' => 11, 'dez' => 12];

    /** @var array<string, int|string|null> */
    private array $stats = [];

    /** @param array<string, mixed> $settings */
    public function __construct(private readonly array $settings = []) {}

    /** @var list<string> */
    private array $excludedIds = [];

    public function excludedIds(): array
    {
        return $this->excludedIds;
    }

    public function stats(): array
    {
        return $this->stats;
    }

    /** A spreadsheet export is the whole sheet, unless the settings say otherwise. */
    public function listsEverything(): bool
    {
        return ($this->settings['complete_listing'] ?? true) === true;
    }

    public function contentTypes(): array
    {
        return ['text/csv', 'text/plain', 'application/csv', 'application/octet-stream'];
    }

    public function parse(string $body, string $baseUrl): array
    {
        $columns = is_array($this->settings['columns'] ?? null) ? $this->settings['columns'] : [];
        if (! isset($columns['title'], $columns['date'])) {
            throw new FetchFailed('A fonte CSV precisa indicar as colunas do nome e da data nas configurações.');
        }
        $body = (string) preg_replace('/^\xEF\xBB\xBF/', '', $body);
        $rows = array_map(fn (string $line) => str_getcsv($line, escape: '\\'), preg_split('/\r\n|\n|\r/', $body) ?: []);
        $year = (int) ($this->settings['year'] ?? now()->year);
        $exclude = array_map(fn ($word) => EventNormalizer::comparable((string) $word), (array) ($this->settings['exclude'] ?? []));

        // The header is the first line that has the title column; sheets often start with a banner.
        $index = null;
        foreach ($rows as $number => $row) {
            $names = array_map(fn ($cell) => EventNormalizer::comparable((string) $cell), $row);
            if (in_array(EventNormalizer::comparable((string) $columns['title']), $names, true)) {
                $index = ['line' => $number, 'names' => $names];
                break;
            }
        }
        if ($index === null) {
            throw new FetchFailed('A coluna "'.$columns['title'].'" não foi encontrada na planilha.');
        }
        $position = function (string $key) use ($columns, $index): ?int {
            $found = isset($columns[$key]) ? array_search(EventNormalizer::comparable((string) $columns[$key]), $index['names'], true) : false;

            return $found === false ? null : (int) $found;
        };
        $at = array_map($position, ['title' => 'title', 'date' => 'date', 'municipality' => 'municipality', 'time' => 'time', 'location' => 'location', 'region' => 'region']);

        $events = [];
        $this->excludedIds = [];
        $physical = $rows;
        // A trailing newline gives an empty last line: it is not a row of the sheet.
        if (end($physical) === [null]) {
            array_pop($physical);
        }
        $this->stats = ['lines' => count($physical), 'header_line' => $index['line'] + 1, 'rows_after_header' => count($physical) - $index['line'] - 1, 'without_title' => 0, 'excluded_by_words' => 0, 'held' => 0, 'items' => 0];
        foreach (array_slice($rows, $index['line'] + 1, null, true) as $number => $row) {
            $cell = fn (string $key): ?string => $at[$key] !== null && isset($row[$at[$key]]) && trim((string) $row[$at[$key]]) !== '' ? trim((string) $row[$at[$key]]) : null;
            $title = $cell('title');
            if ($title === null) {
                if ($number < count($physical)) {
                    $this->stats['without_title']++;
                }

                continue;
            }
            $comparable = EventNormalizer::comparable($title);
            $municipality = $cell('municipality');
            // A row has no id of its own: name, place and the date as written identify it within the sheet.
            $id = 'linha:'.substr(hash('sha256', $comparable.'|'.EventNormalizer::comparable((string) $municipality).'|'.$cell('date')), 0, 40);
            if (array_filter($exclude, fn (string $word) => $word !== '' && str_contains($comparable, $word))) {
                $this->stats['excluded_by_words']++;
                $this->excludedIds[] = $id;

                continue;
            }
            $this->stats['items']++;
            $hold = $this->hold($comparable);
            if ($hold !== null) {
                $this->stats['held']++;
            }
            [$start, $end] = self::dates((string) $cell('date'), $year);
            $time = $cell('time');
            $events[] = new ExternalEvent(
                externalId: $id,
                title: $title,
                startDate: $start,
                startTime: $time !== null && preg_match('/^(\d{1,2})[:h](\d{2})?/', $time, $match) ? sprintf('%02d:%02d', (int) $match[1], (int) ($match[2] ?? 0)) : null,
                endDate: $end,
                location: $cell('location'),
                municipality: $municipality,
                description: $cell('region') !== null ? 'Região tradicionalista: '.$cell('region').'.' : null,
                line: $number + 1,
                rawDate: $cell('date') !== null ? mb_substr((string) $cell('date'), 0, 80) : null,
                hold: $hold,
            );
        }

        return $events;
    }

    /** The themes must be written in the title: a typo ("pendas") is left for a person, never guessed. */
    private function hold(string $title): ?string
    {
        foreach ((array) ($this->settings['only_with'] ?? []) as $word => $themes) {
            $word = EventNormalizer::comparable((string) $word);
            if ($word === '' || ! preg_match('/\b'.preg_quote($word, '/').'s?\b/', $title)) {
                continue;
            }
            $themes = array_filter(array_map(fn ($theme) => EventNormalizer::comparable((string) $theme), (array) $themes));
            if (! array_filter($themes, fn (string $theme) => preg_match('/\b'.preg_quote($theme, '/').'\b/', $title) === 1)) {
                return 'Para análise: "'.$word.'" sem tema reconhecido no nome. Se interessar, cadastre o evento à mão.';
            }
        }

        return null;
    }

    /**
     * Clear Brazilian forms only. Returns [start, end]; [null, null] when the text is not clear.
     *
     * @return array{0: CarbonImmutable|null, 1: CarbonImmutable|null}
     */
    public static function dates(string $text, int $year): array
    {
        // A date is short; a long cell is not one (and would only cost CPU in the patterns below).
        if (mb_strlen($text) > 80) {
            return [null, null];
        }
        $zone = (string) config('agenda.timezone');
        // "7-fev." and "7 e 8-fev" (calendário geral do MTG): the dash joins the day to the month there.
        $text = (string) preg_replace('/(\d)\s*-\s*([A-Za-zÀ-ÿ]{3,})/u', '$1 de $2', $text);
        $text = EventNormalizer::comparableKeepingDigits($text);
        // "19 a 22/mar", "23/fev a 01/mar" (calendário geral do MTG): a month name after the slash.
        $text = (string) preg_replace('~(\d{1,2}) ?/ ?([a-z]{3,9})\b~', '$1 de $2', $text);
        $make = function (int $day, int $month, ?int $explicitYear) use ($year, $zone): ?CarbonImmutable {
            $y = $explicitYear !== null ? ($explicitYear < 100 ? 2000 + $explicitYear : $explicitYear) : $year;
            if (! checkdate($month, $day, $y)) {
                return null;
            }
            try {
                return CarbonImmutable::create($y, $month, $day, 0, 0, 0, $zone);
            } catch (Throwable) {
                return null;
            }
        };
        $month = fn (string $value): ?int => ctype_digit($value) ? (int) $value : (self::MONTHS[$value] ?? null);

        // 28/02 a 02/03, 28/02/2026 a 02/03/2026
        if (preg_match('~^(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))? (?:a|ate) (\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?$~', $text, $m)) {
            return [$make((int) $m[1], (int) $m[2], $m[3] !== '' ? (int) $m[3] : null), $make((int) $m[4], (int) $m[5], ($m[6] ?? '') !== '' ? (int) $m[6] : null)];
        }
        // 10/01, 10/01/2026, 10 a 12/01, 10 e 11/01, 10, 11 e 12/01
        if (preg_match('~^((?:\d{1,2}(?:,| e| a| ate)? ?)*?)(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?$~', $text, $m)) {
            $monthNumber = (int) $m[3];
            $days = array_map('intval', array_filter(preg_split('/[^\d]+/', $m[1]) ?: [], fn ($day) => $day !== ''));
            $last = $make((int) $m[2], $monthNumber, ($m[4] ?? '') !== '' ? (int) $m[4] : null);
            $first = $days !== [] ? $make(min($days), $monthNumber, ($m[4] ?? '') !== '' ? (int) $m[4] : null) : $last;

            return [$first, $first !== null && $last !== null && $last->gt($first) ? $last : null];
        }
        // 10 de janeiro, 10 a 12 de janeiro, 10 e 11 de janeiro de 2026
        if (preg_match('~^((?:\d{1,2}(?:,| e| a| ate)? ?)*?)(\d{1,2}) de ([a-z]+)(?: de (\d{4}))?$~', $text, $m) && ($monthNumber = $month($m[3])) !== null) {
            $days = array_map('intval', array_filter(preg_split('/[^\d]+/', $m[1]) ?: [], fn ($day) => $day !== ''));
            $last = $make((int) $m[2], $monthNumber, ($m[4] ?? '') !== '' ? (int) $m[4] : null);
            $first = $days !== [] ? $make(min($days), $monthNumber, ($m[4] ?? '') !== '' ? (int) $m[4] : null) : $last;

            return [$first, $first !== null && $last !== null && $last->gt($first) ? $last : null];
        }

        // Groups of days, each followed by its month, across months: "31 de janeiro e 01 de fevereiro",
        // "27 fev a 01 marco", "06 a 08 fevereiro". The whole text must be made of such groups.
        $names = implode('|', array_keys(self::MONTHS));
        $pattern = '~((?:\d{1,2}(?:,| e| a| ate)? ?)+?)(?:de )?('.$names.')\b(?: de (\d{4}))?~';
        if (preg_match_all($pattern, $text, $groups, PREG_SET_ORDER)) {
            $rest = trim((string) preg_replace('/\b(e|a|ate)\b|,/', ' ', (string) preg_replace($pattern, ' ', $text)));
            if ($rest === '') {
                $dates = [];
                foreach ($groups as $group) {
                    foreach (array_filter(preg_split('/[^\d]+/', $group[1]) ?: [], fn ($day) => $day !== '') as $day) {
                        $date = $make((int) $day, (int) self::MONTHS[$group[2]], ($group[3] ?? '') !== '' ? (int) $group[3] : null);
                        if ($date === null) {
                            return [null, null];
                        }
                        $dates[] = $date;
                    }
                }
                if ($dates !== []) {
                    usort($dates, fn (CarbonImmutable $a, CarbonImmutable $b) => $a <=> $b);
                    $first = $dates[0];
                    $last = end($dates);

                    return [$first, $last->gt($first) ? $last : null];
                }
            }
        }

        return [null, null];
    }
}
