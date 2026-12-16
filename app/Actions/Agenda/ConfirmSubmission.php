<?php

namespace App\Actions\Agenda;

use App\Models\EventSubmission;
use Illuminate\Support\Facades\DB;

/** Uses the link of the e-mail, once. Only then the editorial team sees the request. */
class ConfirmSubmission
{
    /** @return array{result: 'confirmed'|'expired'|'invalid', type: string|null} */
    public function handle(string $token): array
    {
        return DB::transaction(function () use ($token): array {
            $submission = EventSubmission::query()->where('token_hash', hash('sha256', $token))->lockForUpdate()->first();
            if ($submission === null || $submission->state !== 'awaiting_email') {
                return ['result' => 'invalid', 'type' => null];
            }
            if ($submission->token_expires_at === null || $submission->token_expires_at->isPast()) {
                return ['result' => 'expired', 'type' => null];
            }
            $submission->forceFill(['state' => 'review', 'confirmed_at' => now(), 'token_hash' => null, 'token_expires_at' => null])->save();
            $submission->record('confirmed');

            return ['result' => 'confirmed', 'type' => (string) $submission->type];
        });
    }
}
