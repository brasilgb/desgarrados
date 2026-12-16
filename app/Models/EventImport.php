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
 * @property bool|null $complete
 * @property string|null $season
 * @property array<string, int|string|null>|null $stats
 * @property list<array<string, mixed>>|null $decisions
 * @property string|null $payload_sha256
 * @property string|null $payload_path
 */
class EventImport extends Model
{
    public const COUNTERS = ['found', 'created', 'updated', 'unchanged', 'cancelled', 'rescheduled', 'duplicates', 'invalid'];

    protected $fillable = ['event_source_id', 'trigger', 'dry_run', 'status', 'started_at', 'finished_at', 'http_status', 'bytes', 'found', 'created', 'updated', 'unchanged', 'cancelled', 'rescheduled', 'duplicates', 'invalid', 'error', 'issues', 'payload_sha256', 'payload_path', 'complete', 'season', 'stats', 'decisions'];

    /** Per-row decisions and saved bytes are internal: never sent to pages as a whole. */
    protected $hidden = ['decisions', 'payload_path'];

    protected function casts(): array
    {
        return ['dry_run' => 'boolean', 'started_at' => 'datetime', 'finished_at' => 'datetime', 'issues' => 'array', 'complete' => 'boolean', 'stats' => 'array', 'decisions' => 'array'];
    }

    /** @return BelongsTo<EventSource, $this> */
    public function source(): BelongsTo
    {
        return $this->belongsTo(EventSource::class, 'event_source_id');
    }
}
