<?php

namespace App\Support;

use App\Models\Category;
use App\Models\Publication;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Once;

/**
 * The Cultura Regional area (DESG-20). Its sections are ordinary subjects (categories) with the slugs
 * below; the subjects placed under them in the panel belong to the section too. Nothing here is a
 * second editorial system: texts, subjects, rights and publication are the ones of the panel.
 */
final class CulturalRegion
{
    public const PATH = '/cultura-regional';

    public const SECTIONS = [
        'memorias-e-pertencimento' => ['title' => 'Memórias e pertencimento', 'intro' => 'Crônicas de quem partiu e de quem ficou, e o que a gente leva da querência para onde for.'],
        'historias-e-tradicoes' => ['title' => 'Histórias e tradições', 'intro' => 'A formação do Sul, seus povos, festas e saberes, com fontes indicadas.'],
        'costumes-gauchos' => ['title' => 'Costumes gaúchos', 'intro' => 'O mate, a lida, as palavras do galpão e os combinados que passam de pai para filho.'],
        'causos-de-galpao' => ['title' => 'Causos de galpão', 'intro' => 'Prosa de roda de mate: histórias campeiras que crescem um pouco a cada vez que são contadas.'],
        'lendas-e-folclore' => ['title' => 'Lendas e folclore', 'intro' => 'Negrinho do Pastoreio, Boitatá, Salamanca do Jarau e outras narrativas da tradição oral.'],
        'assombracoes-e-misterios' => ['title' => 'Assombrações e mistérios', 'intro' => 'Luzes na estrada, porteiras que batem sozinhas e casas antigas. Para ler de luz acesa.'],
        'contos-fantasticos' => ['title' => 'Contos fantásticos', 'intro' => 'Ficção autoral em que o pampa, o vento e o tempo fazem coisas que não deviam.'],
    ];

    /** What a text is. The reader always knows whether it is a fact, a tradition or an invention. */
    public const NARRATIVES = [
        'historical' => ['label' => 'Registro histórico', 'note' => 'Texto informativo, com fatos documentados nas fontes indicadas.'],
        'oral_tradition' => ['label' => 'Tradição oral', 'note' => 'Costume ou saber transmitido de geração em geração; as formas variam de um lugar para outro.'],
        'folklore' => ['label' => 'Lenda e folclore', 'note' => 'Narrativa da tradição popular. Não é relato de fato nem registro histórico.'],
        'popular_account' => ['label' => 'Relato popular', 'note' => 'O que se conta por aí. Não há comprovação do que é narrado.'],
        'fiction' => ['label' => 'Ficção', 'note' => 'História inventada. Personagens e situações não são reais.'],
    ];

    /** Notebook types read as culture. All of them, today; the list keeps other kinds of text out later. */
    public const TYPES = ['historia', 'causo', 'anedota', 'poema', 'literatura', 'musica', 'tradição'];

    /** @param  Builder<Publication>  $query */
    public static function scope(Builder $query): void
    {
        $query->publiclyVisible()->whereIn('type', self::TYPES);
    }

    /**
     * Publications of one section: the section subject or any subject under it, as main subject or not.
     *
     * @param  Builder<Publication>  $query
     */
    public static function inSection(Builder $query, string $section): void
    {
        $ids = self::sectionCategoryIds()[$section] ?? [];
        $query->where(fn (Builder $builder) => $builder->whereIn('category_id', $ids ?: [0])->orWhereHas('categories', fn (Builder $category) => $category->whereIn('categories.id', $ids ?: [0])));
    }

    /**
     * Subject ids of each section: the section itself and the subjects placed directly under it.
     *
     * @return array<string, list<int>>
     */
    public static function sectionCategoryIds(): array
    {
        return once(fn (): array => self::loadSectionCategoryIds());
    }

    /** @return array<string, list<int>> */
    private static function loadSectionCategoryIds(): array
    {
        $sections = Category::query()->whereIn('slug', array_keys(self::SECTIONS))->pluck('id', 'slug');
        $children = Category::query()->whereIn('parent_id', $sections->values())->get(['id', 'parent_id'])->groupBy('parent_id');

        return collect(self::SECTIONS)->mapWithKeys(fn (array $section, string $slug) => [$slug => isset($sections[$slug])
            ? array_values([(int) $sections[$slug], ...$children->get($sections[$slug], collect())->pluck('id')->map(fn ($id) => (int) $id)->all()])
            : []])->all();
    }

    /**
     * How many visible texts each section has, in the order of the area. Cached for a minute: the menu
     * asks on every page.
     *
     * @return array<string, int>
     */
    public static function counts(): array
    {
        return Cache::remember('cultural-region:counts', 60, function (): array {
            $sections = self::sectionCategoryIds();
            $all = array_merge(...array_values($sections)) ?: [0];
            // Every (text, subject) pair of the area in one query: main subject and the other subjects.
            $main = Publication::query()->select(['id as publication_id', 'category_id'])->whereIn('category_id', $all);
            self::scope($main);
            $others = Publication::query()->join('publication_category', 'publication_category.publication_id', '=', 'publications.id')
                ->select(['publications.id as publication_id', 'publication_category.category_id'])->whereIn('publication_category.category_id', $all);
            self::scope($others);
            $pairs = $main->toBase()->unionAll($others->toBase())->get();

            $counts = [];
            foreach ($sections as $slug => $ids) {
                $counts[$slug] = $pairs->whereIn('category_id', $ids)->pluck('publication_id')->unique()->count();
            }

            return $counts;
        });
    }

    public static function forget(): void
    {
        Cache::forget('cultural-region:counts');
        Cache::forget('cultural-region:any');
        Once::flush();
    }

    /** @return list<array{slug: string, title: string, intro: string, count: int, href: string}> */
    public static function sections(bool $onlyWithContent = false): array
    {
        $counts = self::counts();

        return array_values(array_filter(array_map(fn (string $slug, array $section) => [
            'slug' => $slug, ...$section, 'count' => $counts[$slug] ?? 0, 'href' => self::PATH.'/'.$slug,
        ], array_keys(self::SECTIONS), self::SECTIONS), fn (array $section) => ! $onlyWithContent || $section['count'] > 0));
    }

    /** The section a text belongs to, by its subjects; the first section of the area wins. */
    public static function sectionOf(Publication $publication): ?string
    {
        $ids = collect([$publication->category_id])->merge($publication->relationLoaded('categories') ? $publication->categories->pluck('id') : $publication->categories()->pluck('categories.id'))->filter()->map(fn ($id) => (int) $id);
        foreach (self::sectionCategoryIds() as $slug => $sectionIds) {
            if ($ids->intersect($sectionIds)->isNotEmpty()) {
                return $slug;
            }
        }

        return null;
    }

    /** Whether the area has anything to read at all, in a section or not. */
    public static function hasContent(): bool
    {
        return Cache::remember('cultural-region:any', 60, function (): bool {
            $query = Publication::query();
            self::scope($query);

            return $query->exists();
        });
    }
}
