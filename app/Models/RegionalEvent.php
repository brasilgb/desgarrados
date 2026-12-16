<?php

namespace App\Models;

use App\Support\Agenda\EventImage;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * @property list<string>|null $locked_fields
 * @property array<string, mixed>|null $imported_data
 * @property int $absent_reads
 * @property string|null $image_path
 * @property string $origin
 * @property CarbonImmutable $starts_on
 * @property CarbonImmutable|null $ends_on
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

    protected $hidden = ['imported_data', 'fingerprint', 'source_season', 'image_path'];

    /** Who brought the event to the agenda. */
    public const ORIGINS = ['manual' => 'Redação', 'imported' => 'Importado', 'community' => 'Enviado pela comunidade'];

    protected static function booted(): void
    {
        // After the commit: another request could fill the cache again with the old list before it.
        static::saved(function (RegionalEvent $event): void {
            DB::afterCommit(fn () => Cache::forget('agenda:facets'));
            if ($event->image_path !== null && ($event->wasRecentlyCreated || $event->wasChanged(['status', 'image_path']))) {
                DB::afterCommit(fn () => EventImage::syncVisibility($event));
            }
        });
        static::deleted(function (RegionalEvent $event): void {
            DB::afterCommit(function () use ($event): void {
                Cache::forget('agenda:facets');
                EventImage::delete($event->image_path);
            });
        });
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
