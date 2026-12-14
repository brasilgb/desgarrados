<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SsrRenderingTest extends TestCase
{
    use RefreshDatabase;

    private const RENDER_URL = 'http://127.0.0.1:13714/render';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'inertia.ssr.enabled' => true,
            'inertia.ssr.url' => 'http://127.0.0.1:13714',
            // The bundle is a build artifact; the gateway is faked, so its presence does not matter here.
            'inertia.ssr.ensure_bundle_exists' => false,
        ]);
    }

    public function test_server_rendered_head_and_body_are_sent_in_the_initial_html(): void
    {
        Http::fake([self::RENDER_URL => Http::response([
            'head' => ['<title data-inertia="">Nossa Terra | Desgarrados</title>', '<link rel="canonical" href="https://desgarrados.com.br/nossa-terra" data-inertia="canonical">'],
            'body' => '<div id="app" data-page="{}"><main><h1>Central Campeira</h1></main></div>',
        ])]);

        $html = $this->get('/nossa-terra')->assertOk()->getContent();

        $this->assertStringContainsString('<h1>Central Campeira</h1>', $html);
        $this->assertStringContainsString('rel="canonical" href="https://desgarrados.com.br/nossa-terra"', $html);
        // The Blade fallback title is replaced by the SSR head, never duplicated.
        $this->assertSame(1, substr_count($html, '<title'));
        Http::assertSent(fn (Request $request) => $request->url() === self::RENDER_URL && $request['component'] === 'portal/nossa-terra');
    }

    public function test_page_falls_back_to_client_rendering_when_the_ssr_process_is_down(): void
    {
        Http::fake([self::RENDER_URL => fn () => throw new ConnectionException('Connection refused')]);

        $html = $this->get('/nossa-terra')->assertOk()->getContent();

        $this->assertStringContainsString('<div id="app"', $html);
        // The page data still ships with the HTML, so the browser renders the page on its own.
        $this->assertStringContainsString('<script data-page="app" type="application/json">{"component":"portal\\/nossa-terra"', $html);
        $this->assertSame(1, substr_count($html, '<title'));
        $this->assertStringContainsString('<title>Desgarrados</title>', $html);
    }

    public function test_page_falls_back_when_the_ssr_process_returns_an_error(): void
    {
        Http::fake([self::RENDER_URL => Http::response(['error' => 'window is not defined', 'type' => 'browser-api'], 500)]);

        $this->get('/nossa-terra')->assertOk()->assertSee('<div id="app"', false);
    }

    public function test_private_areas_are_never_sent_to_the_ssr_process(): void
    {
        Http::fake();
        $admin = User::factory()->create();
        $admin->forceFill(['role' => UserRole::Admin, 'is_active' => true, 'email_verified_at' => now()])->save();

        $this->get('/login')->assertOk();
        $this->actingAs($admin)->get('/admin')->assertOk();
        $this->actingAs($admin)->get('/settings/profile')->assertOk();

        Http::assertNothingSent();
    }
}
