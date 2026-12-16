<?php

namespace App\Services\Agenda;

use App\Models\RegionalEvent;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Events that may be the same one, whether typed by a person, imported or sent by the public: same
 * municipality, overlapping dates and a similar name or the same specific place. It only suggests, with
 * the reasons and what differs; a person decides.
 */
class DuplicateFinder
{
    public const REASONS = ['name' => 'Nome parecido', 'venue' => 'Mesmo local'];

    private const SIMILARITY = 80.0;

    /** Candidates read from the database before any text is compared. */
    private const LIMIT = 200;

    private const COLUMNS = ['id', 'name', 'slug', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'municipality', 'municipality_code', 'state', 'venue', 'address', 'category', 'organizer', 'source_name', 'status', 'origin'];

    private const COMPARED = ['name', 'category', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'venue', 'address', 'organizer'];

    /** Words that do not tell one place from another inside a municipality. */
    private const GENERIC = ['a', 'ao', 'as', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'no', 'o', 'os', 'ou', 'para',
        'anexo', 'area', 'auditorio', 'avenida', 'bairro', 'campo', 'cancha', 'casa', 'central', 'centro', 'cidade', 'clube', 'comunidade', 'comunitaria', 'comunitario', 'confirmar', 'crioulo', 'crioulos', 'ctg', 'cultura', 'cultural', 'definir', 'definido', 'divulgar',
        'escola', 'esporte', 'esportes', 'esportivo', 'estadio', 'evento', 'eventos', 'exposicao', 'exposicoes', 'feira', 'feiras', 'galpao', 'ginasio', 'igreja', 'informado', 'informar', 'interior', 'laco', 'local', 'localidade', 'matriz', 'multiuso', 'municipal', 'municipio', 'nao',
        'parque', 'paroquia', 'paroquial', 'patio', 'pavilhao', 'piquete', 'poliesportivo', 'praca', 'prefeitura', 'principal', 'ptg', 'publica', 'publico', 'quadra', 'recinto', 'rodeio', 'rodeios', 'rua', 'salao', 'sede', 'social', 'varios', 'diversos', 'locais', 'zona', 'rural'];

    /**
     * The events to compare, the ones with a similar name first.
     *
     * @param  array<string, mixed>  $data
     * @param  int|null  $exceptSourceId  events of this source are not candidates (it identifies its own)
     * @return Collection<int, array{event: RegionalEvent, reasons: list<string>, differences: array<string, array{0: mixed, 1: mixed}>}>
     */
    public function candidates(array $data, ?int $exceptSourceId = null, ?int $exceptId = null): Collection
    {
        $start = (string) $data['starts_on'];
        $end = (string) ($data['ends_on'] ?? $start);
        $code = $data['municipality_code'] ?? null;
        $municipality = (string) ($data['municipality'] ?? '');
        // "< the day after", and not DATE(starts_on) <= end: the index of municipality and date can be used.
        $after = CarbonImmutable::parse($end)->addDay()->toDateString();

        $found = RegionalEvent::query()
            ->when($exceptSourceId !== null, fn ($query) => $query->where(fn ($query) => $query->whereNull('event_source_id')->orWhere('event_source_id', '!=', $exceptSourceId)))
            ->when($exceptId !== null, fn ($query) => $query->whereKeyNot($exceptId))
            ->where('status', '!=', 'rejected')
            ->where(fn ($query) => $code !== null ? $query->where('municipality_code', $code)->orWhere('municipality', $municipality) : $query->where('municipality', $municipality))
            ->where('starts_on', '<', $after)->whereRaw('COALESCE(ends_on, starts_on) >= ?', [$start])
            ->orderByDesc('starts_on')->orderBy('id')->limit(self::LIMIT)->get(self::COLUMNS);

        /** @var list<array{event: RegionalEvent, reasons: list<string>, differences: array<string, array{0: mixed, 1: mixed}>}> $matches */
        $matches = [];
        foreach ($found as $event) {
            $other = $event->only(self::COLUMNS);
            $reasons = self::reasons($data, $other);
            if ($reasons !== []) {
                $matches[] = ['event' => $event, 'reasons' => $reasons, 'differences' => self::differences($data, $other)];
            }
        }

        return collect($matches)->sortBy(fn (array $match) => [in_array('name', $match['reasons'], true) ? 0 : 1, $match['event']->id])->values();
    }

    /**
     * Why two events of the same municipality, on the same days, may be one. Empty when nothing suggests it.
     *
     * @param  array<string, mixed>  $one
     * @param  array<string, mixed>  $other
     * @return list<string>
     */
    public static function reasons(array $one, array $other): array
    {
        $reasons = [];
        similar_text(EventNormalizer::comparable((string) $one['name']), EventNormalizer::comparable((string) $other['name']), $percent);
        if ($percent >= self::SIMILARITY) {
            $reasons[] = 'name';
        }
        $codes = [$one['municipality_code'] ?? null, $other['municipality_code'] ?? null];
        $samePlace = ! in_array(null, $codes, true) ? (int) $codes[0] === (int) $codes[1]
            : filled($one['municipality'] ?? null) && EventNormalizer::comparable((string) $one['municipality']) === EventNormalizer::comparable((string) ($other['municipality'] ?? ''));
        $venue = $samePlace ? self::venueKey((string) ($one['venue'] ?? ''), (string) ($one['municipality'] ?? '')) : null;
        if ($venue !== null && $venue === self::venueKey((string) ($other['venue'] ?? ''), (string) ($other['municipality'] ?? ''))) {
            $reasons[] = 'venue';
        }

        return $reasons;
    }

    /**
     * What an editor should look at: the fields with different values, as [this one, the other].
     *
     * @param  array<string, mixed>  $one
     * @param  array<string, mixed>  $other
     * @return array<string, array{0: mixed, 1: mixed}>
     */
    public static function differences(array $one, array $other): array
    {
        $differences = [];
        foreach (self::COMPARED as $field) {
            $pair = [self::plain($one, $field), self::plain($other, $field)];
            if ($pair[0] !== $pair[1]) {
                $differences[$field] = $pair;
            }
        }

        return $differences;
    }

    /**
     * The place without accents, case, punctuation, or the municipality written after it. Null when it is
     * empty or so generic ("Parque Municipal", "a definir") that two events there say nothing. Numbers stay:
     * "CTG 20 de Setembro" and "Pavilhão 2" need them.
     */
    public static function venueKey(string $venue, string $municipality): ?string
    {
        $plain = fn (string $text): string => trim((string) preg_replace('/[^a-z0-9]+/', ' ', Str::lower(Str::ascii($text))));
        $city = $plain($municipality);
        $parts = [];
        foreach (preg_split('~[,;()/]|\s[-–—]\s~u', $venue) ?: [] as $part) {
            $part = $plain($part);
            if ($part !== '' && ! in_array($part, [$city, 'rs', 'sc', 'pr', 'rio grande do sul', 'santa catarina', 'parana', $city.' rs', $city.' sc', $city.' pr'], true)) {
                $parts[] = $part;
            }
        }
        $key = implode(' ', $parts);
        $telling = array_filter(explode(' ', $key), fn (string $word) => strlen($word) > 1 && ! ctype_digit($word) && ! in_array($word, self::GENERIC, true));

        return array_diff($telling, explode(' ', $city)) !== [] ? $key : null;
    }

    /** @param array<string, mixed> $data */
    private static function plain(array $data, string $field): ?string
    {
        $value = $data[$field] ?? null;
        // An event of one day has no end of its own.
        if ($field === 'ends_on') {
            $value ??= $data['starts_on'] ?? null;
        }
        if ($value === null || $value === '') {
            return null;
        }

        return match (true) {
            $value instanceof \DateTimeInterface => $value->format('Y-m-d'),
            str_ends_with($field, '_time') => substr((string) $value, 0, 5),
            str_ends_with($field, '_on') => substr((string) $value, 0, 10),
            default => (string) $value,
        };
    }
}
