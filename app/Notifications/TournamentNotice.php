<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Tournament;
use Illuminate\Notifications\Notification;

/** An internal notice about a championship, read in "Meus campeonatos". It is never sent anywhere else. */
class TournamentNotice extends Notification
{
    public function __construct(private readonly string $text, private readonly string $title, private readonly string $url) {}

    public static function about(Tournament $tournament, string $text, ?string $url = null): self
    {
        return new self($text, $tournament->title(), $url ?? "/jogos/campeonatos/{$tournament->slug}");
    }

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array{title: string, text: string, url: string} */
    public function toArray(object $notifiable): array
    {
        return ['title' => $this->title, 'text' => $this->text, 'url' => $this->url];
    }
}
