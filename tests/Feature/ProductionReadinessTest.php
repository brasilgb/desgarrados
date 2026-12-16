<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Http\Controllers\Admin\ProductionGuideAdminController;
use App\Models\PortalSetting;
use App\Models\ProductionGuide;
use App\Models\RuralCalendarEntry;
use App\Models\User;
use App\Support\HtmlContentSanitizer;
use App\Support\PhotoMetadata;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** What the audit before the publication found (DESG-19). */
class ProductionReadinessTest extends TestCase
{
    use RefreshDatabase;

    public function test_pages_only_receive_the_public_settings(): void
    {
        foreach (['portal_name' => 'Portal', 'legal_controller_name' => 'Nome reservado', 'legal_controller_document' => 'documento-reservado', 'legal_controller_address' => 'endereco-reservado', 'qualquer_chave_nova' => 'valor-reservado'] as $key => $value) {
            PortalSetting::query()->create(['key' => $key, 'value' => $value]);
        }
        foreach (['/', '/jogos', '/politica-de-privacidade', '/sobre', '/login'] as $path) {
            $response = $this->get($path)->assertOk();
            $this->assertStringNotContainsString('reservado', (string) $response->getContent(), $path);
        }
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('portalSettings', ['portal_name' => 'Portal']));
    }

    public function test_the_recorder_of_the_page_data_is_off(): void
    {
        $this->assertFalse(config('inertia.devtools.enabled'));
        $this->get('/_inertia/devtools/entries')->assertNotFound();
    }

    #[DataProvider('links')]
    public function test_links_of_texts_never_run_code(string $href, bool $kept): void
    {
        $html = app(HtmlContentSanitizer::class)->sanitize('<p><a href="'.$href.'">x</a></p>');
        $this->assertSame($kept, str_contains($html, 'href='), $html);
    }

    /** @return array<string, array{string, bool}> */
    public static function links(): array
    {
        return [
            'https' => ['https://exemplo.test/a?b=1#c', true], 'http' => ['http://exemplo.test', true], 'mail' => ['mailto:a@exemplo.test', true],
            'path' => ['/ditados?x=1:2', true], 'anchor' => ['#nota:1', true], 'relative' => ['pagina/outra', true],
            'script' => ['javascript:alert(1)', false], 'script as host and port' => ['javascript:1/alert(1)', false], 'upper case' => ['JaVaScRiPt:1/alert(1)', false],
            'spaces' => [" java\tscript:1/alert(1)", false], 'entity' => ['javascript&#58;1/alert(1)', false], 'data' => ['data:text/html,x', false], 'vbscript' => ['vbscript:1/x', false],
        ];
    }

    public function test_each_limit_of_requests_has_its_own_counter(): void
    {
        $names = [];
        foreach (Route::getRoutes() as $route) {
            foreach ($route->gatherMiddleware() as $middleware) {
                if (is_string($middleware) && str_starts_with($middleware, 'throttle:') && preg_match('/^throttle:\d+,\d+$/', $middleware)) {
                    $names[] = $route->uri();
                }
            }
        }
        $this->assertSame([], $names, 'Limits without a name share one counter per visitor.');

        for ($i = 0; $i < 5; $i++) {
            $this->get('/busca/sugestoes?q=mate')->assertOk();
        }
        $this->post('/contribua', [])->assertSessionHasErrors();
        $this->post('/contato', [])->assertSessionHasErrors();
    }

    public function test_guides_and_calendar_entries_are_really_changed_and_deleted(): void
    {
        $this->actingAs($this->staff());
        $data = ['title' => 'Guia', 'category' => ProductionGuideAdminController::CATEGORIES[0], 'body' => '<p>Texto.</p>', 'status' => 'draft'];
        $guide = ProductionGuide::query()->forceCreate([...$data, 'slug' => 'guia']);
        $this->get("/admin/production-guides/{$guide->id}/edit")->assertOk()->assertSee('Guia');
        $this->put("/admin/production-guides/{$guide->id}", [...$data, 'title' => 'Guia novo'])->assertSessionHasNoErrors();
        $this->assertSame('Guia novo', $guide->refresh()->title);
        $this->delete("/admin/production-guides/{$guide->id}")->assertRedirect();
        $this->assertModelMissing($guide);
        $this->delete('/admin/production-guides/999999')->assertNotFound();

        $entry = RuralCalendarEntry::query()->create(['activity' => 'Semeadura', 'category' => 'Agricultura', 'region' => 'Sul', 'state' => 'RS', 'starts_on' => '2026-10-01', 'ends_on' => '2026-11-01', 'source_name' => 'Fonte', 'source_url' => 'https://exemplo.test', 'verified_at' => '2026-10-01', 'is_published' => true]);
        $this->get("/admin/rural-calendar/{$entry->id}/edit")->assertOk()->assertSee('Semeadura');
        $this->delete("/admin/rural-calendar/{$entry->id}")->assertRedirect();
        $this->assertModelMissing($entry);
        $this->delete('/admin/rural-calendar/999999')->assertNotFound();
    }

    public function test_a_new_password_ends_the_other_sessions(): void
    {
        $user = $this->staff();
        $session = fn (string $id) => DB::table('sessions')->insert(['id' => $id, 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
        $session('outra');
        $this->post('/reset-password', ['token' => Password::createToken($user), 'email' => $user->email, 'password' => 'Nova-senha-2026!', 'password_confirmation' => 'Nova-senha-2026!'])->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('sessions', ['id' => 'outra']);

        $session('mais-uma');
        $this->actingAs($user->refresh())->put('/settings/password', ['current_password' => 'Nova-senha-2026!', 'password' => 'Outra-senha-2026!', 'password_confirmation' => 'Outra-senha-2026!'])->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('sessions', ['id' => 'mais-uma']);
    }

    public function test_resetting_a_password_does_not_tell_who_has_an_account_and_is_limited(): void
    {
        $user = $this->staff();
        $try = fn (string $email) => $this->from('/login')->post('/reset-password', ['token' => 'errado', 'email' => $email, 'password' => 'Nova-senha-2026!', 'password_confirmation' => 'Nova-senha-2026!']);
        $answer = trans(Password::INVALID_TOKEN);
        $try($user->email)->assertSessionHasErrors(['email' => $answer]);
        $try('ninguem@exemplo.test')->assertSessionHasErrors(['email' => $answer]);
        for ($i = 0; $i < 8; $i++) {
            $try('ninguem@exemplo.test');
        }
        $try('ninguem@exemplo.test')->assertStatus(429);
    }

    public function test_one_address_cannot_try_a_password_on_many_accounts(): void
    {
        for ($i = 0; $i < 30; $i++) {
            $this->post('/login', ['email' => "pessoa{$i}@exemplo.test", 'password' => 'x'])->assertSessionHasErrors();
        }
        $this->post('/login', ['email' => 'pessoa31@exemplo.test', 'password' => 'x'])->assertStatus(429);
    }

    public function test_every_answer_has_the_basic_protections(): void
    {
        foreach (['/', '/login', '/robots.txt', '/nao-existe'] as $path) {
            $this->get($path)->assertHeader('X-Content-Type-Options', 'nosniff')->assertHeader('X-Frame-Options', 'SAMEORIGIN')->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        }
    }

    public function test_lists_in_the_address_do_not_break_the_pages(): void
    {
        foreach (['/?q[]=1', '/?categoria[]=1', '/cadernos/historias?q[]=1&assunto[]=2', '/busca/sugestoes?q[]=1', '/agenda-regional?q[]=1', '/minha-regiao?state[]=RS', '/calendario-rural?uf[]=RS', '/nossa-terra?ferramenta[]=1', '/jogos/classificacao?modalidade[]=1'] as $path) {
            $this->assertLessThan(500, $this->get($path)->getStatusCode(), $path);
        }
    }

    public function test_a_photo_loses_the_place_where_it_was_taken_and_stays_upright(): void
    {
        $image = imagecreatetruecolor(40, 20);
        ob_start();
        imagejpeg($image);
        $jpeg = (string) ob_get_clean();
        // EXIF with orientation 6 (turned phone) and a text that stands for the position.
        $tiff = "MM\0*\0\0\0\x08".pack('n', 2).pack('nnNnn', 0x0112, 3, 1, 6, 0).pack('nnNN', 0x010E, 2, 12, 38).pack('N', 0)."GPS-30.03-51\0";
        $exif = "Exif\0\0".$tiff;
        $photo = substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($jpeg, 2);
        $this->assertStringContainsString('GPS-30', $photo);

        $clean = PhotoMetadata::strip($photo, 'image/jpeg');
        $this->assertStringNotContainsString('GPS-30', $clean);
        $this->assertStringNotContainsString('Exif', $clean);
        $this->assertSame([20, 40], array_slice((array) getimagesizefromstring($clean), 0, 2));
    }

    private function staff(): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => UserRole::Admin, 'is_active' => true, 'email_verified_at' => now()])->save();

        return $user->refresh();
    }

    public function test_account_emails_are_in_portuguese(): void
    {
        $user = User::factory()->create();
        foreach ([new ResetPassword('token'), new VerifyEmail] as $notification) {
            $html = (string) $notification->toMail($user)->render();
            foreach (['Hello', 'Regards', 'trouble', 'password reset', 'All rights', 'Please', 'If you'] as $english) {
                $this->assertStringNotContainsString($english, strip_tags($html));
            }
            $this->assertStringContainsString('Olá!', $html);
        }
    }

    public function test_the_headers_of_a_page_fit_in_the_default_of_nginx(): void
    {
        $this->withVite();
        foreach (['/', '/jogos/salao', '/login'] as $path) {
            $link = (string) $this->get($path)->assertOk()->headers->get('Link');
            $this->assertLessThanOrEqual(6, substr_count($link, 'rel='), $path);
        }
    }
}
