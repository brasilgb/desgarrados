<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\PortalSetting;
use App\Models\Saying;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PortalOptionalAreasTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_home_page_is_a_short_fixed_choice_and_sayings_live_in_their_page(): void
    {
        Saying::create(['phrase' => 'De grão em grão, a galinha enche o papo.', 'meaning' => 'Paciência.', 'status' => 'published']);
        Saying::create(['phrase' => 'Rascunho que não aparece.', 'meaning' => 'Rascunho.', 'status' => 'draft']);
        Category::create(['name' => 'Campo', 'slug' => 'campo']);
        PortalSetting::create(['key' => 'show_sayings', 'value' => '1']);

        // DESG-21.1: sayings, collections and subjects are not on the home page, whatever the old settings say.
        $this->get('/')->assertInertia(fn (Assert $page) => $page->missing('saying')->missing('collections')->missing('categories')->where('publications.links', []));
        $this->get('/ditados')->assertOk()->assertInertia(fn (Assert $page) => $page->has('sayings', 1));
    }

    public function test_sayings_page_is_reachable_from_the_main_menu(): void
    {
        $this->assertStringContainsString("{ href: '/ditados', label: 'Ditados e expressões', icon: Quote }", File::get(resource_path('js/lib/public-navigation.ts')));
        $this->assertStringContainsString("currentUrl === '/ditados'", File::get(resource_path('js/layouts/public-layout.tsx')));
    }
}
