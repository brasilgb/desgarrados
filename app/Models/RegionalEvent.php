<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

/**
 * @property list<string>|null $locked_fields
 * @property array<string, mixed>|null $imported_data
 * @property int $absent_reads
 */
class RegionalEvent extends Model
{
    protected $fillable = [
        'name', 'slug', 'description', 'category', 'municipality', 'municipality_code', 'state', 'venue', 'address', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time',
        'organizer', 'source_name', 'source_url', 'verified_at', 'additional_url', 'status', 'event_status', 'admission', 'is_featured', 'updated_by',
    ];

    /** Situation of the event itself, apart from its publication on the portal. */
    public const EVENT_STATUSES = ['scheduled' => 'Confirmado', 'rescheduled' => 'Remarcado', 'postponed' => 'Adiado', 'cancelled' => 'Cancelado'];

    /** Publication: "review" holds what the importer brought until a person decides. */
    public const STATUSES = ['draft' => 'Rascunho', 'review' => 'Aguardando revisão', 'unconfirmed' => 'Não confirmado', 'published' => 'Publicado', 'rejected' => 'Rejeitado'];

    /** Fields an import may fill or change; the ones a person corrected are kept (locked_fields). */
    public const IMPORTED_FIELDS = ['name', 'description', 'category', 'municipality', 'municipality_code', 'state', 'venue', 'address', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'organizer', 'additional_url', 'event_status', 'admission'];

    protected $hidden = ['imported_data', 'fingerprint', 'external_id', 'source_season'];

    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget('agenda:facets'));
        static::deleted(fn () => Cache::forget('agenda:facets'));
    }

    protected function casts(): array
    {
        return ['starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d', 'verified_at' => 'date:Y-m-d', 'is_featured' => 'boolean', 'municipality_code' => 'integer',
            'last_checked_at' => 'datetime', 'last_seen_at' => 'datetime', 'absent_since' => 'datetime', 'absent_reads' => 'integer', 'locked_fields' => 'array', 'imported_data' => 'array'];
    }

    /** @return BelongsTo<EventSource, $this> */
    public function source(): BelongsTo
    {
        return $this->belongsTo(EventSource::class, 'event_source_id');
    }

    /** @return BelongsTo<RegionalEvent, $this> */
    public function duplicateOf(): BelongsTo
    {
        return $this->belongsTo(RegionalEvent::class, 'duplicate_of_id');
    }

    /** @return HasMany<RegionalEventChange, $this> */
    public function changes(): HasMany
    {
        return $this->hasMany(RegionalEventChange::class)->latest('created_at');
    }

    /** @return BelongsTo<User, $this> */
    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
