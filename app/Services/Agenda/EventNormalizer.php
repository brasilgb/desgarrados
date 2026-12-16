<?php

namespace App\Services\Agenda;

use App\Models\Category;
use App\Models\EventSource;
use App\Models\TerritorialUnit;
use Illuminate\Support\Str;

/**
 * Turns what a source said into the fields of the agenda. Nothing is invented: a missing date or
 * municipality is reported as a problem, and the event waits for a person.
 */
class EventNormalizer
{
    public const UNCLASSIFIED = 'A classificar';

    private const DESCRIPTION_LIMIT = 400;

    /** Keywords, in order, that suggest a category. A person confirms it in the review. */
    private const KEYWORDS = [
        'rodeio' => 'Rodeios crioulos', 'campeirada' => 'Campereadas', 'cavalgada' => 'Cavalgadas', 'acampamento farroupilha' => 'Acampamentos farroupilhas',
        'nativista' => 'Festivais de música nativista', 'fandango' => 'Bailes e fandangos', 'baile' => 'Bailes e fandangos', 'ctg' => 'Encontros de CTGs',
        'danca' => 'Encontros de danças tradicionais', 'enart' => 'Encontros de danças tradicionais', 'gineteada' => 'Competições campeiras', 'laco' => 'Competições campeiras',
        'tradicionalis' => 'Festivais tradicionalistas', 'feira' => 'Feiras e exposições', 'expo' => 'Feiras e exposições', 'festa do' => 'Festas gastronômicas',
        'festival' => 'Festivais culturais', 'festa' => 'Festas municipais', 'turis' => 'Eventos turísticos',
    ];

    /** @var array<string, array<string, array{name: string, code: int}>> */
    private array $municipalities = [];

    /**
     * @return array{data: array<string, mixed>, problems: list<string>, skip: string|null}
     */
    public function normalize(ExternalEvent $event, EventSource $source): array
    {
        $problems = [];
        $name = mb_substr(self::clean($event->title), 0, 180);
        $state = self::state($event->state) ?? strtoupper($source->state);
        $place = $this->municipality($event, $source, $state);
        if ($place === null) {
            $problems[] = 'Município não identificado na fonte.';
        }
        if ($event->startDate === null) {
            $problems[] = 'Sem data de início.';
        }
        $today = now(config('agenda.timezone'))->startOfDay();
        $lastDay = $event->endDate ?? $event->startDate;
        $skip = null;
        if ($lastDay !== null && $lastDay->lt($today->subDays(1))) {
            $skip = 'Evento já encerrado.';
        }
        if ($event->startDate !== null && $event->startDate->gt($today->addYears(3))) {
            $problems[] = 'Data muito distante; confira na fonte.';
        }
        $description = $event->description !== null ? self::clean($event->description) : '';
        if (mb_strlen($description) > self::DESCRIPTION_LIMIT) {
            $description = rtrim(mb_substr($description, 0, self::DESCRIPTION_LIMIT - 1)).'…';
        }
        $url = $event->url !== null && filter_var($event->url, FILTER_VALIDATE_URL) && preg_match('~^https?://~i', $event->url) ? mb_substr($event->url, 0, 2048) : null;
        // Keywords look at the name only: a note like "Região tradicionalista: 5ª RT" says nothing about the kind of event.
        $category = $this->category($name, $source);
        if ($category === self::UNCLASSIFIED) {
            $problems[] = 'Categoria a confirmar.';
        }

        $data = [
            'name' => $name,
            'description' => $description !== '' ? $description : null,
            'category' => $category,
            'municipality' => $place['name'] ?? '',
            'municipality_code' => $place['code'] ?? null,
            'state' => $state,
            'venue' => $event->location !== null && Str::lower(self::clean($event->location)) !== Str::lower($place['name'] ?? '') ? mb_substr(self::clean($event->location), 0, 255) : null,
            'address' => $event->address !== null ? mb_substr(self::clean($event->address), 0, 255) : null,
            'starts_on' => $event->startDate?->toDateString(),
            'starts_at_time' => self::time($event->startTime),
            'ends_on' => $event->endDate?->toDateString(),
            'ends_at_time' => self::time($event->endTime),
            'organizer' => $event->organizer !== null ? mb_substr(self::clean($event->organizer), 0, 180) : null,
            'additional_url' => $url,
            'event_status' => $event->status,
            'admission' => $event->admission,
        ];

        return ['data' => $data, 'problems' => $problems, 'skip' => $skip];
    }

    private static function time(?string $value): ?string
    {
        return $value !== null && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $value) ? $value : null;
    }

    /** Same event, same day, same place: the key of an event without an identifier at the source. */
    public static function fingerprint(string $name, ?string $date, ?int $municipalityCode, string $municipality): string
    {
        return hash('sha256', self::comparable($name).'|'.$date.'|'.($municipalityCode ?? self::comparable($municipality)));
    }

    /** Lower case, no accents, no punctuation, no edition numbers ("35ª", "2026"). */
    public static function comparable(string $text): string
    {
        $text = Str::lower(Str::ascii($text));
        $text = (string) preg_replace('/\b\d+(a|o|ª|º)?\b/u', ' ', $text);
        $text = (string) preg_replace('/[^a-z ]+/', ' ', $text);

        return trim((string) preg_replace('/\s+/', ' ', $text));
    }

    /** For dates written by hand: lower case, no accents, digits and "/" kept, "dias", weekdays and dashes simplified. */
    public static function comparableKeepingDigits(string $text): string
    {
        $text = Str::lower(Str::ascii(str_replace(['º', 'ª'], '', $text)));
        $text = (string) preg_replace('/\b(dias?|(segunda|terca|quarta|quinta|sexta)(-feira)?|sabado|domingo)\b/', ' ', $text);
        $text = (string) preg_replace('/\s*[-–—]\s*/u', ' a ', $text);
        $text = (string) preg_replace('/[^a-z0-9\/, ]+/', ' ', $text);
        $text = (string) preg_replace('/\s*,\s*/', ', ', $text);

        return trim((string) preg_replace('/\s+/', ' ', $text), ' ,');
    }

    /** Plain text: tags removed, entities decoded, spaces collapsed. */
    public static function clean(string $text): string
    {
        $text = html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>'], ' ', $text)), ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }

    /** @return array{name: string, code: int}|null */
    private function municipality(ExternalEvent $event, EventSource $source, string $state): ?array
    {
        $catalogue = $this->catalogue($state);
        foreach ([$event->municipality, $event->location, $event->address] as $text) {
            if ($text === null || $text === '') {
                continue;
            }
            $key = self::comparable(mb_substr($text, 0, 300));
            if (isset($catalogue[$key])) {
                return $catalogue[$key];
            }
            // The longest municipality name written inside the place ("Parque da Harmonia, Porto Alegre - RS").
            $best = null;
            foreach ($catalogue as $name => $unit) {
                if (mb_strlen($name) > 3 && preg_match('/\b'.preg_quote($name, '/').'\b/', $key) && ($best === null || mb_strlen($name) > mb_strlen($best))) {
                    $best = $name;
                }
            }
            if ($best !== null) {
                return $catalogue[$best];
            }
        }
        if (filled($source->default_municipality)) {
            return $catalogue[self::comparable((string) $source->default_municipality)] ?? null;
        }

        return null;
    }

    /** @return array<string, array{name: string, code: int}> */
    private function catalogue(string $state): array
    {
        return $this->municipalities[$state] ??= TerritorialUnit::query()->where('unit_type', 'municipality')->where('state_code', $state)->get(['ibge_code', 'name'])
            ->mapWithKeys(fn (TerritorialUnit $unit) => [self::comparable((string) $unit->name) => ['name' => (string) $unit->name, 'code' => (int) $unit->ibge_code]])->all();
    }

    private function category(string $text, EventSource $source): string
    {
        $allowed = self::categories();
        // A source of one kind of event only (the rodeo calendar of the MTG) keeps its category for every row.
        if (($source->settings['force_category'] ?? false) === true && filled($source->default_category) && in_array($source->default_category, $allowed, true)) {
            return (string) $source->default_category;
        }
        $key = ' '.self::comparable($text).' ';
        foreach (self::KEYWORDS as $word => $category) {
            if (str_contains($key, ' '.$word) && in_array($category, $allowed, true)) {
                return $category;
            }
        }

        return filled($source->default_category) && in_array($source->default_category, $allowed, true) ? (string) $source->default_category : self::UNCLASSIFIED;
    }

    /** @return list<string> names of the subjects under "Agenda Regional" */
    public static function categories(): array
    {
        return once(fn (): array => array_values(Category::query()->whereIn('parent_id', Category::query()->where('slug', 'agenda-regional')->select('id'))->orderBy('name')->pluck('name')->map(fn ($name) => (string) $name)->values()->all()));
    }

    private static function state(?string $value): ?string
    {
        $value = strtoupper(trim((string) $value));
        if (preg_match('/^[A-Z]{2}$/', $value)) {
            return $value;
        }
        $names = ['RIO GRANDE DO SUL' => 'RS', 'SANTA CATARINA' => 'SC', 'PARANA' => 'PR'];

        return $names[strtoupper(Str::ascii($value))] ?? null;
    }
}
