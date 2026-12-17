<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A private request from the public about an event (DESG-23): a new event, a correction or a cancellation.
 * It waits for the confirmation of the e-mail, then for an editor. It is never shown on the portal.
 *
 * @property array<string, mixed> $proposed
 * @property array<string, mixed>|null $original
 * @property string|null $contact_email
 * @property CarbonImmutable|null $token_expires_at
 * @property CarbonImmutable|null $confirmed_at
 * @property CarbonImmutable|null $image_rights_at
 * @property CarbonImmutable|null $anonymized_at
 * @property string|null $image_path
 * @property RegionalEvent|null $event
 */
class EventSubmission extends Model
{
    public const TYPES = ['event' => 'Novo evento', 'correction' => 'Correção', 'cancellation' => 'Cancelamento'];

    public const STATES = ['awaiting_email' => 'Aguardando confirmação do e-mail', 'review' => 'Aguardando revisão', 'approved' => 'Aprovado', 'linked' => 'Vinculado a evento existente', 'rejected' => 'Rejeitado', 'expired' => 'Expirado sem decisão'];

    public const ERASED_NAME = 'Envio anonimizado';

    /** What a person may propose about an event; everything else is decided by the editorial team. */
    public const PUBLIC_FIELDS = ['name', 'municipality_code', 'municipality', 'state', 'category', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'venue', 'address', 'organizer', 'description', 'admission', 'additional_url'];

    protected $guarded = ['id'];

    protected $hidden = ['contact_email', 'contact_hash', 'token_hash', 'image_path'];

    protected function casts(): array
    {
        return ['proposed' => 'array', 'original' => 'array', 'contact_email' => 'encrypted', 'image_rights_at' => 'datetime', 'token_expires_at' => 'datetime', 'confirmed_at' => 'datetime', 'decided_at' => 'datetime', 'anonymized_at' => 'datetime'];
    }

    /** A keyed hash, so that a copy of the table does not reveal addresses to who tries a list of them. */
    public static function contactHash(string $email): string
    {
        return hash_hmac('sha256', mb_strtolower(trim($email)), (string) config('app.key'));
    }

    /** @param array<string, mixed>|null $details */
    public function record(string $action, ?int $userId = null, ?array $details = null): void
    {
        $this->logs()->create(['action' => $action, 'user_id' => $userId, 'details' => $details]);
    }

    /** @return BelongsTo<RegionalEvent, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(RegionalEvent::class, 'regional_event_id');
    }

    /** @return BelongsTo<User, $this> */
    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }

    /** @return HasOne<EventSubmissionNotice, $this> the message about the decision */
    public function notice(): HasOne
    {
        return $this->hasOne(EventSubmissionNotice::class)->ofMany(['id' => 'max'], fn ($query) => $query->where('decision', '!=', EventSubmissionNotice::EXPIRING));
    }

    /** @return HasMany<EventSubmissionNotice, $this> */
    public function notices(): HasMany
    {
        return $this->hasMany(EventSubmissionNotice::class);
    }

    /** @return HasMany<EventSubmissionLog, $this> */
    public function logs(): HasMany
    {
        return $this->hasMany(EventSubmissionLog::class)->orderBy('id');
    }
}
