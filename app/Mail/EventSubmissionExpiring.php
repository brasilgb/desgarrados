<?php

namespace App\Mail;

use App\Models\EventSubmission;
use App\Services\Agenda\EventNormalizer;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Before a request without a decision is erased. Says only what this same person wrote. */
class EventSubmissionExpiring extends Mailable
{
    public function __construct(private readonly EventSubmission $submission) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Seu envio para a agenda vai expirar');
    }

    public function content(): Content
    {
        $limits = config('agenda.submissions');
        $limit = $this->submission->confirmed_at?->addDays((int) $limits['undecided_days']);
        $notice = now()->toImmutable()->addDays((int) $limits['undecided_warning_days']);

        return new Content(text: 'mail.event-submission-expiring', with: [
            'name' => EventNormalizer::clean((string) ($this->submission->original['name'] ?? $this->submission->proposed['name'] ?? 'evento')),
            'date' => ($limit !== null && $limit->gt($notice) ? $limit : $notice)->timezone(config('agenda.timezone'))->format('d/m/Y'),
            'link' => route('event-submissions.create'),
        ]);
    }
}
