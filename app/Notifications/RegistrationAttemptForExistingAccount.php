<?php

declare(strict_types=1);

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent instead of an error when someone signs up with an e-mail that already has an account, so the
 * sign-up form never tells a stranger which addresses are registered.
 */
class RegistrationAttemptForExistingAccount extends Notification
{
    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Tentativa de cadastro com o seu e-mail')
            ->greeting('Olá!')
            ->line('Alguém tentou criar uma conta no Desgarrados com este endereço de e-mail, que já tem uma conta.')
            ->line('Se foi você, entre com a sua senha. Se não lembra dela, peça uma nova pelo link abaixo.')
            ->action('Redefinir a senha', route('password.request'))
            ->line('Se não foi você, ignore esta mensagem: nada foi alterado na sua conta.');
    }
}
