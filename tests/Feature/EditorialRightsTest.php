<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Media;
use App\Models\Publication;
use App\Models\Saying;
use App\Models\StorySubmission;
use App\Models\User;
use App\Services\EditorialImport\EditorialImporter;
use App\Support\Rights\RightsNotCleared;
use App\Support\Rights\RightsPolicy;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EditorialRightsTest extends TestCase
{
    use RefreshDatabase;

    private const PROOF = ['rights_type' => 'public_domain', 'rights_status' => 'approved', 'rights_author' => 'João Simões Lopes Neto', 'rights_source' => 'Wikisource', 'rights_evidence' => 'Autor morto em 1916.', 'rights_checked_at' => '2026-12-16'];

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Storage::fake('local');
    }

    private function editor(): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => UserRole::Editor])->save();

        return $user;
    }

    /** @param array<string, mixed> $attributes */
    private function publication(string $slug, array $attributes = []): Publication
    {
        return Publication::create(['user_id' => User::factory()->create()->id, 'title' => ucfirst(str_replace('-', ' ', $slug)), 'slug' => $slug, 'body' => '<p>Texto.</p>', 'type' => 'historia', 'status' => 'published', 'published_at' => now()->subDay(), ...$attributes]);
    }

    /** @param array<string, mixed> $attributes */
    private function file(string $path, array $attributes = []): Media
    {
        Storage::disk('public')->put($path, 'imagem');

        return Media::create(['user_id' => User::factory()->create()->id, 'path' => $path, 'original_name' => basename($path), 'mime_type' => 'image/jpeg', 'size' => 6, 'is_public' => true, ...$attributes]);
    }

    /** Rows written before the copyright review. */
    private function forget(string $table): void
    {
        DB::table($table)->update(array_fill_keys(RightsPolicy::FIELDS, null));
    }

    public function test_the_policy_accepts_only_proven_work(): void
    {
        $this->assertSame([], RightsPolicy::problems(['rights_type' => 'own', 'rights_status' => 'approved']));
        $this->assertSame([], RightsPolicy::problems(self::PROOF));
        $this->assertArrayHasKey('rights_evidence', RightsPolicy::problems([...self::PROOF, 'rights_evidence' => '']));
        $this->assertArrayHasKey('rights_status', RightsPolicy::problems([...self::PROOF, 'rights_status' => 'pending']));
        $this->assertArrayHasKey('rights_type', RightsPolicy::problems([]));
        foreach (['CC BY 4.0' => true, 'CC BY-SA 3.0' => true, 'CC0' => true, 'CC BY-NC 4.0' => false, 'CC BY-NC-SA 4.0' => false, 'CC BY-ND 4.0' => false, 'Public domain' => false, 'Uso livre' => false] as $license => $accepted) {
            $this->assertSame($accepted, RightsPolicy::acceptsLicense($license), $license);
        }
    }

    public function test_no_path_publishes_work_of_others_without_proof(): void
    {
        $editor = $this->editor();
        $data = ['title' => 'Um poema conhecido', 'body' => '<p>Versos.</p>', 'type' => 'poema', 'status' => 'published', 'rights_type' => 'public_domain', 'rights_author' => 'Fulano'];
        $this->actingAs($editor)->post('/admin/publications', $data)->assertSessionHasErrors(['rights_source', 'rights_evidence', 'rights_checked_at', 'rights_status']);
        $this->assertDatabaseCount('publications', 0);
        $this->post('/admin/publications', [...$data, 'status' => 'draft'])->assertSessionHasNoErrors();
        $draft = Publication::query()->firstOrFail();
        $this->assertSame('pending', $draft->rights_status);

        try {
            $draft->update(['status' => 'published', 'published_at' => now()]);
            $this->fail('The model must refuse it, whoever calls.');
        } catch (RightsNotCleared) {
            $this->assertSame('draft', $draft->fresh()->status);
        }
        $this->put('/admin/publications/'.$draft->id, [...$data, ...self::PROOF])->assertSessionHasNoErrors();
        $this->get('/publicacao/um-poema-conhecido')->assertOk();
    }

    public function test_own_texts_ask_for_nothing_else(): void
    {
        $this->actingAs($this->editor())->post('/admin/publications', ['title' => 'Texto da casa', 'body' => '<p>Nosso.</p>', 'type' => 'historia', 'status' => 'published'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('publications', ['slug' => 'texto-da-casa', 'rights_type' => 'own', 'rights_status' => 'approved']);
        $this->get('/publicacao/texto-da-casa')->assertOk();
    }

    public function test_a_file_without_proof_never_reaches_the_public_folder_nor_a_published_text(): void
    {
        $editor = $this->editor();
        $this->actingAs($editor)->post('/admin/media', ['file' => UploadedFile::fake()->image('foto.jpg')])->assertSessionHasErrors('rights_type');
        $this->post('/admin/media', ['file' => UploadedFile::fake()->image('foto.jpg'), 'rights_type' => 'licensed', 'rights_license' => 'CC BY-NC 4.0', 'rights_status' => 'approved', 'rights_author' => 'Ana', 'rights_source_url' => 'https://example.org/foto', 'rights_checked_at' => '2026-12-16'])->assertSessionHasNoErrors();
        $file = Media::query()->firstOrFail();
        $this->assertFalse($file->is_public);
        Storage::disk('public')->assertMissing($file->path);

        $story = ['title' => 'Com foto', 'body' => '<p>Texto.</p>', 'type' => 'historia', 'status' => 'published', 'cover_path' => $file->path];
        $this->post('/admin/publications', $story)->assertSessionHasErrors('cover_path');
        $this->post('/admin/publications', [...$story, 'cover_path' => null, 'body' => "<p><img src=\"/admin/media/{$file->id}/file\"></p>"])->assertSessionHasErrors('body');

        $this->put('/admin/media/'.$file->id, ['rights_type' => 'licensed', 'rights_license' => 'CC BY 4.0', 'rights_status' => 'approved', 'rights_author' => 'Ana', 'rights_source_url' => 'https://example.org/foto', 'rights_checked_at' => '2026-12-16'])->assertSessionHasNoErrors();
        $this->post('/admin/publications', $story)->assertSessionHasNoErrors();
        Storage::disk('public')->assertExists($file->path);
        // Taking the approval back removes the file at once, even with the text on the air.
        $this->put('/admin/media/'.$file->id, ['rights_type' => 'licensed', 'rights_status' => 'withdrawn'])->assertSessionHasNoErrors();
        Storage::disk('public')->assertMissing($file->path);
    }

    public function test_an_old_version_does_not_bring_back_withdrawn_work(): void
    {
        $editor = $this->editor();
        $publication = $this->publication('obra-retirada')->fresh();
        $revision = $publication->recordRevision($editor);
        $publication->update(['status' => 'archived', 'published_at' => null, 'rights_status' => 'withdrawn']);
        $this->actingAs($editor)->post("/admin/publications/{$publication->id}/revisions/{$revision->id}/restore")->assertRedirect();
        $this->assertSame(['draft', 'withdrawn'], [$publication->fresh()->status, $publication->fresh()->rights_status]);
    }

    public function test_withdrawn_work_is_gone_from_every_public_place(): void
    {
        $this->publication('segue-no-ar', ['type' => 'causo']);
        $publication = $this->publication('poema-protegido', ['type' => 'poema']);
        $this->get('/cadernos/poesia')->assertOk();
        $publication->update(['status' => 'archived', 'rights_status' => 'withdrawn']);

        $this->get('/publicacao/poema-protegido')->assertStatus(410)->assertInertia(fn ($page) => $page->component('portal/not-found')->where('gone', true));
        $this->get('/publicacao/nunca-existiu')->assertNotFound();
        $this->get('/cadernos/poesia')->assertNotFound();
        $this->get('/ditados')->assertNotFound();
        $this->get('/')->assertInertia(fn ($page) => $page->where('cultureAreas', ['/cadernos/causos'])->has('notebooks', 1)->has('publications.data', 1));
        $this->getJson('/busca/sugestoes?q=protegido')->assertJsonCount(0, 'groups');
        $this->get('/?q=protegido')->assertInertia(fn ($page) => $page->has('publications.data', 0));
        $sitemap = (string) $this->get('/sitemap.xml')->getContent();
        $this->assertStringNotContainsString('poema-protegido', $sitemap);
        $this->assertStringNotContainsString('/cadernos/poesia', $sitemap);
        $this->assertStringNotContainsString('/ditados', $sitemap);
        Saying::create(['phrase' => 'De grão em grão…', 'meaning' => 'Paciência.', 'status' => 'published']);
        $this->get('/ditados')->assertOk();
    }

    public function test_the_audit_only_reports_until_it_is_told_to_apply(): void
    {
        $this->publication('sem-registro');
        $this->forget('publications');
        $this->artisan('desgarrados:auditoria-autoral')->expectsOutputToContain('Simulação')->assertSuccessful();
        $this->get('/publicacao/sem-registro')->assertOk();
        $this->assertSame([], Storage::disk('local')->allFiles('auditoria-autoral'));
    }

    public function test_the_audit_keeps_what_it_can_prove_and_withdraws_the_rest_after_a_backup(): void
    {
        $archive = User::factory()->create(['email' => EditorialImporter::EDITOR_EMAIL]);
        $known = $this->publication('o-negrinho-do-pastoreio-simoes-lopes-neto', ['user_id' => $archive->id, 'type' => 'causo']);
        $gallery = $this->publication('colonia-africana-em-fotografias', ['user_id' => $archive->id]);
        $unknown = $this->publication('texto-sem-origem');
        $letter = $this->publication('relato-da-comunidade');
        StorySubmission::create(['title' => 'Relato', 'story' => 'Texto', 'status' => 'converted', 'publication_id' => $letter->id, 'rights_confirmed' => true, 'publication_consent' => true]);

        $commons = fn (string $title, string $license) => ['provenance' => ['title' => $title, 'license' => $license, 'author' => 'Autor', 'source_url' => 'https://commons.wikimedia.org/wiki/x', 'accessed_at' => '2026-10-14']];
        $proven = $this->file('media/lunara.jpg', $commons('File:Lunara - Riachino.jpg', 'Public domain'));
        $free = $this->file('media/mate.jpg', $commons('File:Conjunto de chimarrão I.JPG', 'CC BY-SA 4.0'));
        $refused = $this->file('media/baile.jpg', $commons('File:Baile na Colônia Africana.jpg', 'Public domain'));
        $mystery = $this->file('media/misterio.jpg');
        $known->update(['cover_path' => $refused->path, 'body' => '<p>Antes.</p><figure><img src="/storage/media/lunara.jpg"></figure><figure><img src="/storage/media/misterio.jpg"><figcaption>Quem fez?</figcaption></figure><p>Depois.</p>']);
        $letter->update(['cover_path' => $free->path]);
        $this->forget('publications');
        $this->forget('media');

        $this->artisan('desgarrados:auditoria-autoral', ['--aplicar' => true])->assertSuccessful();

        $known->refresh();
        $this->assertSame(['published', 'public_domain', null], [$known->status, $known->rights_type, $known->cover_path]);
        $this->assertStringContainsString('lunara.jpg', $known->body);
        $this->assertStringNotContainsString('misterio.jpg', $known->body);
        $this->assertStringNotContainsString('Quem fez?', $known->body);
        $this->assertStringContainsString('<p>Depois.</p>', $known->body);
        $this->assertSame('contribution', $letter->refresh()->rights_type);
        $this->get('/publicacao/relato-da-comunidade')->assertOk();
        $this->get('/publicacao/colonia-africana-em-fotografias')->assertStatus(410);
        $this->assertSame('archived', $gallery->refresh()->status);
        $this->get('/publicacao/texto-sem-origem')->assertNotFound();
        $this->assertSame(['archived', 'pending'], [$unknown->refresh()->status, $unknown->rights_status]);
        Storage::disk('public')->assertExists([$proven->path, $free->path]);
        Storage::disk('public')->assertMissing([$refused->path, $mystery->path]);

        $folder = Storage::disk('local')->directories('auditoria-autoral')[0];
        Storage::disk('local')->assertExists(["{$folder}/publicacoes.json", "{$folder}/midias.json", "{$folder}/inventario.json", "{$folder}/arquivos/media/baile.jpg"]);
        $this->assertStringContainsString('misterio.jpg', (string) Storage::disk('local')->get("{$folder}/publicacoes.json"));

        // Running again changes nothing that was decided, and the importer does not bring it back.
        $this->artisan('desgarrados:auditoria-autoral', ['--aplicar' => true])->assertSuccessful();
        $this->assertSame('published', $known->refresh()->status);
        app(EditorialImporter::class)->import(database_path('data/editorial'), update: true);
        $this->assertSame('withdrawn', $gallery->refresh()->rights_status);
    }

    public function test_the_removal_page_is_public(): void
    {
        $this->get('/direitos-autorais')->assertOk()->assertInertia(fn ($page) => $page->component('portal/institutional')->where('page.slug', 'direitos-autorais'));
        $this->assertStringContainsString('/direitos-autorais', (string) $this->get('/sitemap.xml')->getContent());
    }
}
