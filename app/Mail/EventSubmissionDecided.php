<?php

namespace App\Mail;

use App\Models\EventSubmission;
use App\Services\Agenda\EventNormalizer;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * What was decided about a request, from the real state of the event at this moment. Never the internal
 * reason, the editor, or anything of an event that is not public.
 */
class EventSubmissionDecided extends Mailable
{
    private readonly bool $public;

    public function __construct(private readonly EventSubmission $submission)
    {
        $this->public = $submission->event?->status === 'published';
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: match ([$this->submission->type, $this->submission->state]) {
            ['event', 'approved'] => 'Seu evento foi aprovado',
            ['event', 'linked'] => 'Seu evento já era conhecido pela redação',
            ['correction', 'approved'] => 'Sua correção foi aceita',
            ['cancellation', 'approved'] => 'O cancelamento foi registrado',
            default => 'Resposta sobre o seu envio para a agenda',
        });
    }

    public function content(): Content
    {
        $event = $this->submission->event;

        return new Content(text: 'mail.event-submission-decided', with: [
            'decision' => $this->submission->type.'.'.$this->submission->state,
            'name' => $this->name(),
            'public' => $this->public,
            // Only for a decision that points to an event the person can open now.
            'link' => $this->public && $event !== null && $this->submission->state !== 'rejected' ? route('regional-events.show', $event) : null,
        ]);
    }

    /** The public name of the event, or else only what this same person wrote or saw. */
    private function name(): string
    {
        $name = $this->public && $this->submission->state !== 'rejected' ? $this->submission->event?->name : null;

        return EventNormalizer::clean((string) ($name ?? $this->submission->original['name'] ?? $this->submission->proposed['name'] ?? 'evento'));
    }
}
