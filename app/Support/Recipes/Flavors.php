<?php

namespace App\Support\Recipes;

use App\Models\Category;
use App\Models\Publication;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Once;

/**
 * Sabores da Terra (DESG-21). Recipes are publications of type "receita"; their categories are the
 * subjects placed under the "Sabores da Terra" subject in the panel, so new ones need no code.
 */
final class Flavors
{
    public const TYPE = 'receita';

    public const PATH = '/sabores-da-terra';

    /** Subject that holds the recipe categories. */
    public const ROOT = 'sabores-da-terra';

    public const DIFFICULTIES = ['facil' => 'Fácil', 'media' => 'Média', 'dificil' => 'Exige prática'];

    /** Filters of total time, in the address: ?tempo=ate-30. */
    public const TIMES = ['ate-30' => ['label' => 'Até 30 minutos', 'min' => null, 'max' => 30], 'ate-60' => ['label' => 'Até 1 hora', 'min' => null, 'max' => 60], 'mais-de-60' => ['label' => 'Mais de 1 hora', 'min' => 61, 'max' => null]];

    /** @param  Builder<Publication>  $query */
    public static function scope(Builder $query): void
    {
        $query->publiclyVisible()->where('publications.type', self::TYPE);
    }

    /**
     * Everything the area shows: the recipes, and the other texts filed under one of its categories
     * (articles of "Costumes à mesa", for instance).
     *
     * @param  Builder<Publication>  $query
     */
    public static function areaScope(Builder $query): void
    {
        $ids = self::categoryIds() ?: [0];
        $query->publiclyVisible()->where(fn (Builder $builder) => $builder->where('publications.type', self::TYPE)
            ->orWhereIn('publications.category_id', $ids)
            ->orWhereHas('categories', fn (Builder $category) => $category->whereIn('categories.id', $ids)));
    }

    /** @return list<int> ids of the categories under the root subject */
    public static function categoryIds(): array
    {
        return once(fn (): array => array_values(array_map('intval', Category::query()->whereIn('parent_id', Category::query()->where('slug', self::ROOT)->select('id'))->pluck('id')->all())));
    }

    /** Address of a text of the area: recipes live under /sabores-da-terra, articles keep their page. */
    public static function linkTo(Publication $publication): string
    {
        return $publication->type === self::TYPE ? self::url($publication->slug) : '/publicacao/'.$publication->slug;
    }

    public static function url(string $slug): string
    {
        return self::PATH.'/'.$slug;
    }

    /**
     * Categories under the root subject, with how many visible recipes each has.
     *
     * @return list<array{id: int, slug: string, name: string, description: string|null, count: int}>
     */
    public static function categories(): array
    {
        return Cache::remember('flavors:categories', 60, function (): array {
            $root = Category::query()->where('slug', self::ROOT)->value('id');
            if ($root === null) {
                return [];
            }

            return array_values(Category::query()->where('parent_id', $root)->orderBy('name')
                ->withCount([
                    'publications as main_count' => fn (Builder $publication) => self::areaScope($publication),
                    'categorizedPublications as other_count' => fn (Builder $publication) => self::areaScope($publication),
                ])
                ->get(['id', 'slug', 'name', 'description'])
                // A recipe is counted once per category: its main subject is also in the pivot table.
                ->map(fn (Category $category) => ['id' => (int) $category->id, 'slug' => (string) $category->slug, 'name' => (string) $category->name, 'description' => $category->description, 'count' => max((int) $category->getAttribute('main_count'), (int) $category->getAttribute('other_count'))])
                ->values()->all());
        });
    }

    public static function hasContent(): bool
    {
        return Cache::remember('flavors:any', 60, function (): bool {
            $query = Publication::query();
            self::areaScope($query);

            return $query->exists();
        });
    }

    public static function forget(): void
    {
        Cache::forget('flavors:categories');
        Cache::forget('flavors:any');
        Once::flush();
    }
}
