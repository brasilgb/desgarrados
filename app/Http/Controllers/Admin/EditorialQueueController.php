<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Publication;
use App\Support\EditorialQueue;
use App\Support\MediaVisibility;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** The audited drafts, by what each one still needs. Only those ready, and unchanged since, go out in a batch. */
class EditorialQueueController extends Controller
{
    public function index(Request $request): Response
    {
        $current = $request->query('situacao');
        $current = is_string($current) && isset(EditorialQueue::CLASSIFICATIONS[$current]) ? $current : EditorialQueue::READY;
        $pending = EditorialQueue::pending();
        $counts = $pending->countBy(fn (array $item) => $item['entry']['classification']);

        return Inertia::render('admin/publications/queue', [
            'auditedOn' => EditorialQueue::audit()['audited_on'],
            'current' => $current,
            'tabs' => collect(EditorialQueue::CLASSIFICATIONS)->map(fn (string $label, string $value) => ['value' => $value, 'label' => $label, 'count' => $counts[$value] ?? 0])->values(),
            'batches' => EditorialQueue::BATCHES,
            'canApprove' => $current === EditorialQueue::READY,
            'items' => $pending->filter(fn (array $item) => $item['entry']['classification'] === $current)->map(fn (array $item) => [
                'id' => $item['publication']->id,
                'title' => $item['publication']->title,
                'excerpt' => $item['publication']->excerpt,
                'category' => $item['publication']->category?->name,
                'minutes' => $item['publication']->reading_minutes,
                'batch' => $item['entry']['batch'],
                'note' => $item['entry']['note'],
                'also' => $item['entry']['also'],
                'changed' => $item['changed'],
            ])->values(),
        ]);
    }

    public function approve(Request $request, MediaVisibility $visibility): RedirectResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:30'],
            'ids.*' => ['required', 'integer', 'distinct'],
            'read' => ['accepted'],
        ], ['read.accepted' => 'Confirme que os textos escolhidos foram lidos.', 'ids.required' => 'Escolha pelo menos um texto.'])['ids'];

        $published = DB::transaction(function () use ($ids, $request) {
            Publication::query()->whereIn('id', $ids)->lockForUpdate()->get(['id']);
            $ready = EditorialQueue::pending()->filter(fn (array $item) => $item['entry']['classification'] === EditorialQueue::READY && ! $item['changed'] && in_array($item['publication']->id, $ids))->pluck('publication');
            // All or nothing: the person approved this exact set.
            if ($ready->count() !== count($ids)) {
                throw ValidationException::withMessages(['ids' => 'Algum texto escolhido não está mais pronto: foi alterado, publicado ou retirado da fila. Recarregue a página e confira.']);
            }
            foreach ($ready as $publication) {
                if ($problems = $publication->rightsProblems()) {
                    throw ValidationException::withMessages(['ids' => "“{$publication->title}”: ".implode(' ', $problems)]);
                }
                $publication->recordRevision($request->user());
                $publication->forceFill(['status' => 'published', 'published_at' => now(), 'lock_version' => $publication->lock_version + 1])->save();
            }

            return $ready;
        });
        $published->each(fn (Publication $publication) => $visibility->syncPublication($publication));

        return to_route('admin.publications.queue')->with('success', $published->count() === 1 ? '1 texto publicado.' : "{$published->count()} textos publicados.");
    }
}
