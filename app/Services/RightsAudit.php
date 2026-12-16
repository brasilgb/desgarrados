<?php

namespace App\Services;

use App\Models\Media;
use App\Models\ProductionGuide;
use App\Models\Publication;
use App\Models\RegionalEvent;
use App\Models\Saying;
use App\Models\SitePage;
use App\Models\StorySubmission;
use App\Models\User;
use App\Services\EditorialImport\EditorialImporter;
use App\Support\MediaVisibility;
use App\Support\Rights\RightsPolicy;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * Copyright review of everything the portal stores (docs/politica-editorial.md).
 *
 * Classifies what it can prove: the researched archive, by its dataset, and the contributions, by their
 * recorded acceptance. Whatever is left without proof goes off the portal, never out of the database.
 */
class RightsAudit
{
    private const FOLDER = 'auditoria-autoral';

    /** @var array<string, array<string, mixed>> */
    private array $items = [];

    /** @var array<string, array<string, mixed>> */
    private array $images = [];

    /** @var array<string, string> */
    private array $withdrawnItems = [];

    /** @var array<string, string> */
    private array $withdrawnImages = [];

    public function __construct(private readonly MediaVisibility $visibility) {}

    /** @return array{publications: list<array<string, mixed>>, media: list<array<string, mixed>>, others: array<string, int>, backup: string|null} */
    public function run(bool $apply): array
    {
        $this->loadCatalog();
        $editor = User::query()->where('email', EditorialImporter::EDITOR_EMAIL)->value('id');
        $contributions = StorySubmission::query()->whereNotNull('publication_id')->pluck('id', 'publication_id');

        $publications = Publication::query()->orderBy('id')->get();
        $media = Media::query()->orderBy('id')->get();
        $publicationDecisions = $publications->map(fn (Publication $item) => [$item, $this->publicationRights($item, $editor, $contributions->get($item->id))]);
        $mediaDecisions = $media->map(fn (Media $item) => [$item, $this->mediaRights($item)]);

        $report = [
            'publications' => array_values($publicationDecisions->map(fn (array $pair) => $this->row($pair[0], $pair[1]) + ['title' => $pair[0]->title, 'slug' => $pair[0]->slug, 'type' => $pair[0]->type, 'was_public' => in_array($pair[0]->status, ['published', 'scheduled'], true)])->all()),
            'media' => array_values($mediaDecisions->map(fn (array $pair) => $this->row($pair[0], $pair[1]) + ['file' => $pair[0]->original_name, 'path' => $pair[0]->path, 'mime_type' => $pair[0]->mime_type, 'was_public' => $pair[0]->is_public])->all()),
            // Texts of the team itself, listed so that the inventory is complete.
            'others' => ['guias de produção' => ProductionGuide::query()->count(), 'eventos' => RegionalEvent::query()->count(), 'ditados populares' => Saying::query()->count(), 'páginas institucionais' => SitePage::query()->count()],
            'backup' => null,
        ];
        if (! $apply) {
            return $report;
        }

        $report['backup'] = $this->backup($publications->makeVisible('rights_evidence')->toArray(), $media->makeVisible('rights_evidence')->all(), $report);
        DB::transaction(function () use ($publicationDecisions, $mediaDecisions): void {
            foreach ($mediaDecisions as [$file, $rights]) {
                $file->forceFill($rights)->save();
            }
            foreach ($publicationDecisions as [$publication, $rights]) {
                $publication->forceFill($rights);
                if (! $publication->rightsCleared() && in_array($publication->status, ['published', 'scheduled'], true)) {
                    $publication->forceFill(['status' => 'archived', 'published_at' => null, 'is_featured' => false]);
                }
                $publication->save();
            }
            foreach ($mediaDecisions as [$file]) {
                if (! $file->rightsCleared()) {
                    $this->detach($file);
                }
            }
        });
        $this->visibility->syncPaths($media->pluck('path')->all());

        return $report;
    }

    private function loadCatalog(): void
    {
        foreach (glob(database_path('data/editorial/*.json')) ?: [] as $file) {
            foreach ($this->read($file)['items'] ?? [] as $item) {
                $this->items[$item['slug']] = $item['rights'] ?? [];
                foreach ([$item['image'] ?? null, ...($item['gallery'] ?? [])] as $image) {
                    if ($image) {
                        $this->images[$image['commons']] = $image['rights'] ?? [];
                    }
                }
            }
        }
        $withdrawn = $this->read(database_path('data/rights/withdrawn.json'));
        $this->withdrawnItems = array_column($withdrawn['publications'] ?? [], 'reason', 'slug');
        $this->withdrawnImages = array_column($withdrawn['images'] ?? [], 'reason', 'commons');
    }

    /** @return array<string, mixed> */
    private function publicationRights(Publication $publication, ?int $editor, ?int $submission): array
    {
        // The archive is recognised by its institutional author, never by the address alone.
        $archive = $editor !== null && $publication->user_id === $editor;
        if ($archive && isset($this->withdrawnItems[$publication->slug])) {
            return $this->withdrawn($this->withdrawnItems[$publication->slug]);
        }
        if (! $publication->rightsUnreviewed()) {
            return $publication->only(RightsPolicy::FIELDS);
        }
        if ($submission !== null) {
            return $this->contribution("Contribuição nº {$submission}, com declaração de autoria e termos aceitos no envio.");
        }

        return $archive && ! empty($this->items[$publication->slug]) ? $this->complete($this->items[$publication->slug]) : $this->unproven();
    }

    /** @return array<string, mixed> */
    private function mediaRights(Media $file): array
    {
        /** @var array<string, string|null> $origin */
        $origin = (array) $file->getAttribute('provenance');
        $title = (string) ($origin['title'] ?? '');
        if (isset($this->withdrawnImages[$title])) {
            return $this->withdrawn($this->withdrawnImages[$title]);
        }
        if (! $file->rightsUnreviewed()) {
            return $file->only(RightsPolicy::FIELDS);
        }
        if ($file->source_submission_id) {
            return $this->contribution("Fotografia da contribuição nº {$file->source_submission_id}, com autorização própria para a imagem.");
        }
        $license = (string) ($origin['license'] ?? '');
        $source = ['rights_source' => 'Wikimedia Commons', 'rights_source_url' => $origin['source_url'] ?? null];
        if ($title !== '' && RightsPolicy::acceptsLicense($license)) {
            return $this->complete([...$source, 'rights_type' => 'licensed', 'rights_status' => RightsPolicy::APPROVED, 'rights_author' => mb_substr((string) ($origin['author'] ?? ''), 0, 180), 'rights_license' => $license,
                'rights_evidence' => 'Licença lida na página do arquivo no Wikimedia Commons.', 'rights_checked_at' => $origin['accessed_at'] ?? now()->toDateString()]);
        }

        return ! empty($this->images[$title]) ? $this->complete([...$this->images[$title], ...$source]) : $this->unproven();
    }

    /** Takes a refused file out of the covers and texts that show it. The text itself stays. */
    private function detach(Media $file): void
    {
        $path = preg_quote($file->path, '~');
        $figure = "~<figure>(?:(?!</figure>).)*(?:/storage/{$path}|/admin/media/{$file->id}/file)(?:(?!</figure>).)*</figure>~s";
        $image = "~<img[^>]*(?:/storage/{$path}|/admin/media/{$file->id}/file)[^>]*>~";
        $used = Publication::query()->where('cover_path', $file->path)->orWhere('body', 'like', '%'.$file->path.'%')->orWhere('body', 'like', '%/admin/media/'.$file->id.'/file%')->get();
        foreach ($used as $publication) {
            $publication->forceFill([
                'cover_path' => $publication->cover_path === $file->path ? null : $publication->cover_path,
                'body' => preg_replace([$figure, $image], '', (string) $publication->body) ?? $publication->body,
            ])->save();
        }
    }

    /**
     * Everything as it was, outside the public folders, before any change.
     *
     * @param  array<int, mixed>  $publications
     * @param  array<int, Media>  $media
     * @param  array<string, mixed>  $report
     */
    private function backup(array $publications, array $media, array $report): string
    {
        $disk = Storage::disk('local');
        $folder = self::FOLDER.'/'.now()->format('Y-m-d-His');
        $files = ['publicacoes.json' => $publications, 'midias.json' => array_map(fn (Media $file) => $file->toArray(), $media), 'inventario.json' => $report];
        foreach ($files as $name => $data) {
            $this->keep($disk->put("{$folder}/{$name}", (string) json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)));
        }
        foreach ($media as $file) {
            if (Storage::disk('public')->exists($file->path)) {
                $this->keep($disk->put("{$folder}/arquivos/{$file->path}", (string) Storage::disk('public')->get($file->path)));
            }
        }

        return $folder;
    }

    private function keep(bool|string $written): void
    {
        if ($written === false) {
            throw new RuntimeException('Não foi possível gravar a cópia de segurança. Nada foi alterado.');
        }
    }

    /**
     * @param  array<string, mixed>  $rights
     * @return array<string, mixed>
     */
    private function complete(array $rights): array
    {
        return [...array_fill_keys(RightsPolicy::FIELDS, null), ...array_intersect_key($rights, array_flip(RightsPolicy::FIELDS))];
    }

    /** @return array<string, mixed> */
    private function contribution(string $evidence): array
    {
        return $this->complete(['rights_type' => 'contribution', 'rights_status' => RightsPolicy::APPROVED, 'rights_evidence' => $evidence, 'rights_checked_at' => now()->toDateString()]);
    }

    /** @return array<string, mixed> */
    private function withdrawn(string $reason): array
    {
        return $this->complete(['rights_status' => RightsPolicy::WITHDRAWN, 'rights_evidence' => $reason, 'rights_checked_at' => now()->toDateString()]);
    }

    /** @return array<string, mixed> */
    private function unproven(): array
    {
        return $this->complete(['rights_status' => RightsPolicy::PENDING, 'rights_evidence' => 'Sem comprovação na auditoria autoral. Se for produção própria, registre isso no painel.', 'rights_checked_at' => now()->toDateString()]);
    }

    /**
     * @param  array<string, mixed>  $rights
     * @return array<string, mixed>
     */
    private function row(Publication|Media $item, array $rights): array
    {
        return ['id' => $item->id, 'decision' => RightsPolicy::problems($rights) === [] ? 'mantida' : ($rights['rights_status'] === RightsPolicy::WITHDRAWN ? 'retirada' : 'sem comprovação'), ...$rights];
    }

    /** @return array<string, mixed> */
    private function read(string $file): array
    {
        $data = is_file($file) ? json_decode((string) file_get_contents($file), true, flags: JSON_THROW_ON_ERROR) : [];

        return is_array($data) ? $data : [];
    }
}
