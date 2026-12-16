<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * What an import found different in an event: applied, or held back by a manual correction.
 *
 * @property array<string, mixed> $changes
 * @property bool $applied
 * @property Carbon|null $resolved_at
 */
class RegionalEventChange extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['regional_event_id', 'event_import_id', 'kind', 'changes', 'applied', 'reviewed_at', 'reviewed_by', 'resolved_at'];

    /** Kinds that only inform the editor (absence from the source and its return). */
    public const NOTICES = ['missing', 'reappeared'];

    protected function casts(): array
    {
        return ['changes' => 'array', 'applied' => 'boolean', 'reviewed_at' => 'datetime', 'resolved_at' => 'datetime'];
    }

    /** @return BelongsTo<RegionalEvent, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(RegionalEvent::class, 'regional_event_id');
    }

    /** @return BelongsTo<EventImport, $this> */
    public function import(): BelongsTo
    {
        return $this->belongsTo(EventImport::class, 'event_import_id');
    }
}
