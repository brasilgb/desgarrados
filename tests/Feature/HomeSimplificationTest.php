<?php

namespace Tests\Feature;

use App\Models\Publication;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** DESG-21.1: the home page is a door to the areas, not a list of the archive. */
class HomeSimplificationTest extends TestCase
{
    use RefreshDatabase;

    private function stories(int $count, array $attributes = []): void
    {
        $author = User::query()->first() ?? User::factory()->create();
        for ($index = 1; $index <= $count; $index++) {
            Publication::query()->forceCreate(['user_id' => $author->id, 'title' => "História {$index}", 'slug' => "historia-{$index}-".uniqid(), 'excerpt' => 'Resumo.', 'body' => '<p>Texto.</p>', 'type' => 'historia', 'status' => 'published', 'published_at' => now()->subMinutes($index), 'rights_type' => 'own', 'rights_status' => 'approved', ...$attributes]);
        }
    }

    public function test_the_home_shows_four_stories_chosen_first_and_no_pages(): void
    {
        $this->stories(10);
        $this->stories(1, ['title' => 'Escolhida', 'is_featured' => true, 'published_at' => now()->subYear()]);
        $this->stories(1, ['title' => 'Receita', 'type' => 'receita']);

        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page->component('portal/home')
            ->has('publications.data', 4)->where('publications.data.0.title', 'Escolhida')->where('publications.links', [])
            ->where('publications.data', fn ($items) => collect($items)->doesntContain(fn ($item) => $item['type'] === 'receita'))
            ->missing('photographicMemories')->missing('featured'));
        // An old address with ?page= still opens the same home page, without pages.
        $this->get('/?page=3')->assertOk()->assertInertia(fn (Assert $page) => $page->has('publications.data', 4)->where('publications.links', []));
    }

    public function test_a_search_from_the_home_keeps_its_pages(): void
    {
        $this->stories(9);
        $this->get('/?q=Hist%C3%B3ria')->assertOk()->assertInertia(fn (Assert $page) => $page->has('publications.data', 7)->where('publications.links', fn ($links) => count($links) > 3));
        $this->get('/?q=Hist%C3%B3ria&page=2')->assertOk()->assertInertia(fn (Assert $page) => $page->has('publications.data', 2));
    }

    public function test_the_home_asks_the_same_number_of_queries_with_a_small_or_a_large_archive(): void
    {
        $count = function (): int {
            Cache::flush();
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->get('/')->assertOk();

            return count(DB::getQueryLog());
        };
        $this->stories(2);
        $few = $count();
        $this->stories(40);
        $this->assertSame($few, $count());
    }

    public function test_sabores_da_terra_answers_even_when_empty_and_drafts_stay_drafts(): void
    {
        $this->stories(1, ['title' => 'Rascunho de receita', 'type' => 'receita', 'status' => 'draft', 'published_at' => null]);

        $this->get('/sabores-da-terra')->assertOk()->assertInertia(fn (Assert $page) => $page->where('hasContent', false));
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('navigation.areas.flavors', true)->has('flavors.recipes', 0));
        $this->assertSame(0, Publication::query()->where('type', 'receita')->where('status', 'published')->count());
    }
}
