<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Tells a player that the administration replaced the nickname. */
class NicknameReplaced extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(private readonly string $nickname) {}

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('O seu apelido no Clube Desgarrados foi trocado')
            ->greeting('Buenas!')
            ->line("A administração recebeu uma denúncia sobre o seu apelido e o trocou por “{$this->nickname}”. A conta e os seus totais continuam os mesmos.")
            ->line('Você pode escolher outro apelido no seu perfil.')
            ->action('Escolher outro apelido', route('club.profile.edit'))
            ->line('Acha que foi um engano? Fale com a gente pela página de contato do portal.');
    }
}
