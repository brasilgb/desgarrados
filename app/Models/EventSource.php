<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * A public, official or authorized place the agenda reads events from (DESG-22).
 *
 * @property array<string, mixed>|null $settings
 * @property bool $active
 * @property bool $official
 * @property bool $auto_publish
 * @property int $frequency_minutes
 * @property int $timeout_seconds
 * @property int $consecutive_failures
 * @property Carbon|null $coverage_ends_on
 */
class EventSource extends Model
{
    public const ADAPTERS = ['ics' => 'iCalendar (.ics)', 'jsonld' => 'Página com dados Event (schema.org)', 'rss' => 'RSS ou Atom', 'csv' => 'Planilha CSV (colunas configuradas)'];

    protected $fillable = ['name', 'slug', 'adapter', 'url', 'homepage_url', 'state', 'default_category', 'default_municipality', 'settings', 'active', 'official', 'auto_publish', 'frequency_minutes', 'timeout_seconds', 'terms_note', 'notes', 'coverage_ends_on'];

    /** Days before the end of the coverage of a yearly source when the panel starts warning. */
    public const COVERAGE_WARNING_DAYS = 30;

    protected $hidden = ['etag', 'last_modified'];

    protected function casts(): array
    {
        return ['settings' => 'array', 'active' => 'boolean', 'official' => 'boolean', 'auto_publish' => 'boolean', 'frequency_minutes' => 'integer', 'timeout_seconds' => 'integer', 'consecutive_failures' => 'integer',
            'last_run_at' => 'datetime', 'last_success_at' => 'datetime', 'next_run_at' => 'datetime', 'coverage_ends_on' => 'date:Y-m-d'];
    }

    /** @return HasMany<EventImport, $this> */
    public function imports(): HasMany
    {
        return $this->hasMany(EventImport::class)->latest('started_at');
    }

    /** @return HasMany<RegionalEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(RegionalEvent::class);
    }

    /** The season of the calendar this source reads: its year, when it has one, and its address. */
    public function season(): string
    {
        return ($this->settings['year'] ?? 'continua').'|'.substr(hash('sha256', (string) $this->url), 0, 16);
    }

    /**
     * Where the coverage of a yearly source stands: null (no end informed), 'ok', 'ending' (30 days or
     * less) or 'expired'. Nothing changes by itself: the editor registers the next season's source.
     */
    public function coverageState(): ?string
    {
        if ($this->coverage_ends_on === null) {
            return null;
        }
        // Calendar days in São Paulo, compared as text: an instant in another time zone would end a day early.
        $end = $this->coverage_ends_on->toDateString();
        $today = now(config('agenda.timezone'));

        return match (true) {
            $end < $today->toDateString() => 'expired',
            $end <= $today->addDays(self::COVERAGE_WARNING_DAYS)->toDateString() => 'ending',
            default => 'ok',
        };
    }

    /**
     * What an editor should know about the sources: yearly calendars ending or over, and active sources
     * whose last read could not tell whether something is missing.
     *
     * @return list<array{source: string, kind: string, date: string|null}>
     */
    public static function alerts(): array
    {
        $alerts = [];
        foreach (self::query()->orderBy('name')->get() as $source) {
            $coverage = $source->coverageState();
            if ($coverage === 'ending' || $coverage === 'expired') {
                $alerts[] = ['source' => (string) $source->name, 'kind' => $coverage, 'date' => $source->coverage_ends_on?->toDateString()];
            }
            if ($source->active && $source->completeness() === false) {
                $alerts[] = ['source' => (string) $source->name, 'kind' => 'incomplete', 'date' => null];
            }
        }

        return $alerts;
    }

    /** Whether the last real read was the whole calendar; null before the first one, false when it was not or cannot be known. */
    public function completeness(): ?bool
    {
        $last = EventImport::query()->where('event_source_id', $this->id)->where('dry_run', false)->where('status', 'success')->whereNotNull('season')->latest('id')->first(['id', 'complete']);

        return $last === null ? null : $last->complete === true;
    }

    /** Publishing without review needs all three: the global switch, an official source and this source's own switch. */
    public function publishesAutomatically(): bool
    {
        return (bool) config('agenda.auto_publish_enabled') && $this->official && $this->auto_publish;
    }
}
