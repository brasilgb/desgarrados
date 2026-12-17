<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The message about a decision (DESG-23.1). It never holds the address: the job reads it from the request
 * when it is about to send, so a contact already erased stays erased.
 *
 * @property int $id
 * @property int $event_submission_id
 * @property string $decision
 * @property string $state
 * @property int $attempts
 * @property CarbonImmutable|null $claimed_at
 * @property CarbonImmutable|null $sent_at
 */
class EventSubmissionNotice extends Model
{
    /** "uncertain": the sending was cut in the middle, and the message may or may not have left. It is not repeated by itself. */
    public const STATES = ['pending' => 'na fila', 'sending' => 'enviando', 'sent' => 'entregue ao servidor de e-mail', 'failed' => 'falhou', 'uncertain' => 'sem confirmação do envio', 'skipped' => 'não enviado: o contato já foi apagado'];

    /** In the column of the decision: the warning before a request without one is erased (DESG-24). */
    public const EXPIRING = 'expiring';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['attempts' => 'integer', 'claimed_at' => 'datetime', 'sent_at' => 'datetime'];
    }

    /** @return BelongsTo<EventSubmission, $this> */
    public function submission(): BelongsTo
    {
        return $this->belongsTo(EventSubmission::class, 'event_submission_id');
    }
}
