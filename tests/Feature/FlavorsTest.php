<?php

namespace Tests\Feature;

use App\Actions\Recipes\SaveRecipe;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Media;
use App\Models\Publication;
use App\Models\SitePage;
use App\Models\User;
use App\Services\EditorialImport\EditorialImporter;
use App\Support\ImageVariants;
use App\Support\Recipes\Flavors;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** DESG-21: Sabores da Terra, responsive pictures, the About page and the e-mail change. */
class FlavorsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    private function category(string $slug = 'cozinha-campeira'): Category
    {
        $root = Category::query()->firstOrCreate(['slug' => Flavors::ROOT], ['name' => 'Sabores da Terra']);

        return Category::query()->firstOrCreate(['slug' => $slug], ['name' => ucfirst(str_replace('-', ' ', $slug)), 'parent_id' => $root->id]);
    }

    /** @param array<string, mixed> $recipe */
    private function recipe(string $slug, array $recipe = [], array $attributes = []): Publication
    {
        $publication = Publication::query()->forceCreate([
            'user_id' => (User::query()->first() ?? User::factory()->create())->id, 'category_id' => $this->category()->id,
            'title' => ucfirst(str_replace('-', ' ', $slug)), 'slug' => $slug, 'excerpt' => 'Prato de panela.', 'body' => '<p>Contexto.</p>',
            'type' => Flavors::TYPE, 'status' => 'published', 'published_at' => now()->subDay(), 'rights_type' => 'own', 'rights_status' => 'approved', ...$attributes,
        ]);
        app(SaveRecipe::class)->handle($publication, [
            'prep_minutes' => 20, 'cook_minutes' => 40, 'yield_quantity' => 4, 'yield_unit' => 'porções', 'difficulty' => 'facil',
            'ingredients' => [['quantity' => 500, 'unit' => 'g', 'name' => 'charque'], ['quantity' => null, 'name' => 'sal', 'note' => 'a gosto', 'scalable' => true]],
            'steps' => ['Dessalgue o charque.', 'Refogue e junte o arroz.'], 'tips' => ['Use panela de ferro.', ''], ...$recipe,
        ]);

        return $publication;
    }

    private function editor(): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => UserRole::Editor, 'email_verified_at' => now()])->save();

        return $user->refresh();
    }

    public function test_the_area_waits_for_its_first_recipe_and_stays_out_of_menus_and_search_engines(): void
    {
        $this->recipe('rascunho', [], ['status' => 'draft', 'published_at' => null]);

        $this->get('/sabores-da-terra')->assertOk()->assertInertia(fn ($page) => $page->component('portal/flavors')->where('hasContent', false)->has('recipes.data', 0));
        // Always in the menu (DESG-21.1), with its own waiting page; the home shows no recipe yet.
        $this->get('/')->assertInertia(fn ($page) => $page->where('navigation.areas.flavors', true)->has('flavors.recipes', 0));
        $this->get('/sabores-da-terra/rascunho')->assertNotFound();
        $this->assertStringNotContainsString('sabores-da-terra', $this->get('/sitemap.xml')->getContent());
    }

    public function test_a_recipe_is_saved_in_order_and_the_total_is_never_invented(): void
    {
        $recipe = $this->recipe('carreteiro')->recipe()->with(['ingredients', 'steps'])->firstOrFail();

        $this->assertSame(60, $recipe->total_minutes);
        $this->assertSame(['charque', 'sal'], $recipe->ingredients->pluck('name')->all());
        $this->assertFalse($recipe->ingredients[1]->scalable, '"a gosto" never scales');
        $this->assertSame([1, 2], $recipe->steps->pluck('position')->all());
        $this->assertSame(['Use panela de ferro.'], $recipe->tips);

        $other = $this->recipe('sem-tempo', ['prep_minutes' => null, 'cook_minutes' => null])->recipe;
        $this->assertNull($other->total_minutes);
    }

    public function test_the_public_pages_list_filter_and_show_recipes(): void
    {
        $this->recipe('carreteiro', [], ['is_featured' => true]);
        $this->recipe('costela', ['prep_minutes' => 30, 'cook_minutes' => 300, 'difficulty' => 'dificil'], ['category_id' => $this->category('churrasco-e-carnes')->id]);

        $this->get('/sabores-da-terra')->assertOk()->assertInertia(fn ($page) => $page->where('hasContent', true)->has('featured', 1)->where('featured.0.slug', 'carreteiro')
            ->has('recipes.data', 1)->where('recipes.data.0.total_minutes', 330)->where('recipes.data.0.difficulty', 'Exige prática')->where('recipes.data.0.yield', '4 porções'));
        $this->get('/sabores-da-terra?tempo=ate-60')->assertInertia(fn ($page) => $page->has('recipes.data', 1)->where('recipes.data.0.slug', 'carreteiro'));
        $this->get('/sabores-da-terra?dificuldade=dificil')->assertInertia(fn ($page) => $page->has('recipes.data', 1)->where('recipes.data.0.slug', 'costela'));
        $this->get('/sabores-da-terra?q=costela&tempo=nao-existe&dificuldade[]=x')->assertOk()->assertInertia(fn ($page) => $page->has('recipes.data', 1)->where('filters', ['q' => 'costela']));
        $this->get('/sabores-da-terra/categoria/churrasco-e-carnes')->assertOk()->assertInertia(fn ($page) => $page->where('category.slug', 'churrasco-e-carnes')->has('recipes.data', 1));
        $this->get('/sabores-da-terra/categoria/doces-e-sobremesas')->assertNotFound();

        $this->get('/sabores-da-terra/carreteiro')->assertOk()->assertInertia(fn ($page) => $page->component('portal/recipe')
            ->where('recipe.ingredients.0.name', 'charque')->where('recipe.steps.1', 'Refogue e junte o arroz.')->where('recipe.difficulty_label', 'Fácil')
            ->where('related.0.slug', 'costela'));
        $this->get('/publicacao/carreteiro')->assertRedirect('/sabores-da-terra/carreteiro')->assertStatus(301);
        $this->get('/')->assertInertia(fn ($page) => $page->where('navigation.areas.flavors', true)->has('flavors.recipes', 2)->has('publications.data', 0));

        $sitemap = $this->get('/sitemap.xml')->getContent();
        $this->assertStringContainsString('/sabores-da-terra/carreteiro</loc>', $sitemap);
        $this->assertStringContainsString('/sabores-da-terra/categoria/churrasco-e-carnes</loc>', $sitemap);
        $this->assertStringNotContainsString('/publicacao/carreteiro', $sitemap);
    }

    public function test_the_panel_creates_edits_reorders_and_restores_recipes(): void
    {
        $editor = $this->editor();
        $category = $this->category();
        $data = ['title' => 'Feijão mexido', 'body' => '<p>Do dia seguinte.</p>', 'type' => 'receita', 'status' => 'draft', 'category_ids' => [$category->id]];

        $this->actingAs($editor)->post('/admin/publications', [...$data, 'recipe' => ['ingredients' => [], 'steps' => []]])->assertSessionHasErrors(['recipe.ingredients', 'recipe.steps']);
        $this->actingAs($editor)->post('/admin/publications', [...$data, 'recipe' => [
            'prep_minutes' => 10, 'cook_minutes' => 15, 'yield_quantity' => 4, 'yield_unit' => 'porções', 'difficulty' => 'facil',
            'ingredients' => [['name' => 'feijão cozido', 'quantity' => 2, 'unit' => 'xícara', 'scalable' => true], ['name' => 'farinha de mandioca', 'quantity' => 1, 'unit' => 'xícara', 'scalable' => true]],
            'steps' => ['Aqueça o feijão.', 'Junte a farinha aos poucos.'], 'tips' => ['', 'Sirva com ovo frito.'],
        ]])->assertSessionHasNoErrors();
        $publication = Publication::query()->where('slug', 'feijao-mexido')->firstOrFail();
        $this->assertSame(['feijão cozido', 'farinha de mandioca'], $publication->recipe->ingredients->pluck('name')->all());

        $this->actingAs($editor)->get("/admin/publications/{$publication->id}/edit")->assertInertia(fn ($page) => $page->where('recipe.ingredients.0.name', 'feijão cozido')->where('difficulties.facil', 'Fácil'));
        $this->actingAs($editor)->put("/admin/publications/{$publication->id}", [...$data, 'recipe' => [
            'ingredients' => [['name' => 'farinha de mandioca', 'quantity' => 1, 'unit' => 'xícara'], ['name' => 'feijão cozido', 'quantity' => 2, 'unit' => 'xícara']],
            'steps' => ['Torre a farinha.', 'Junte o feijão.', 'Acerte o sal.'],
        ]])->assertSessionHasNoErrors();
        $recipe = $publication->refresh()->recipe()->with(['ingredients', 'steps'])->firstOrFail();
        $this->assertSame(['farinha de mandioca', 'feijão cozido'], $recipe->ingredients->pluck('name')->all());
        $this->assertCount(3, $recipe->steps);

        $first = $publication->revisions()->oldest('created_at')->firstOrFail();
        $this->actingAs($editor)->post("/admin/publications/{$publication->id}/revisions/{$first->id}/restore")->assertSessionHasNoErrors();
        $this->assertSame(['feijão cozido', 'farinha de mandioca'], $publication->refresh()->recipe->ingredients()->pluck('name')->all());

        // Other kinds of text never carry recipe data.
        $this->actingAs($editor)->post('/admin/publications', ['title' => 'Um causo', 'body' => '<p>Texto.</p>', 'type' => 'causo', 'status' => 'draft', 'recipe' => ['steps' => ['x']]])->assertSessionHasNoErrors();
        $this->assertNull(Publication::query()->where('slug', 'um-causo')->firstOrFail()->recipe);
    }

    public function test_the_recipe_categories_are_subjects_of_the_panel_and_the_area_root_is_kept(): void
    {
        $editor = $this->editor();
        $root = Category::query()->create(['name' => 'Sabores da Terra', 'slug' => Flavors::ROOT]);
        $this->actingAs($editor)->post('/admin/categories', ['name' => 'Peixes de rio', 'parent_id' => $root->id])->assertSessionHasNoErrors();
        $this->actingAs($editor)->delete("/admin/categories/{$root->id}")->assertSessionHasErrors('category');
        $this->recipe('pintado', [], ['category_id' => Category::query()->where('slug', 'peixes-de-rio')->value('id')]);
        Cache::flush();

        $this->get('/sabores-da-terra')->assertInertia(fn ($page) => $page->where('categories', fn ($categories) => collect($categories)->firstWhere('slug', 'peixes-de-rio')['count'] === 1));
    }

    public function test_articles_of_the_area_are_listed_with_the_recipes_and_keep_their_page(): void
    {
        $this->recipe('carreteiro');
        $customs = $this->category('costumes-a-mesa');
        Publication::query()->forceCreate(['user_id' => User::query()->firstOrFail()->id, 'category_id' => $customs->id, 'title' => 'O almoço de domingo', 'slug' => 'o-almoco-de-domingo', 'body' => '<p>'.str_repeat('mesa ', 300).'</p>', 'type' => 'tradição', 'status' => 'published', 'published_at' => now()->subHour(), 'rights_type' => 'own', 'rights_status' => 'approved']);

        $this->get('/sabores-da-terra')->assertInertia(fn ($page) => $page->has('recipes.data', 2)->where('recipes.data.0.kind', 'artigo')->where('recipes.data.0.url', '/publicacao/o-almoco-de-domingo')->where('recipes.data.0.reading_minutes', 2)
            ->where('recipes.data.1.url', '/sabores-da-terra/carreteiro'));
        $this->get('/sabores-da-terra/categoria/costumes-a-mesa')->assertOk()->assertInertia(fn ($page) => $page->has('recipes.data', 1));
        $this->get('/sabores-da-terra?tempo=ate-60')->assertInertia(fn ($page) => $page->has('recipes.data', 1)->where('recipes.data.0.kind', 'receita'));
        $this->get('/publicacao/o-almoco-de-domingo')->assertOk()->assertInertia(fn ($page) => $page->where('flavors.slug', 'costumes-a-mesa'));
        $this->get('/')->assertInertia(fn ($page) => $page->has('flavors.recipes', 1));
    }

    public function test_recipes_have_their_own_ad_spaces_but_never_beside_alcohol(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['role' => UserRole::Admin, 'email_verified_at' => now()])->save();
        $this->recipe('carreteiro');
        $this->recipe('quentao', ['alcoholic' => true]);
        $this->actingAs($admin)->put('/admin/publicidade/previa', ['active' => true])->assertSessionHasNoErrors();

        $this->get('/sabores-da-terra/carreteiro')->assertInertia(fn ($page) => $page->has('ads.placements.recipe-after-content'));
        $this->get('/sabores-da-terra')->assertInertia(fn ($page) => $page->has('ads.placements.flavors-inline'));
        // In the preview, a page without ads keeps the preview bar and offers no space at all.
        $this->get('/sabores-da-terra/quentao')->assertInertia(fn ($page) => $page->where('ads.preview', true)->where('ads.placements', []));
    }

    public function test_the_recipes_arrive_as_drafts_once(): void
    {
        $importer = app(EditorialImporter::class);
        $importer->import(database_path('data/editorial'));
        $importer->import(database_path('data/editorial'), update: true);

        $items = json_decode((string) file_get_contents(database_path('data/editorial/sabores-da-terra.json')), true)['items'];
        $this->assertGreaterThanOrEqual(24, count($items));
        $recipes = Publication::query()->where('type', Flavors::TYPE)->with('recipe.ingredients')->get();
        $this->assertCount(count($items), $recipes);
        $this->assertTrue($recipes->every(fn (Publication $publication) => $publication->status === 'draft' && $publication->recipe !== null && $publication->recipe->ingredients->isNotEmpty()));
        $this->assertSame(9, Category::query()->where('parent_id', Category::query()->where('slug', Flavors::ROOT)->value('id'))->count());
    }

    public function test_public_pictures_get_smaller_copies_that_disappear_when_the_picture_goes_private(): void
    {
        Storage::fake('public');
        $image = imagecreatetruecolor(1600, 1000);
        ob_start();
        imagejpeg($image);
        Storage::disk('public')->put('media/foto.jpg', (string) ob_get_clean());
        $small = imagecreatetruecolor(600, 400);
        ob_start();
        imagejpeg($small);
        Storage::disk('public')->put('media/pequena.jpg', (string) ob_get_clean());
        $user = User::factory()->create();

        $media = Media::query()->forceCreate(['user_id' => $user->id, 'path' => 'media/foto.jpg', 'original_name' => 'foto.jpg', 'mime_type' => 'image/jpeg', 'size' => 1, 'width' => 1600, 'height' => 1000, 'is_public' => true]);
        $this->assertSame(['480', '768', '1280'], array_map('strval', array_keys($media->refresh()->variants)));
        Storage::disk('public')->assertExists('media/variantes/'.$media->id.'-768.webp');
        $this->assertSame(768, getimagesizefromstring((string) Storage::disk('public')->get('media/variantes/'.$media->id.'-768.webp'))[0]);
        $this->assertStringContainsString('/storage/media/foto.jpg 1600w', ImageVariants::srcset($media)['srcset']);

        $tiny = Media::query()->forceCreate(['user_id' => $user->id, 'path' => 'media/pequena.jpg', 'original_name' => 'pequena.jpg', 'mime_type' => 'image/jpeg', 'size' => 1, 'width' => 600, 'height' => 400, 'is_public' => true]);
        $this->assertSame(['480'], array_map('strval', array_keys($tiny->refresh()->variants)), 'never enlarged');

        $media->forceFill(['is_public' => false])->save();
        $this->assertNull($media->refresh()->variants);
        Storage::disk('public')->assertMissing('media/variantes/'.$media->id.'-480.webp');
        $this->assertNull(ImageVariants::srcset($media)['srcset']);
    }

    public function test_the_about_page_keeps_the_text_saved_in_the_panel(): void
    {
        $this->get('/sobre')->assertOk()->assertInertia(fn ($page) => $page->component('portal/about')->where('page.summary', 'A distância muda o endereço, mas não muda as raízes.')->where('areas.flavors', false));
        SitePage::query()->create(['slug' => 'sobre', 'title' => 'Quem somos', 'summary' => 'Resumo da equipe.', 'body' => '<p>Texto escrito no painel.</p>', 'status' => 'published']);
        $this->get('/sobre')->assertInertia(fn ($page) => $page->where('page.title', 'Quem somos')->where('page.body', '<p>Texto escrito no painel.</p>'));
    }

    public function test_changing_the_e_mail_asks_for_the_current_password(): void
    {
        $staff = $this->editor();
        $staff->forceFill(['password' => Hash::make('Senha-forte-1')])->save();
        $this->actingAs($staff)->patch('/settings/profile', ['name' => 'Outro nome', 'email' => $staff->email])->assertSessionHasNoErrors();
        $this->actingAs($staff)->patch('/settings/profile', ['name' => 'Outro nome', 'email' => 'novo@example.com'])->assertSessionHasErrors('current_password');
        $this->actingAs($staff)->patch('/settings/profile', ['name' => 'Outro nome', 'email' => 'novo@example.com', 'current_password' => 'errada'])->assertSessionHasErrors('current_password');
        $this->assertNotSame('novo@example.com', $staff->refresh()->email);
        $this->actingAs($staff)->patch('/settings/profile', ['name' => 'Outro nome', 'email' => 'novo@example.com', 'current_password' => 'Senha-forte-1'])->assertSessionHasNoErrors();
        $this->assertSame('novo@example.com', $staff->refresh()->email);

        $player = User::factory()->player()->create(['password' => Hash::make('Senha-forte-1')]);
        $player->forceFill(['email_verified_at' => now()])->save();
        $this->actingAs($player)->patch('/clube/conta', ['name' => 'Jogador', 'email' => 'outro@example.com'])->assertSessionHasErrors('current_password');
        $this->actingAs($player)->patch('/clube/conta', ['name' => 'Jogador', 'email' => 'outro@example.com', 'current_password' => 'Senha-forte-1'])->assertSessionHasNoErrors();
        $this->assertSame('outro@example.com', $player->refresh()->email);
    }
}
