<?php

namespace App\Actions\Agenda;

use App\Jobs\SendSubmissionConfirmation;
use App\Models\EventSubmission;
use App\Models\RegionalEvent;
use App\Support\Agenda\EventImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/** Keeps a request of the public, waiting for the e-mail to be confirmed, and sends (again) the link. */
class SubmitEvent
{
    /**
     * @param  array<string, mixed>  $proposed
     * @param  array{justification?: string|null, evidence_url?: string|null}  $extra
     */
    public function store(string $type, array $proposed, string $email, string $ip, ?UploadedFile $image = null, ?RegionalEvent $event = null, array $extra = []): EventSubmission
    {
        $hash = EventSubmission::contactHash($email);
        $this->limit($ip, self::mailbox($email));
        $stored = $image !== null ? EventImage::store($image) : null;
        if ($image !== null && $stored === null) {
            throw ValidationException::withMessages(['image' => 'Não conseguimos ler esta imagem. Salve de novo como JPEG ou escolha outra.']);
        }

        try {
            return DB::transaction(function () use ($type, $proposed, $email, $hash, $stored, $event, $extra): EventSubmission {
                $submission = EventSubmission::query()->create([
                    'uuid' => (string) Str::uuid(), 'type' => $type, 'state' => 'awaiting_email', 'regional_event_id' => $event?->id, 'proposed' => $proposed,
                    'original' => $event !== null ? self::snapshot($event) : null, 'justification' => $extra['justification'] ?? null, 'evidence_url' => $extra['evidence_url'] ?? null,
                    'contact_email' => $email, 'contact_hash' => $hash,
                    'image_path' => $stored['path'] ?? null, 'image_width' => $stored['width'] ?? null, 'image_height' => $stored['height'] ?? null, 'image_rights_at' => $stored !== null ? now() : null,
                ]);
                $submission->record('received');
                SendSubmissionConfirmation::dispatch($submission->id);

                return $submission;
            });
        } catch (Throwable $exception) {
            EventImage::delete($stored['path'] ?? null);
            throw $exception;
        }
    }

    /** A new link for the latest request of this address still waiting: one message for each time it is asked. The caller answers the same whether or not there was any. */
    public function resend(string $email, string $ip): void
    {
        $hash = EventSubmission::contactHash($email);
        $limits = config('agenda.submissions');
        $mailbox = self::mailbox($email);
        if (! RateLimiter::attempt('agenda-reenvio-ip:'.$ip, (int) $limits['resend_per_ip_hour'], fn () => true, 3600)
            || ! RateLimiter::attempt('agenda-reenvio-email:'.$mailbox, (int) $limits['resend_per_email_hour'], fn () => true, 3600)
            || ! RateLimiter::attempt('agenda-mensagens:'.$mailbox, (int) $limits['messages_per_email_day'], fn () => true, 86400)) {
            return;
        }
        DB::transaction(function () use ($hash): void {
            $submission = EventSubmission::query()->where('contact_hash', $hash)->where('state', 'awaiting_email')->latest('id')->lockForUpdate()->first();
            if ($submission !== null) {
                // The earlier link stops working now, not when the new e-mail leaves the queue.
                $submission->forceFill(['token_hash' => null, 'token_expires_at' => null])->save();
                $submission->record('resent');
                SendSubmissionConfirmation::dispatch($submission->id);
            }
        });
    }

    /** @return array<string, mixed> the public fields of an event, as they are now */
    public static function snapshot(RegionalEvent $event): array
    {
        $values = [];
        foreach (EventSubmission::PUBLIC_FIELDS as $field) {
            $value = $event->getAttribute($field);
            $values[$field] = match (true) {
                $value === null || $value === '' => null,
                in_array($field, ['starts_on', 'ends_on'], true) => $value->toDateString(),
                in_array($field, ['starts_at_time', 'ends_at_time'], true) => substr((string) $value, 0, 5),
                default => $value,
            };
        }

        return [...$values, 'event_status' => $event->event_status];
    }

    /** The mailbox behind an address: "ana+1@" and "ana+2@" arrive at the same person. Used only for the limits. */
    private static function mailbox(string $email): string
    {
        return EventSubmission::contactHash((string) preg_replace('/\+[^@]*(?=@)/', '', $email));
    }

    /** The same message for both limits: it does not tell whether the address was used before. */
    private function limit(string $ip, string $mailbox): void
    {
        $limits = config('agenda.submissions');
        $byIp = 'agenda-envio-ip:'.$ip;
        $byEmail = 'agenda-envio-email:'.$mailbox;
        $messages = 'agenda-mensagens:'.$mailbox;
        if (RateLimiter::tooManyAttempts($byIp, (int) $limits['per_ip_hour']) || RateLimiter::tooManyAttempts($byEmail, (int) $limits['per_email_day'])
            || RateLimiter::tooManyAttempts($messages, (int) $limits['messages_per_email_day'])) {
            throw ValidationException::withMessages(['form' => 'Recebemos muitos envios em pouco tempo. Seus dados continuam aqui: tente de novo mais tarde.']);
        }
        RateLimiter::hit($byIp, 3600);
        RateLimiter::hit($byEmail, 86400);
        RateLimiter::hit($messages, 86400);
    }
}
