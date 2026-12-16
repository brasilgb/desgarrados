<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Media;
use App\Models\Publication;
use App\Models\RegionalEvent;
use App\Models\User;
use App\Services\EditorialImport\EditorialImporter;
use App\Support\CulturalRegion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

/** DESG-20: the Cultura Regional area, built on the subjects and publications of the panel. */
class CulturalRegionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    private function section(string $slug): Category
    {
        return Category::query()->firstOrCreate(['slug' => $slug], ['name' => CulturalRegion::SECTIONS[$slug]['title']]);
    }

    /** @param array<string, mixed> $attributes */
    private function publication(string $slug, ?Category $category, array $attributes = []): Publication
    {
        $author = User::query()->first() ?? User::factory()->create();

        return Publication::query()->forceCreate([
            'user_id' => $author->id, 'category_id' => $category?->id, 'title' => ucfirst(str_replace('-', ' ', $slug)), 'slug' => $slug,
            'excerpt' => 'Resumo.', 'body' => '<p>'.str_repeat('palavra ', 450).'</p>', 'type' => 'causo', 'status' => 'published', 'published_at' => now()->subDay(),
            'rights_type' => 'own', 'rights_status' => 'approved', ...$attributes,
        ]);
    }

    private function editor(): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => UserRole::Editor, 'email_verified_at' => now()])->save();

        return $user->refresh();
    }

    public function test_the_area_exists_even_before_it_has_texts_and_stays_out_of_search_engines(): void
    {
        $this->get('/cultura-regional')->assertOk()->assertInertia(fn ($page) => $page->component('portal/cultural-region')
            ->where('hasContent', false)->has('sections', 7)->where('sections.0.count', 0)->has('publications.data', 0));
        $this->get('/')->assertInertia(fn ($page) => $page->where('navigation.culture', [])->where('navigation.areas.flavors', true));
        $this->get('/cultura-regional/lendas-e-folclore')->assertNotFound();
        $this->get('/cultura-regional/nao-existe')->assertNotFound();
        $this->assertStringNotContainsString('/cultura-regional', $this->get('/sitemap.xml')->getContent());
    }

    public function test_a_section_gathers_its_subject_the_subjects_under_it_and_secondary_subjects(): void
    {
        $legends = $this->section('lendas-e-folclore');
        $child = Category::query()->create(['name' => 'Lendas e assombrações', 'slug' => 'lendas-e-assombracoes', 'parent_id' => $legends->id]);
        $other = Category::query()->create(['name' => 'Vida campeira', 'slug' => 'vida-campeira']);
        $this->publication('boitata', $legends, ['narrative' => 'folklore', 'is_featured' => true]);
        $this->publication('negrinho', $child);
        $this->publication('salamanca', $other)->categories()->sync([$child->id]);
        $this->publication('rascunho', $legends, ['status' => 'draft', 'published_at' => null]);
        $this->publication('fora', $other);

        $this->assertSame(3, CulturalRegion::counts()['lendas-e-folclore']);
        $this->get('/cultura-regional/lendas-e-folclore')->assertOk()->assertInertia(fn ($page) => $page
            ->where('section.slug', 'lendas-e-folclore')->has('publications.data', 3)->where('publications.data.0.slug', 'boitata')
            ->where('publications.data.0.narrative', 'Lenda e folclore')->where('publications.data.0.reading_minutes', 3)
            ->where('publications.data.0.section.title', 'Lendas e folclore'));
        $this->get('/cultura-regional')->assertInertia(fn ($page) => $page->where('hasContent', true)->has('featured', 1)
            ->where('featured.0.slug', 'boitata')->has('publications.data', 3));
        $this->get('/')->assertInertia(fn ($page) => $page->where('navigation.culture.0.href', '/cultura-regional/lendas-e-folclore')->has('navigation.culture', 1));
        $sitemap = $this->get('/sitemap.xml')->getContent();
        $this->assertStringContainsString('/cultura-regional</loc>', $sitemap);
        $this->assertStringContainsString('/cultura-regional/lendas-e-folclore</loc>', $sitemap);
    }

    public function test_search_and_the_kind_of_text_filter_the_list(): void
    {
        $mysteries = $this->section('assombracoes-e-misterios');
        $this->publication('a-luz-da-estrada', $mysteries, ['narrative' => 'fiction', 'title' => 'A luz da estrada velha']);
        $this->publication('luzes-do-banhado', $mysteries, ['narrative' => 'popular_account', 'title' => 'As luzes do banhado']);

        $this->get('/cultura-regional?q=banhado')->assertInertia(fn ($page) => $page->has('publications.data', 1)->where('publications.data.0.slug', 'luzes-do-banhado')->has('featured', 0));
        $this->get('/cultura-regional/assombracoes-e-misterios?natureza=fiction')->assertInertia(fn ($page) => $page->has('publications.data', 1)->where('filters.natureza', 'fiction'));
        $this->get('/cultura-regional?natureza=inventada&q[]=x')->assertOk()->assertInertia(fn ($page) => $page->has('publications.data', 2)->where('filters', []));
    }

    public function test_the_article_tells_its_section_what_kind_of_text_it_is_and_related_texts_of_the_section(): void
    {
        $tales = $this->section('causos-de-galpao');
        $this->publication('o-tordilho', $tales, ['narrative' => 'fiction']);
        $this->publication('a-carreira', $tales);

        $this->get('/publicacao/o-tordilho')->assertOk()->assertInertia(fn ($page) => $page
            ->where('culture.section.href', '/cultura-regional/causos-de-galpao')
            ->where('culture.narrative.label', 'Ficção')->where('publication.reading_minutes', 3)
            ->where('related.0.slug', 'a-carreira'));
    }

    public function test_the_reading_time_follows_the_text(): void
    {
        $this->assertSame(1, Publication::readingMinutes('<p>Curto.</p>'));
        $this->assertSame(3, Publication::readingMinutes('<p>'.str_repeat('palavra ', 401).'</p>'));
        $publication = $this->publication('texto', null);
        $publication->update(['body' => '<p>'.str_repeat('outra ', 900).'</p>']);
        $this->assertSame(5, $publication->refresh()->reading_minutes);
    }

    public function test_the_panel_places_subjects_under_sections_and_keeps_the_sections(): void
    {
        $editor = $this->editor();
        $customs = $this->section('costumes-gauchos');
        $mate = Category::query()->create(['name' => 'Mate', 'slug' => 'mate']);

        $this->actingAs($editor)->patch("/admin/categories/{$mate->id}", ['parent_id' => $customs->id])->assertSessionHasNoErrors();
        $this->assertSame($customs->id, $mate->refresh()->parent_id);
        $this->actingAs($editor)->patch("/admin/categories/{$customs->id}", ['parent_id' => $mate->id])->assertSessionHasErrors('parent_id');
        $this->actingAs($editor)->patch("/admin/categories/{$mate->id}", ['parent_id' => $mate->id])->assertSessionHasErrors('parent_id');
        $this->actingAs($editor)->delete("/admin/categories/{$customs->id}")->assertSessionHasErrors('category');
        $this->assertModelExists($customs);
        $this->actingAs($editor)->post('/admin/categories', ['name' => 'Chimarrão', 'parent_id' => $customs->id])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('categories', ['slug' => 'chimarrao', 'parent_id' => $customs->id]);
    }

    public function test_the_panel_records_the_kind_of_text(): void
    {
        $editor = $this->editor();
        $data = ['title' => 'A porteira', 'body' => '<p>Texto.</p>', 'type' => 'causo', 'status' => 'draft'];

        $this->actingAs($editor)->post('/admin/publications', [...$data, 'narrative' => 'inventada'])->assertSessionHasErrors('narrative');
        $this->actingAs($editor)->post('/admin/publications', [...$data, 'narrative' => 'fiction'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('publications', ['title' => 'A porteira', 'narrative' => 'fiction']);
        $this->actingAs($editor)->get('/admin/publications/create')->assertInertia(fn ($page) => $page->where('narratives.folklore.label', 'Lenda e folclore'));
    }

    public function test_a_picture_made_by_ai_is_marked_for_the_reader(): void
    {
        $media = Media::query()->forceCreate(['user_id' => User::factory()->create()->id, 'path' => 'media/ilustracao.webp', 'original_name' => 'ilustracao.webp', 'mime_type' => 'image/webp', 'size' => 10, 'width' => 1200, 'height' => 750, 'is_public' => true, 'ai_generated' => true, 'rights_type' => 'own', 'rights_status' => 'approved']);
        $this->publication('ilustrado', $this->section('contos-fantasticos'), ['cover_path' => $media->path]);

        $this->get('/publicacao/ilustrado')->assertInertia(fn ($page) => $page->where('publication.cover_media.ai_generated', true));
        $this->get('/cultura-regional/contos-fantasticos')->assertInertia(fn ($page) => $page->where('publications.data.0.cover.ai', true)->where('publications.data.0.cover.width', 1200));
    }

    public function test_the_agenda_is_always_a_main_area(): void
    {
        // DESG-22: reachable from the menu even when empty.
        $this->get('/')->assertInertia(fn ($page) => $page->where('navigation.areas.agenda', true));
        RegionalEvent::query()->forceCreate(['name' => 'Rodeio', 'slug' => 'rodeio', 'category' => 'Rodeio', 'municipality' => 'Vacaria', 'state' => 'RS', 'starts_on' => now()->addWeek()->toDateString(), 'status' => 'published', 'source_name' => 'Prefeitura', 'source_url' => 'https://example.com', 'verified_at' => now()->toDateString()]);
        Cache::flush();
        $this->get('/')->assertInertia(fn ($page) => $page->where('navigation.areas.agenda', true));
    }

    public function test_the_new_texts_arrive_as_drafts_once_and_the_sections_get_their_subjects(): void
    {
        $importer = app(EditorialImporter::class);
        $importer->import(database_path('data/editorial'));
        $importer->import(database_path('data/editorial'), update: true);

        $new = json_decode((string) file_get_contents(database_path('data/editorial/cultura-regional.json')), true)['items'];
        $this->assertGreaterThanOrEqual(20, count($new));
        $slugs = array_column($new, 'slug');
        $this->assertSame(count($slugs), Publication::query()->whereIn('slug', $slugs)->count());
        $this->assertSame(0, Publication::query()->whereIn('slug', $slugs)->where('status', '!=', 'draft')->count());
        $this->assertSame(0, Publication::query()->whereIn('slug', $slugs)->whereNull('narrative')->count());
        foreach (array_keys(CulturalRegion::SECTIONS) as $section) {
            $this->assertTrue(Publication::query()->whereIn('slug', $slugs)->whereHas('categories', fn ($category) => $category->where('slug', $section))->exists(), $section);
        }
        $this->assertSame(Category::query()->where('slug', 'lendas-e-folclore')->value('id'), Category::query()->where('slug', 'lendas-e-assombracoes')->value('parent_id'));

        // A subject without a place gets one again; a place chosen in the panel is kept.
        Category::query()->where('slug', 'vida-campeira')->update(['parent_id' => null]);
        $importer->import(database_path('data/editorial'), update: true);
        $this->assertNotNull(Category::query()->where('slug', 'vida-campeira')->value('parent_id'));
        Category::query()->where('slug', 'vida-campeira')->update(['parent_id' => Category::query()->where('slug', 'historias-e-tradicoes')->value('id')]);
        $importer->import(database_path('data/editorial'), update: true);
        $this->assertSame(Category::query()->where('slug', 'historias-e-tradicoes')->value('id'), Category::query()->where('slug', 'vida-campeira')->value('parent_id'));
    }
}
