<?php

namespace App\Support;

use App\Models\Publication;
use App\Support\Recipes\Flavors;
use Illuminate\Support\Collection;

/**
 * The drafts read in the editorial audit, with what each one still needs (docs/fila-editorial.md).
 * The audit lives in a versioned file; the text and its status are always the ones in the database.
 * Nothing here publishes: a person approves a batch in the panel.
 *
 * @phpstan-type Entry array{slug: string, classification: string, batch: int|null, note: string, also: list<string>, fingerprint: string}
 */
final class EditorialQueue
{
    public const READY = 'pronto';

    public const CLASSIFICATIONS = [
        'pronto' => 'Pronto para publicação',
        'revisao_factual' => 'Necessita revisão factual',
        'imagem' => 'Necessita imagem',
        'direitos' => 'Necessita comprovação de direitos autorais',
        'inadequado' => 'Conteúdo duplicado ou inadequado',
    ];

    public const BATCHES = [1 => 'Lendas do Sul', 2 => 'Assombrações e mistérios', 3 => 'Causos e contos de galpão', 4 => 'Costumes à mesa', 5 => 'Memórias de quem partiu', 6 => 'História do Rio Grande do Sul', 7 => 'Literatura', 8 => 'Música', 9 => 'Poesia e vocabulário'];

    /** @return array{audited_on: string, items: list<Entry>} */
    public static function audit(): array
    {
        return json_decode((string) file_get_contents((string) config('portal.editorial_queue', database_path('data/fila-editorial.json'))), true, flags: JSON_THROW_ON_ERROR);
    }

    /**
     * Audited texts that are still drafts, in the order of the file.
     *
     * @return Collection<int, array{entry: Entry, publication: Publication, changed: bool}>
     */
    public static function pending(): Collection
    {
        $items = self::audit()['items'];
        $drafts = Publication::query()->with(['category:id,name', 'recipe.ingredients', 'recipe.steps'])->where('status', 'draft')
            ->whereIn('slug', array_column($items, 'slug'))->get()->keyBy('slug');

        $pending = collect();
        foreach ($items as $entry) {
            $publication = $drafts->get($entry['slug']);
            if ($publication !== null) {
                $pending->push(['entry' => $entry, 'publication' => $publication, 'changed' => self::fingerprint($publication) !== $entry['fingerprint']]);
            }
        }

        return $pending;
    }

    /** Identifies what was read. Another text under the same address is no longer the audited one. */
    public static function fingerprint(Publication $publication): string
    {
        $recipe = $publication->type === Flavors::TYPE ? $publication->recipe : null;

        return hash('sha256', (string) json_encode([
            $publication->title, $publication->excerpt, $publication->body, $publication->type,
            $recipe?->ingredients->map(fn ($item) => [(float) $item->quantity, $item->unit, $item->name, $item->note])->all(),
            $recipe?->steps->pluck('text')->all(),
        ], JSON_UNESCAPED_UNICODE));
    }
}
