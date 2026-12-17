<?php

namespace App\Http\Controllers;

use App\Models\Media;
use App\Models\Publication;
use App\Support\Ads\AdSettings;
use App\Support\ContextualLinks;
use App\Support\ImageVariants;
use App\Support\Recipes\Flavors;
use App\Support\Rights\RightsPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** /sabores-da-terra: recipes are publications of type "receita" with their recipe details. */
class FlavorsController extends Controller
{
    private const COLUMNS = ['publications.id', 'publications.user_id', 'publications.category_id', 'publications.type', 'publications.title', 'publications.slug', 'publications.excerpt', 'publications.reading_minutes', 'publications.cover_path', 'publications.published_at', 'publications.is_featured'];

    private const PER_PAGE = 12;

    public function index(Request $request, ?string $category = null): Response
    {
        $categories = Flavors::categories();
        $current = $category !== null ? collect($categories)->firstWhere('slug', $category) : null;
        // Unknown category, or one without recipes: there is no page to show.
        abort_if($category !== null && ($current === null || $current['count'] === 0), 404);

        $term = self::text($request, 'q');
        $difficulty = self::text($request, 'dificuldade');
        $difficulty = isset(Flavors::DIFFICULTIES[$difficulty ?? '']) ? $difficulty : null;
        $time = self::text($request, 'tempo');
        $time = isset(Flavors::TIMES[$time ?? '']) ? $time : null;
        $filtered = filled($term) || $difficulty !== null || $time !== null;

        $query = $this->listing(area: true);
        if ($current !== null) {
            $query->where(fn (Builder $builder) => $builder->where('publications.category_id', $current['id'])->orWhereHas('categories', fn (Builder $subject) => $subject->whereKey($current['id'])));
        }
        if (filled($term)) {
            $query->matching((string) $term);
        }
        if ($difficulty !== null) {
            $query->whereHas('recipe', fn (Builder $recipe) => $recipe->where('difficulty', $difficulty));
        }
        if ($time !== null) {
            $limits = Flavors::TIMES[$time];
            $max = $limits['max'];
            $min = $limits['min'];
            $query->whereHas('recipe', fn (Builder $recipe) => $recipe->when($max !== null, fn (Builder $builder) => $builder->where('total_minutes', '<=', $max))->when($min !== null, fn (Builder $builder) => $builder->where('total_minutes', '>=', $min)));
        }

        $featured = $current === null && ! $filtered && $request->integer('page', 1) === 1
            ? $this->listing(area: true)->where('publications.is_featured', true)->latest('publications.published_at')->limit(3)->get()
            : collect();

        $recipes = $query->whereNotIn('publications.id', $featured->pluck('id')->all())
            ->orderByDesc('publications.is_featured')->latest('publications.published_at')->paginate(self::PER_PAGE)->withQueryString();

        return Inertia::render('portal/flavors', [
            'category' => $current,
            'categories' => $categories,
            'featured' => $featured->map(fn (Publication $publication) => self::card($publication))->values(),
            'recipes' => self::existingPage($recipes)->through(fn (Publication $publication) => self::card($publication)),
            'difficulties' => collect(Flavors::DIFFICULTIES)->map(fn (string $label, string $value) => ['value' => $value, 'label' => $label])->values(),
            'times' => collect(Flavors::TIMES)->map(fn (array $item, string $value) => ['value' => $value, 'label' => $item['label']])->values(),
            'filters' => array_filter(['q' => $term, 'dificuldade' => $difficulty, 'tempo' => $time], 'is_string'),
            'hasContent' => Flavors::hasContent(),
        ]);
    }

    public function show(Request $request, string $slug): Response
    {
        abort_if(Publication::query()->where('slug', $slug)->where('type', Flavors::TYPE)->where('rights_status', RightsPolicy::WITHDRAWN)->exists(), 410);
        $query = Publication::query()->with([
            'author:id,name', 'category:id,name,slug', 'categories:id,name,slug',
            'coverMedia:id,path,alt_text,credit,width,height,ai_generated,variants,is_public,rights_type,rights_author,rights_license,rights_source,rights_source_url',
            'recipe.ingredients', 'recipe.steps',
        ])->where('slug', $slug);
        Flavors::scope($query);
        $publication = $query->firstOrFail();
        abort_if($publication->recipe === null, 404);
        // No ad beside a drink with alcohol, nor on what came from the community.
        if ($publication->recipe->alcoholic || $publication->hasContribution()) {
            AdSettings::withoutAds($request);
        }

        $related = $this->listing()->where('publications.id', '!=', $publication->id)
            ->when($publication->category_id, fn (Builder $builder) => $builder->orderByRaw('publications.category_id = ? desc', [$publication->category_id]))
            ->latest('publications.published_at')->limit(3)->get();
        $recipe = $publication->recipe;

        return Inertia::render('portal/recipe', [
            'recipe' => [
                ...$publication->only(['id', 'title', 'slug', 'excerpt', 'body', 'credit', 'source_references', 'seo_title', 'seo_description', 'published_at', 'updated_at', 'rights_type', 'rights_author']),
                'author' => $publication->author?->name,
                'category' => $publication->category?->only(['name', 'slug']),
                'cover' => self::cover($publication),
                'cover_media' => $publication->coverMedia?->only(['credit', 'ai_generated', 'rights_type', 'rights_author', 'rights_license', 'rights_source', 'rights_source_url']),
                ...$recipe->only(['prep_minutes', 'cook_minutes', 'total_minutes', 'yield_quantity', 'yield_unit', 'difficulty', 'alcoholic', 'tips', 'variations']),
                'difficulty_label' => $recipe->difficulty !== null ? (Flavors::DIFFICULTIES[$recipe->difficulty] ?? null) : null,
                'ingredients' => $recipe->ingredients->map->only(['id', 'group', 'quantity', 'unit', 'name', 'note', 'scalable'])->values(),
                'steps' => $recipe->steps->pluck('text')->values(),
            ],
            'related' => $related->map(fn (Publication $item) => self::card($item))->values(),
            'seeAlso' => ContextualLinks::forPublication($publication),
        ]);
    }

    /**
     * Recipes, or with $area everything the area shows (recipes and the articles of its categories).
     *
     * @return Builder<Publication>
     */
    private function listing(bool $area = false): Builder
    {
        $query = Publication::query()->select(self::COLUMNS)->with([
            'category:id,name,slug',
            'coverMedia:id,path,alt_text,width,height,ai_generated,variants,is_public',
            'recipe:id,publication_id,total_minutes,yield_quantity,yield_unit,difficulty,alcoholic',
        ]);
        $area ? Flavors::areaScope($query) : Flavors::scope($query);

        return $query;
    }

    /** @return array<string, mixed> */
    public static function card(Publication $publication): array
    {
        $recipe = $publication->recipe;

        return [
            ...$publication->only(['id', 'title', 'slug', 'excerpt', 'is_featured', 'reading_minutes']),
            'url' => Flavors::linkTo($publication),
            'kind' => $publication->type === Flavors::TYPE ? 'receita' : 'artigo',
            'category' => $publication->category?->only(['name', 'slug']),
            'total_minutes' => $recipe?->total_minutes,
            'yield' => $recipe?->yield_quantity !== null ? trim(rtrim(rtrim(number_format((float) $recipe->yield_quantity, 2, ',', ''), '0'), ',').' '.$recipe->yield_unit) : null,
            'difficulty' => $recipe?->difficulty !== null ? (Flavors::DIFFICULTIES[$recipe->difficulty] ?? null) : null,
            'alcoholic' => (bool) $recipe?->alcoholic,
            'cover' => self::cover($publication),
        ];
    }

    /** @return array<string, mixed>|null */
    private static function cover(Publication $publication): ?array
    {
        $media = $publication->coverMedia;
        if (! $publication->cover_path || ! $media instanceof Media || ! $media->is_public) {
            return null;
        }

        return ['src' => '/storage/'.$publication->cover_path, ...ImageVariants::srcset($media), 'alt' => $media->alt_text ?: $publication->title, 'width' => $media->width, 'height' => $media->height, 'ai' => (bool) $media->ai_generated];
    }

    private static function text(Request $request, string $key): ?string
    {
        $value = $request->query($key);

        return is_string($value) && $value !== '' ? mb_substr($value, 0, 120) : null;
    }
}
