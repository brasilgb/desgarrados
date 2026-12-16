<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One run of the importer over one source, with what it found.
 *
 * @property int $found
 * @property int $created
 * @property int $updated
 * @property int $unchanged
 * @property int $cancelled
 * @property int $rescheduled
 * @property int $duplicates
 * @property int $invalid
 * @property bool $dry_run
 * @property list<array{title: string, problem: string}>|null $issues
 */
class EventImport extends Model
{
    public const COUNTERS = ['found', 'created', 'updated', 'unchanged', 'cancelled', 'rescheduled', 'duplicates', 'invalid'];

    protected $fillable = ['event_source_id', 'trigger', 'dry_run', 'status', 'started_at', 'finished_at', 'http_status', 'bytes', 'found', 'created', 'updated', 'unchanged', 'cancelled', 'rescheduled', 'duplicates', 'invalid', 'error', 'issues'];

    protected function casts(): array
    {
        return ['dry_run' => 'boolean', 'started_at' => 'datetime', 'finished_at' => 'datetime', 'issues' => 'array'];
    }

    /** @return BelongsTo<EventSource, $this> */
    public function source(): BelongsTo
    {
        return $this->belongsTo(EventSource::class, 'event_source_id');
    }
}
