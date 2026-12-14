<?php

declare(strict_types=1);

namespace App\Actions\Players;

use App\Enums\UserRole;
use App\Models\PlayerProfile;
use App\Models\User;
use App\Notifications\RegistrationAttemptForExistingAccount;
use Illuminate\Auth\Events\Registered;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Creates a player account (role `player` + profile) and sends the verification e-mail.
 *
 * If the e-mail already belongs to an account, nothing is created and the owner gets a notice
 * instead: the caller answers the same way in both cases, which prevents account enumeration.
 */
final class RegisterPlayer
{
    private const NOTICES_PER_DAY = 3;

    /** @param array{name: string, nickname: string, email: string, password: string} $data */
    public function handle(array $data): ?User
    {
        $email = Str::lower(trim($data['email']));

        $existing = User::query()->where('email', $email)->first();
        if ($existing !== null) {
            // At most a few notices a day, so the form cannot be used to flood someone's inbox.
            RateLimiter::attempt('registration-notice|'.sha1($email), self::NOTICES_PER_DAY, fn () => $existing->notify(new RegistrationAttemptForExistingAccount), 86400);

            return null;
        }

        $user = DB::transaction(function () use ($data, $email): User {
            $user = new User(['name' => trim($data['name']), 'email' => $email, 'password' => $data['password']]);
            $user->forceFill(['role' => UserRole::Player, 'is_active' => true])->save();

            $profile = new PlayerProfile(['nickname' => $data['nickname'], 'show_location' => false, 'is_public' => true]);
            $profile->terms_accepted_at = now();
            $user->playerProfile()->save($profile);

            return $user;
        });

        event(new Registered($user));

        return $user;
    }
}
