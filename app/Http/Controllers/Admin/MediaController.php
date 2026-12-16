<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Media;
use App\Models\Publication;
use App\Support\MediaVisibility;
use App\Support\Rights\RightsPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class MediaController extends Controller
{
    public function __construct(private readonly MediaVisibility $mediaVisibility) {}

    public function index(Request $request): Response
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:180'], 'type' => ['nullable', 'in:image,document'], 'rights' => ['nullable', 'in:unreviewed,pending,approved,withdrawn']]);
        $query = Media::query()->with(['uploader:id,name', 'sourceSubmission:id,title'])->latest();
        if (filled($filters['q'] ?? null)) {
            $term = '%'.addcslashes((string) $filters['q'], '%_\\').'%';
            $query->where(fn (Builder $media) => $media->where('original_name', 'like', $term)->orWhere('alt_text', 'like', $term)->orWhere('credit', 'like', $term));
        }
        if (($filters['type'] ?? null) === 'image') {
            $query->where('mime_type', 'like', 'image/%');
        } elseif (($filters['type'] ?? null) === 'document') {
            $query->where('mime_type', 'not like', 'image/%');
        }

        if (filled($filters['rights'] ?? null)) {
            $filters['rights'] === 'unreviewed' ? $query->whereNull('rights_type')->whereNull('rights_status') : $query->where('rights_status', $filters['rights']);
        }

        $media = $query->paginate(24)->withQueryString();
        $pageItems = $media->getCollection()->makeVisible('rights_evidence');
        $paths = $pageItems->pluck('path')->all();
        $ids = $pageItems->pluck('id')->all();
        $references = Publication::query()->where(function (Builder $publications) use ($paths, $ids): void {
            $publications->whereIn('cover_path', $paths);
            foreach ($paths as $path) {
                $publications->orWhere('body', 'like', '%'.$path.'%');
            }
            foreach ($ids as $id) {
                $publications->orWhere('body', 'like', '%/admin/media/'.$id.'/file%');
            }
        })->get(['cover_path', 'body']);

        return Inertia::render('admin/media/index', [
            'media' => $media->through(fn (Media $item) => [
                ...$item->toArray(),
                'preview_url' => route('admin.media.file', $item),
                'used_in_count' => $references->filter(fn (Publication $publication): bool => $publication->cover_path === $item->path || str_contains((string) $publication->body, $item->path) || str_contains((string) $publication->body, '/admin/media/'.$item->id.'/file'))->count(),
                'source_submission' => $item->sourceSubmission ? ['id' => $item->sourceSubmission->id, 'title' => $item->sourceSubmission->title] : null,
            ]),
            'filters' => $filters,
            'rightsOptions' => RightsPolicy::options(),
        ]);
    }

    public function file(Media $media): StreamedResponse
    {
        $headers = ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'];
        if ($media->is_public && Storage::disk('public')->exists($media->path)) {
            return Storage::disk('public')->response($media->path, $media->original_name, $headers, 'inline');
        }
        abort_unless($media->private_path && Storage::disk('local')->exists($media->private_path), 404);

        return Storage::disk('local')->response($media->private_path, $media->original_name, $headers, 'inline');
    }

    public function store(Request $r): RedirectResponse
    {
        $d = $r->validate(['file' => ['required', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp,gif,pdf'], 'alt_text' => 'nullable|string|max:180', 'credit' => 'nullable|string|max:180', 'ai_generated' => ['nullable', 'boolean'], ...RightsPolicy::rules(), 'rights_type' => ['required', Rule::in(array_keys(RightsPolicy::TYPES))]]);
        $rights = $this->rights($d);
        $file = $d['file'];
        $path = $file->store('media', 'public');
        if (! $path) {
            return back()->with('error', 'Não foi possível armazenar o arquivo. Tente novamente.');
        }
        try {
            $dimensions = str_starts_with((string) $file->getMimeType(), 'image/') ? (@getimagesize($file->getRealPath()) ?: null) : null;
            $media = Media::create([
                ...$rights,
                'user_id' => $r->user()->id,
                'path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'alt_text' => $d['alt_text'] ?? null,
                'credit' => $d['credit'] ?? null,
                'ai_generated' => (bool) ($d['ai_generated'] ?? false),
                'mime_type' => $file->getMimeType(),
                'size' => $file->getSize(),
                'width' => $dimensions[0] ?? null,
                'height' => $dimensions[1] ?? null,
            ]);
            if (! $media->rightsCleared()) {
                $this->mediaVisibility->syncPaths([$path]);
            }
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($path);
            report($exception);

            return back()->with('error', 'Não foi possível salvar o arquivo. Tente novamente.');
        }

        return back()->with('success', $media->rightsCleared() ? 'Arquivo adicionado à biblioteca.' : 'Arquivo guardado no acervo privado. Ele só poderá ser publicado com a comprovação autoral completa.');
    }

    public function update(Request $request, Media $media): RedirectResponse
    {
        $data = $request->validate(['alt_text' => ['nullable', 'string', 'max:180'], 'credit' => ['nullable', 'string', 'max:180'], 'ai_generated' => ['sometimes', 'boolean'], ...RightsPolicy::rules(), 'rights_type' => ['required', Rule::in(array_keys(RightsPolicy::TYPES))]]);
        $media->fill([...$request->only(['alt_text', 'credit']), ...(array_key_exists('ai_generated', $data) ? ['ai_generated' => (bool) $data['ai_generated']] : []), ...$this->rights($data)])->save();
        // Losing the clearance takes the file off the public disk; getting it back restores the ones in use.
        $this->mediaVisibility->syncPaths([$media->path]);

        return back()->with('success', $media->rightsCleared() ? 'Registro autoral aprovado.' : 'Registro salvo. Enquanto não estiver completo e aprovado, o arquivo fica fora do portal.');
    }

    /**
     * Own work is approved at once; anything else waits for an explicit approval.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function rights(array $data): array
    {
        $rights = [...array_fill_keys(RightsPolicy::FIELDS, null), ...array_intersect_key($data, array_flip(RightsPolicy::FIELDS))];
        $rights['rights_status'] ??= $rights['rights_type'] === 'own' ? RightsPolicy::APPROVED : RightsPolicy::PENDING;

        return $rights;
    }

    public function destroy(Media $media): RedirectResponse
    {
        $references = Publication::query()
            ->where('cover_path', $media->path)
            ->orWhere('body', 'like', '%'.$media->path.'%')
            ->orWhere('body', 'like', '%/admin/media/'.$media->id.'/file%')
            ->count();
        if ($references > 0) {
            return back()->with('error', 'Este arquivo está sendo usado por conteúdo existente. Remova as referências antes de excluí-lo.');
        }

        Storage::disk('public')->delete($media->path);
        if ($media->private_path) {
            Storage::disk('local')->delete($media->private_path);
        }
        $media->delete();

        return back()->with('success', 'Mídia removida.');
    }
}
