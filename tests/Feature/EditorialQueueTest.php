<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Publication;
use App\Models\User;
use App\Support\EditorialQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EditorialQueueTest extends TestCase
{
    use RefreshDatabase;

    private User $editor;

    protected function setUp(): void
    {
        parent::setUp();
        $this->editor = User::factory()->create(['role' => UserRole::Admin]);
    }

    private function draft(string $slug, array $rights = []): Publication
    {
        $publication = Publication::create(['user_id' => $this->editor->id, 'title' => ucfirst($slug), 'slug' => $slug, 'body' => '<p>Texto.</p>', 'type' => 'causo', 'status' => 'draft']);
        $publication->forceFill(['rights_type' => 'own', 'rights_status' => 'approved', ...$rights])->save();

        return $publication->refresh();
    }

    /** @param array<string, string> $classified slug => classification */
    private function audit(array $classified): void
    {
        $items = [];
        foreach ($classified as $slug => $classification) {
            $items[] = ['slug' => $slug, 'classification' => $classification, 'batch' => $classification === 'pronto' ? 1 : null, 'note' => 'Nota.', 'also' => [], 'fingerprint' => EditorialQueue::fingerprint(Publication::where('slug', $slug)->firstOrFail())];
        }
        $path = (string) tempnam(sys_get_temp_dir(), 'fila');
        file_put_contents($path, json_encode(['audited_on' => '2026-12-16', 'items' => $items]));
        config(['portal.editorial_queue' => $path]);
        $this->beforeApplicationDestroyed(fn () => @unlink($path));
    }

    public function test_the_versioned_audit_is_complete_and_valid(): void
    {
        $items = EditorialQueue::audit()['items'];
        $this->assertCount(80, $items);
        $this->assertCount(80, array_unique(array_column($items, 'slug')));
        foreach ($items as $item) {
            $this->assertArrayHasKey($item['classification'], EditorialQueue::CLASSIFICATIONS);
            $this->assertSame($item['classification'] === 'pronto', $item['batch'] !== null, $item['slug']);
            $this->assertMatchesRegularExpression('/^[a-f0-9]{64}$/', $item['fingerprint']);
        }
    }

    public function test_seeing_the_queue_publishes_nothing_and_only_the_team_sees_it(): void
    {
        $this->draft('um');
        $this->draft('dois');
        $this->audit(['um' => 'pronto', 'dois' => 'imagem']);

        $this->get('/admin/fila-editorial')->assertRedirect('/login');
        $this->actingAs(User::factory()->create(['role' => UserRole::Player]))->get('/admin/fila-editorial')->assertRedirect();
        $this->actingAs($this->editor)->get('/admin/fila-editorial')->assertOk()->assertInertia(fn (Assert $page) => $page->component('admin/publications/queue')->has('items', 1)->where('items.0.title', 'Um')->where('canApprove', true));
        $this->get('/admin/fila-editorial?situacao=imagem')->assertInertia(fn (Assert $page) => $page->has('items', 1)->where('canApprove', false));
        $this->assertSame(0, Publication::where('status', 'published')->count());
    }

    public function test_a_person_approves_a_batch_and_the_previous_version_is_kept(): void
    {
        $one = $this->draft('um');
        $two = $this->draft('dois');
        $this->audit(['um' => 'pronto', 'dois' => 'pronto']);

        $this->actingAs($this->editor)->post('/admin/fila-editorial', ['ids' => [$one->id]])->assertSessionHasErrors('read');
        $this->assertSame('draft', $one->refresh()->status);
        $this->post('/admin/fila-editorial', ['ids' => [$one->id, $two->id], 'read' => true])->assertSessionHasNoErrors()->assertRedirect('/admin/fila-editorial');

        $this->assertSame('published', $one->refresh()->status);
        $this->assertSame('draft', $two->revisions()->firstOrFail()->snapshot['status']);
        $this->get('/admin/fila-editorial')->assertInertia(fn (Assert $page) => $page->has('items', 0));
    }

    public function test_what_is_not_ready_or_changed_or_without_rights_stops_the_whole_batch(): void
    {
        $ready = $this->draft('pronto');
        $image = $this->draft('sem-foto');
        $changed = $this->draft('mudou');
        $pending = $this->draft('sem-prova', ['rights_type' => 'public_domain', 'rights_status' => 'pending']);
        $this->audit(['pronto' => 'pronto', 'sem-foto' => 'imagem', 'mudou' => 'pronto', 'sem-prova' => 'pronto']);
        $changed->update(['body' => '<p>Outro texto.</p>']);

        foreach ([$image, $changed, $pending] as $other) {
            $this->actingAs($this->editor)->post('/admin/fila-editorial', ['ids' => [$ready->id, $other->id], 'read' => true])->assertSessionHasErrors('ids');
        }
        $this->assertSame(0, Publication::where('status', 'published')->count());
        $this->assertSame(0, $ready->revisions()->count());
    }
}
