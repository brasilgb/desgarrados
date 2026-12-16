<?php

namespace App\Mail;

use App\Models\EventSubmission;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** The link that proves the e-mail exists. It says nothing about who may speak for the event. */
class ConfirmEventSubmission extends Mailable
{
    public string $link;

    public function __construct(public EventSubmission $submission, string $token)
    {
        // After "#" the browser keeps the token to itself: it is in no server log and no Referer.
        $this->link = route('event-submissions.confirm').'#'.$token;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->submission->type === 'event' ? 'Confirme o envio do seu evento' : 'Confirme a informação sobre o evento');
    }

    public function content(): Content
    {
        return new Content(text: 'mail.confirm-event-submission', with: [
            'link' => $this->link,
            'isEvent' => $this->submission->type === 'event',
            'hours' => (int) config('agenda.submissions.token_hours'),
        ]);
    }
}
