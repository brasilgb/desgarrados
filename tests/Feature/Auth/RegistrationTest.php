<?php

declare(strict_types=1);

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Fortify\Features;
use Tests\TestCase;

/**
 * The sign-up of Fortify is off by decision (DESG-08): it would create accounts of the panel. Players sign
 * up at /clube/cadastro, covered by GamesClubRegistrationTest.
 */
class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_fortify_sign_up_is_off(): void
    {
        $this->assertFalse(Features::enabled(Features::registration()));
        $this->get('/register')->assertNotFound();
    }

    public function test_posting_to_the_old_address_creates_no_account(): void
    {
        $this->post('/register', ['name' => 'Test User', 'email' => 'test@example.com', 'password' => 'password', 'password_confirmation' => 'password'])->assertMethodNotAllowed();
        $this->assertGuest();
        $this->assertSame(0, User::query()->count());
    }
}
