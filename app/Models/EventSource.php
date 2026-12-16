<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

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
 */
class EventSource extends Model
{
    public const ADAPTERS = ['ics' => 'iCalendar (.ics)', 'jsonld' => 'Página com dados Event (schema.org)', 'rss' => 'RSS ou Atom', 'csv' => 'Planilha CSV (colunas configuradas)'];

    protected $fillable = ['name', 'slug', 'adapter', 'url', 'homepage_url', 'state', 'default_category', 'default_municipality', 'settings', 'active', 'official', 'auto_publish', 'frequency_minutes', 'timeout_seconds', 'terms_note', 'notes'];

    protected $hidden = ['etag', 'last_modified'];

    protected function casts(): array
    {
        return ['settings' => 'array', 'active' => 'boolean', 'official' => 'boolean', 'auto_publish' => 'boolean', 'frequency_minutes' => 'integer', 'timeout_seconds' => 'integer', 'consecutive_failures' => 'integer',
            'last_run_at' => 'datetime', 'last_success_at' => 'datetime', 'next_run_at' => 'datetime'];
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

    /** Publishing without review needs all three: the global switch, an official source and this source's own switch. */
    public function publishesAutomatically(): bool
    {
        return (bool) config('agenda.auto_publish_enabled') && $this->official && $this->auto_publish;
    }
}
