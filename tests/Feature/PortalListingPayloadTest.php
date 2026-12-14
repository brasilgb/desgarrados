<?php

namespace Tests\Feature;

use App\Models\Publication;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Listings send card data only: the full body and editorial bookkeeping stay on the publication page. */
class PortalListingPayloadTest extends TestCase
{
    use RefreshDatabase;

    private const HEAVY_FIELDS = ['body', 'source_references', 'lock_version', 'status', 'seo_title', 'seo_description'];

    public function test_home_notebook_and_related_cards_do_not_ship_the_body(): void
    {
        $user = User::factory()->create(['name' => 'Autora']);
        foreach (['primeiro' => 2, 'segundo' => 1] as $slug => $daysAgo) {
            Publication::create(['user_id' => $user->id, 'title' => "Causo $slug", 'slug' => "causo-$slug", 'excerpt' => 'Resumo', 'body' => str_repeat('<p>Texto longo.</p>', 200), 'type' => 'causo', 'origin_city' => 'Bagé', 'origin_state' => 'RS', 'status' => 'published', 'published_at' => now()->subDays($daysAgo)]);
        }

        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('publications.data.0.title', 'Causo segundo')
            ->where('publications.data.0.author.name', 'Autora')
            ->missing('publications.data.0.body')
            ->missing('featured.body'));

        $this->get('/cadernos/causos')->assertOk()->assertInertia(function (Assert $page): void {
            $page->where('publications.data.0.origin_city', 'Bagé');
            foreach (self::HEAVY_FIELDS as $field) {
                $page->missing("publications.data.0.$field");
            }
        });

        $this->get('/publicacao/causo-primeiro')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('publication.body', str_repeat('<p>Texto longo.</p>', 200))
            ->where('related.0.slug', 'causo-segundo')
            ->missing('related.0.body'));
    }
}
