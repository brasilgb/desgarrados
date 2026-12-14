<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Http\Responses\PasswordResetLinkResponse;
use App\Models\PlayerProfile;
use App\Models\User;
use App\Notifications\RegistrationAttemptForExistingAccount;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

/** DESG-08: public sign-up, e-mail verification, login, password reset and account enumeration. */
class GamesClubRegistrationTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, mixed> */
    private function signUp(array $overrides = []): array
    {
        return [
            'name' => 'Maria da Silva',
            'nickname' => 'Prenda.Velha',
            'email' => 'maria@example.test',
            'password' => 'senha-segura-123',
            'password_confirmation' => 'senha-segura-123',
            'terms' => '1',
            ...$overrides,
        ];
    }

    public function test_sign_up_page_is_public_and_fortify_register_stays_off(): void
    {
        $this->get('/clube/cadastro')->assertOk()->assertInertia(fn ($page) => $page->component('auth/register')->has('passwordRules'));
        $this->get('/register')->assertNotFound();

        $player = User::factory()->player()->create();
        $this->actingAs($player)->get('/clube/cadastro')->assertRedirect();
    }

    public function test_sign_up_creates_an_unverified_player_with_profile_and_sends_verification(): void
    {
        Notification::fake();

        $this->post('/clube/cadastro', $this->signUp(['email' => 'Maria@Example.TEST']))
            ->assertRedirect('/clube/cadastro/confira-seu-email')
            ->assertSessionHasNoErrors();

        $user = User::query()->where('email', 'maria@example.test')->firstOrFail();
        $this->assertSame(UserRole::Player, $user->role);
        $this->assertTrue($user->is_active);
        $this->assertNull($user->email_verified_at);
        $this->assertTrue(Hash::check('senha-segura-123', $user->password));
        $this->assertFalse($user->canAccessAdmin());
        $this->assertSame('Prenda.Velha', $user->playerProfile->nickname);
        $this->assertSame('prendavelha', $user->playerProfile->nickname_key);
        $this->assertNotNull($user->playerProfile->terms_accepted_at);
        $this->assertNull($user->playerProfile->state_code);
        $this->assertFalse($user->playerProfile->show_location);
        // Not signed in: the next step is the link in the e-mail.
        $this->assertGuest();
        Notification::assertSentTo($user, VerifyEmail::class);

        $this->get('/clube/cadastro/confira-seu-email')->assertOk()->assertInertia(fn ($page) => $page->component('auth/registered'));
    }

    public function test_sign_up_with_a_registered_email_looks_identical_and_only_notifies_the_owner(): void
    {
        Notification::fake();
        $owner = User::factory()->player()->create(['email' => 'maria@example.test', 'name' => 'Dona Maria']);

        $response = $this->post('/clube/cadastro', $this->signUp(['nickname' => 'outro.apelido']));

        $response->assertRedirect('/clube/cadastro/confira-seu-email')->assertSessionHasNoErrors();
        $this->assertSame(1, User::query()->where('email', 'maria@example.test')->count());
        $this->assertSame('Dona Maria', $owner->fresh()->name);
        $this->assertFalse(PlayerProfile::query()->where('nickname_key', 'outroapelido')->exists());
        $this->assertGuest();
        Notification::assertSentTo($owner, RegistrationAttemptForExistingAccount::class);
        Notification::assertNotSentTo($owner, VerifyEmail::class);

        // Repeated attempts do not flood the owner's inbox.
        for ($i = 0; $i < 5; $i++) {
            $this->post('/clube/cadastro', $this->signUp(['nickname' => "outro{$i}"]))->assertRedirect('/clube/cadastro/confira-seu-email');
        }
        Notification::assertSentToTimes($owner, RegistrationAttemptForExistingAccount::class, 3);
    }

    public function test_sign_up_validates_required_fields_terms_and_password_confirmation(): void
    {
        $this->post('/clube/cadastro', [])->assertSessionHasErrors(['name', 'nickname', 'email', 'password', 'terms']);
        $this->post('/clube/cadastro', $this->signUp(['terms' => '0']))->assertSessionHasErrors('terms');
        $this->post('/clube/cadastro', $this->signUp(['password_confirmation' => 'outra']))->assertSessionHasErrors('password');
        $this->post('/clube/cadastro', $this->signUp(['email' => 'nao-e-email']))->assertSessionHasErrors('email');
        $this->assertSame(0, User::query()->count());
    }

    public function test_nicknames_must_be_unique_ignoring_case_and_separators_and_not_reserved(): void
    {
        $this->withoutMiddleware(ThrottleRequests::class);
        User::factory()->player(['nickname' => 'Gaucho_Velho'])->create();

        foreach (['gaucho.velho', 'GAUCHOVELHO', 'gaucho-velho'] as $taken) {
            $this->post('/clube/cadastro', $this->signUp(['nickname' => $taken]))->assertSessionHasErrors(['nickname' => 'Este apelido já está em uso. Escolha outro.']);
        }
        foreach (['admin', 'Moderador', 'desgarrados_oficial', 'super.admin', 'Computador', 'suporte-1'] as $reserved) {
            $this->post('/clube/cadastro', $this->signUp(['nickname' => $reserved]))->assertSessionHasErrors(['nickname' => 'Este apelido é reservado. Escolha outro.']);
        }
        foreach (['ab', str_repeat('a', 21), '.ponto', 'fim_', 'dois..pontos', 'com espaço', 'joão', '<b>x</b>'] as $invalid) {
            $this->post('/clube/cadastro', $this->signUp(['nickname' => $invalid]))->assertSessionHasErrors('nickname');
        }
        $this->assertSame(1, User::query()->count());
    }

    public function test_sign_up_is_rate_limited_per_ip(): void
    {
        Notification::fake();
        for ($i = 0; $i < 20; $i++) {
            $this->post('/clube/cadastro', $this->signUp(['email' => "pessoa{$i}@example.test", 'nickname' => "pessoa{$i}"]))->assertRedirect();
        }

        $this->post('/clube/cadastro', $this->signUp(['email' => 'mais@example.test', 'nickname' => 'mais1']))->assertStatus(429);
    }

    public function test_verification_flow_takes_the_player_to_the_club(): void
    {
        $player = User::factory()->player()->unverified()->create();

        $this->post('/login', ['email' => $player->email, 'password' => 'password'])->assertRedirect('/clube/perfil');
        $this->get('/clube/perfil')->assertRedirect('/email/verify');

        $link = URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $player->id, 'hash' => sha1($player->email)]);
        $this->get($link)->assertRedirect('/clube/perfil');
        $this->assertTrue($player->fresh()->hasVerifiedEmail());
        $this->get('/clube/perfil')->assertOk()->assertInertia(fn ($page) => $page->component('portal/club/profile'));
    }

    public function test_verification_link_opened_while_signed_out_resumes_after_login(): void
    {
        $player = User::factory()->player()->unverified()->create();
        $link = URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $player->id, 'hash' => sha1($player->email)]);

        $this->get($link)->assertRedirect('/login');
        $this->post('/login', ['email' => $player->email, 'password' => 'password'])->assertRedirect($link);
        $this->get($link)->assertRedirect('/clube/perfil');
        $this->assertTrue($player->fresh()->hasVerifiedEmail());
    }

    public function test_login_failures_do_not_reveal_whether_an_account_exists(): void
    {
        $player = User::factory()->player()->create(['email' => 'existe@example.test']);

        $wrongPassword = $this->from('/login')->post('/login', ['email' => $player->email, 'password' => 'errada'])->assertSessionHasErrors('email');
        $wrongPasswordMessage = session('errors')->first('email');
        $this->post('/logout');
        $this->from('/login')->post('/login', ['email' => 'ninguem@example.test', 'password' => 'errada'])->assertSessionHasErrors('email');
        $this->assertSame($wrongPasswordMessage, session('errors')->first('email'));

        // A suspended account gets the same answer as a wrong password.
        $player->forceFill(['is_active' => false])->save();
        $this->from('/login')->post('/login', ['email' => $player->email, 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertSame($wrongPasswordMessage, session('errors')->first('email'));
        $this->assertGuest();
        $wrongPassword->assertRedirect('/login');
    }

    public function test_player_login_ignores_an_intended_admin_address(): void
    {
        $player = User::factory()->player()->create();

        $this->get('/admin/publications')->assertRedirect('/login');
        $this->post('/login', ['email' => $player->email, 'password' => 'password'])->assertRedirect('/clube/perfil');
    }

    public function test_password_reset_request_gives_the_same_answer_for_any_address_and_is_throttled(): void
    {
        Notification::fake();
        $player = User::factory()->player()->create(['email' => 'existe@example.test']);

        $this->from('/forgot-password')->post('/forgot-password', ['email' => 'existe@example.test'])
            ->assertRedirect('/forgot-password')->assertSessionHas('status', PasswordResetLinkResponse::MESSAGE)->assertSessionHasNoErrors();
        $this->from('/forgot-password')->post('/forgot-password', ['email' => 'ninguem@example.test'])
            ->assertRedirect('/forgot-password')->assertSessionHas('status', PasswordResetLinkResponse::MESSAGE)->assertSessionHasNoErrors();
        // The broker's own per-address throttle answers the same way too.
        $this->from('/forgot-password')->post('/forgot-password', ['email' => 'existe@example.test'])
            ->assertSessionHas('status', PasswordResetLinkResponse::MESSAGE)->assertSessionHasNoErrors();

        Notification::assertSentToTimes($player, ResetPassword::class, 1);

        for ($i = 0; $i < 2; $i++) {
            $this->post('/forgot-password', ['email' => "outro{$i}@example.test"]);
        }
        $this->post('/forgot-password', ['email' => 'mais@example.test'])->assertStatus(429);
    }

    public function test_player_can_reset_the_password_with_the_emailed_token(): void
    {
        Notification::fake();
        $player = User::factory()->player()->create();
        $this->post('/forgot-password', ['email' => $player->email]);

        Notification::assertSentTo($player, ResetPassword::class, function (ResetPassword $notification) use ($player): bool {
            $this->post('/reset-password', [
                'token' => $notification->token,
                'email' => $player->email,
                'password' => 'nova-senha-456',
                'password_confirmation' => 'nova-senha-456',
            ])->assertSessionHasNoErrors()->assertRedirect('/login');

            return true;
        });

        $this->post('/login', ['email' => $player->email, 'password' => 'nova-senha-456'])->assertRedirect('/clube/perfil');
    }
}
