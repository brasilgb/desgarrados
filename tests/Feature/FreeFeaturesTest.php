<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\PortalSetting;
use App\Support\FreeFeatures;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FreeFeaturesTest extends TestCase
{
    use RefreshDatabase;

    public function test_directories_are_public_and_carry_the_enabled_central_campeira_tools(): void
    {
        $this->get('/ferramentas')->assertOk()->assertInertia(fn ($page) => $page
            ->component('portal/feature-directory')
            ->where('area', 'ferramentas')
            ->has('regionalTools.enabled', 17));

        $this->get('/jogos')->assertOk()->assertInertia(fn ($page) => $page
            ->component('portal/feature-directory')
            ->where('area', 'jogos')
            ->missing('regionalTools'));
    }

    public function test_every_tool_and_game_has_its_own_page(): void
    {
        foreach (FreeFeatures::TOOLS as $slug) {
            $this->get("/ferramentas/{$slug}")->assertOk()->assertInertia(fn ($page) => $page->component('portal/feature')->where('area', 'ferramentas')->where('slug', $slug));
        }
        foreach (FreeFeatures::GAMES as $slug) {
            $this->get("/jogos/{$slug}")->assertOk()->assertInertia(fn ($page) => $page->component('portal/feature')->where('area', 'jogos')->where('slug', $slug));
        }
    }

    public function test_truco_gaucho_has_its_own_page_in_the_games_catalog_and_sitemap(): void
    {
        $this->get('/jogos/truco-gaucho')->assertOk()->assertInertia(fn ($page) => $page
            ->component('portal/feature')
            ->where('area', 'jogos')
            ->where('slug', 'truco-gaucho'));
        $this->get('/ferramentas/truco-gaucho')->assertNotFound();
        $base = rtrim((string) config('app.url'), '/');
        $this->assertStringContainsString("<loc>{$base}/jogos/truco-gaucho</loc>", $this->get('/sitemap.xml')->getContent());
    }

    public function test_unknown_slugs_and_mixed_areas_are_not_found(): void
    {
        $this->get('/ferramentas/nao-existe')->assertNotFound();
        $this->get('/jogos/calculadora-de-imc')->assertNotFound();
        $this->get('/ferramentas/jogo-da-velha')->assertNotFound();
        // Reused Central Campeira tools keep a single address.
        $this->get('/ferramentas/conversor-de-volume')->assertNotFound();
        $this->get('/nossa-terra/ferramentas/conversor-de-volume')->assertOk();
    }

    public function test_reused_tools_follow_the_admin_settings(): void
    {
        PortalSetting::query()->create(['key' => 'regional_tools_enabled', 'value' => json_encode(['fuel'])]);
        PortalSetting::query()->create(['key' => 'regional_tools_titles', 'value' => json_encode(['fuel' => 'Diesel da lavoura'])]);

        $this->get('/ferramentas')->assertOk()->assertInertia(fn ($page) => $page
            ->where('regionalTools.enabled', ['fuel'])
            ->where('regionalTools.titles.fuel', 'Diesel da lavoura'));
    }

    public function test_sitemap_lists_the_directories_and_every_feature_page(): void
    {
        $xml = $this->get('/sitemap.xml')->assertOk()->getContent();
        $base = rtrim((string) config('app.url'), '/');

        foreach (FreeFeatures::paths() as $path) {
            $this->assertStringContainsString("<loc>{$base}{$path}</loc>", $xml);
        }
        $this->assertStringNotContainsString("{$base}/ferramentas/conversor-de-volume<", $xml);
    }
}
