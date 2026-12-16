<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AdminAuditLog;
use App\Models\Media;
use App\Models\PortalSetting;
use App\Models\Publication;
use App\Models\StorySubmission;
use App\Models\User;
use App\Support\Ads\AdPlacements;
use App\Support\Ads\AdSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdvertisingTest extends TestCase
{
    use RefreshDatabase;

    private const PUBLISHER = 'pub-1234567890123456';

    public function test_advertising_is_off_by_default_and_its_settings_are_not_shared(): void
    {
        $this->configure(enabled: true);
        foreach (['/', '/jogos', '/ferramentas', '/jogos/jogo-da-velha', '/agenda-regional'] as $path) {
            $response = $this->get($path)->assertOk()->assertInertia(fn (Assert $page) => $page->where('ads', null)
                ->missing('portalSettings.'.AdSettings::ENABLED)->missing('portalSettings.'.AdSettings::PUBLISHER)->missing('portalSettings.'.AdSettings::PLACEMENTS));
            $this->assertStringNotContainsString('googlesyndication', (string) $response->getContent());
        }
        $this->get('/ads.txt')->assertNotFound();
    }

    public function test_real_ads_need_every_requirement_and_the_consent_of_the_visitor(): void
    {
        $this->configure(enabled: true);
        $this->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads', null));

        $this->app->instance('env', 'production');
        $this->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads.consent', null)->where('ads.placements', []));
        $this->withUnencryptedCookie(AdSettings::CONSENT_COOKIE, 'denied')->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads.consent', 'denied')->where('ads.placements', []));
        $this->withUnencryptedCookie(AdSettings::CONSENT_COOKIE, 'qualquer')->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads.consent', null)->where('ads.placements', []));
        $this->withUnencryptedCookie(AdSettings::CONSENT_COOKIE, 'granted')->get('/ferramentas')->assertInertia(fn (Assert $page) => $page
            ->where('ads.client', 'ca-'.self::PUBLISHER)->where('ads.preview', false)->where('ads.placements', ['tools-directory' => '1234567890']));

        config(['legal.ads_approved' => false]);
        $this->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads', null));
        config(['legal.ads_approved' => true]);
        $this->configure(enabled: false);
        $this->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads', null));
    }

    public function test_europe_and_unknown_countries_never_receive_ads(): void
    {
        $this->configure(enabled: true);
        $this->app->instance('env', 'production');
        $this->withUnencryptedCookie(AdSettings::CONSENT_COOKIE, 'granted');
        $page = fn (string $country) => $this->withHeader('X-Visitor-Country', $country)->get('/ferramentas')->assertOk();

        foreach (['BR', 'br', 'UY', 'AR', 'US'] as $country) {
            $page($country)->assertInertia(fn (Assert $page) => $page->where('ads.placements', ['tools-directory' => '1234567890']));
        }
        // Not even the question about ads is asked.
        foreach (['PT', 'pt', 'DE', 'IS', 'NO', 'LI', 'GB', 'CH', 'RS', 'EU', 'XX', 'T1', '', 'Brasil', 'BR, PT'] as $country) {
            $page($country)->assertInertia(fn (Assert $page) => $page->where('ads', null));
        }

        $this->flushHeaders();
        $this->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads', null));
        config(['ads.country_header' => '']);
        $this->withHeader('X-Visitor-Country', 'BR')->get('/ferramentas')->assertInertia(fn (Assert $page) => $page->where('ads', null));
    }

    public function test_games_have_no_place_for_ads(): void
    {
        foreach (AdPlacements::ALL as $id => $placement) {
            $this->assertStringNotContainsString('/jogos', $placement['pages'].$placement['example'], $id);
            $this->assertStringStartsNotWith('game', $id);
        }
    }

    public function test_contributions_of_the_community_never_receive_ads(): void
    {
        $admin = $this->user(UserRole::Admin);
        $article = fn (string $slug, array $values = []): Publication => Publication::create([
            'user_id' => $admin->id, 'title' => $slug, 'slug' => $slug, 'body' => '<p>Texto.</p>', 'type' => 'historia', 'status' => 'published', 'published_at' => now()->subDay(),
            'rights_type' => 'own', 'rights_status' => 'approved', ...$values,
        ]);
        $photo = Media::create(['user_id' => $admin->id, 'path' => 'editorial/foto-enviada.jpg', 'original_name' => 'foto.jpg', 'mime_type' => 'image/jpeg', 'size' => 1, 'rights_type' => 'contribution', 'rights_status' => 'approved', 'rights_author' => 'Pessoa', 'rights_evidence' => 'Contribuição nº 1', 'rights_checked_at' => now()->toDateString()]);
        $article('da-redacao');
        $article('relato-enviado', ['rights_type' => 'contribution', 'rights_author' => 'Pessoa', 'rights_evidence' => 'Contribuição nº 1', 'rights_checked_at' => now()->toDateString()]);
        $article('capa-enviada', ['cover_path' => $photo->path]);
        $article('foto-no-texto', ['body' => '<p>Texto.</p><img src="/storage/editorial/foto-enviada.jpg">']);
        // The panel may have reclassified the text: the link with the submission still counts.
        $reclassified = $article('relato-reclassificado');
        (new StorySubmission)->forceFill(['title' => 'Relato', 'story' => 'Texto', 'rights_confirmed' => true, 'publication_consent' => true, 'status' => 'approved', 'publication_id' => $reclassified->id])->save();

        $contributions = ['relato-enviado', 'capa-enviada', 'foto-no-texto', 'relato-reclassificado'];
        $this->configure(enabled: true);
        $this->app->instance('env', 'production');
        $this->withUnencryptedCookie(AdSettings::CONSENT_COOKIE, 'granted');
        $this->get('/publicacao/da-redacao')->assertOk()->assertInertia(fn (Assert $page) => $page->where('ads.placements', ['tools-directory' => '1234567890']));
        foreach ($contributions as $slug) {
            $this->get("/publicacao/{$slug}")->assertOk()->assertInertia(fn (Assert $page) => $page->where('ads.placements', []));
        }

        $this->app->instance('env', 'testing');
        $this->actingAs($admin)->put('/admin/publicidade/previa', ['active' => true])->assertSessionHasNoErrors();
        foreach ($contributions as $slug) {
            $this->get("/publicacao/{$slug}")->assertInertia(fn (Assert $page) => $page->where('ads.preview', true)->where('ads.placements', []));
        }
    }

    public function test_ads_txt_has_only_the_configured_publisher_in_production(): void
    {
        $this->configure(enabled: true);
        $this->app->instance('env', 'production');
        $response = $this->get('/ads.txt')->assertOk();
        $this->assertSame('google.com, '.self::PUBLISHER.", DIRECT, f08c47fec0942fa0\n", $response->getContent());
        $this->assertStringStartsWith('text/plain', (string) $response->headers->get('Content-Type'));
        $this->configure(enabled: false);
        $this->get('/ads.txt')->assertNotFound();
    }

    public function test_only_administrators_configure_it(): void
    {
        $this->get('/admin/publicidade')->assertRedirect('/login');
        foreach (['edit' => 'get', 'update' => 'put', 'preview' => 'put'] as $route => $method) {
            $this->actingAs($this->user(UserRole::Editor))->{$method}(route("admin.ads.{$route}"))->assertForbidden();
        }
        $this->actingAs($this->user(UserRole::Admin))->get('/admin/publicidade')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('admin/ads/index')->where('settings.enabled', false)->has('placements', count(AdPlacements::ALL))->where('preview', false));
    }

    public function test_settings_are_saved_and_audited(): void
    {
        $admin = $this->user(UserRole::Admin);
        $this->actingAs($admin)->put('/admin/publicidade', $this->payload(['publisher_id' => 'ca-'.self::PUBLISHER, 'enabled' => true], ['home-inline' => ['enabled' => true, 'slot' => '1234567890']]))->assertSessionHasNoErrors();

        $settings = app(AdSettings::class)->settings();
        $this->assertSame([true, self::PUBLISHER], [$settings['enabled'], $settings['publisher_id']]);
        $this->assertSame(['enabled' => true, 'slot' => '1234567890'], $settings['placements']['home-inline']);
        $this->assertSame(['enabled' => false, 'slot' => ''], $settings['placements']['article-inline']);
        $this->assertSame([['ads.updated', ['changed' => ['publisher_id', 'home-inline']]], ['ads.enabled', null]], AdminAuditLog::query()->orderBy('id')->get()->map(fn (AdminAuditLog $log): array => [$log->action, $log->properties])->all());
    }

    public function test_code_and_invalid_identifiers_are_refused(): void
    {
        $this->actingAs($this->user(UserRole::Admin));
        $script = '<script>alert(1)</script>';
        $this->put('/admin/publicidade', $this->payload(['publisher_id' => $script]))->assertSessionHasErrors('publisher_id');
        $this->put('/admin/publicidade', $this->payload(['publisher_id' => self::PUBLISHER."\n"], ['home-inline' => ['enabled' => true, 'slot' => "1234567890\"{$script}"]]))->assertSessionHasErrors('placements.home-inline.slot');
        $this->put('/admin/publicidade', $this->payload([], ['home-inline' => ['enabled' => true, 'slot' => '']]))->assertSessionHasErrors('placements.home-inline.slot');
        $this->put('/admin/publicidade', $this->payload([], ['dentro-da-mesa' => ['enabled' => true, 'slot' => '1234567890']]))->assertSessionHasErrors('placements');
        $this->put('/admin/publicidade', $this->payload(['enabled' => true]))->assertSessionHasErrors('enabled');
        $this->assertSame(0, PortalSetting::query()->whereKey(AdSettings::KEYS)->count());
    }

    public function test_the_preview_is_only_for_the_administrator_who_turned_it_on(): void
    {
        $admin = $this->user(UserRole::Admin);
        $this->actingAs($admin)->put('/admin/publicidade/previa', ['active' => true])->assertSessionHasNoErrors();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('ads.preview', true)->where('ads.client', null)->has('ads.placements', count(AdPlacements::ALL)));
        $this->actingAs($this->user(UserRole::Editor))->get('/')->assertInertia(fn (Assert $page) => $page->where('ads', null));
        $this->actingAs($admin)->put('/admin/publicidade/previa', ['active' => false]);
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('ads', null));
    }

    private function configure(bool $enabled): void
    {
        config(['ads.country_header' => 'X-Visitor-Country']);
        $this->withHeader('X-Visitor-Country', 'BR');
        $settings = app(AdSettings::class)->settings();
        $settings['placements']['tools-directory'] = ['enabled' => true, 'slot' => '1234567890'];
        $settings['placements']['home-inline'] = ['enabled' => false, 'slot' => '1234567891'];
        app(AdSettings::class)->save(['enabled' => $enabled, 'publisher_id' => self::PUBLISHER, 'placements' => $settings['placements']]);
    }

    /**
     * @param  array<string, mixed>  $values
     * @param  array<string, array{enabled: bool, slot: string}>  $placements
     * @return array<string, mixed>
     */
    private function payload(array $values = [], array $placements = []): array
    {
        return [...['enabled' => false, 'publisher_id' => '', 'placements' => [...array_fill_keys(AdPlacements::ids(), ['enabled' => false, 'slot' => '']), ...$placements]], ...$values];
    }

    private function user(UserRole $role): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role, 'is_active' => true, 'email_verified_at' => now()])->save();

        return $user->refresh();
    }
}
