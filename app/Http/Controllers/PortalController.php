<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Collection;
use App\Models\PortalSetting;
use App\Models\Publication;
use App\Models\RegionalEvent;
use App\Models\Saying;
use App\Support\Ads\AdSettings;
use App\Support\CulturalRegion;
use App\Support\Games\TrucoAccess;
use App\Support\Recipes\Flavors;
use App\Support\Rights\RightsPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalController extends Controller
{
    /**
     * Columns a publication card needs. Listings never ship the body, sources or editorial
     * bookkeeping: those made each card weigh 11–15 KB inside the SSR page payload.
     */
    private const LISTING_COLUMNS = ['id', 'user_id', 'category_id', 'title', 'slug', 'excerpt', 'type', 'credit', 'origin_state', 'origin_city', 'origin_scope', 'municipality_code', 'cover_path', 'published_at', 'is_featured'];

    public const NOTEBOOKS = [
        'historias' => ['type' => 'historia', 'title' => 'Histórias de vida', 'intro' => 'Caminhos, partidas, chegadas e lembranças contadas por quem viveu cada travessia.'],
        'causos' => ['type' => 'causo', 'title' => 'Causos de todo pago', 'intro' => 'Prosa comprida, memória boa e aqueles causos que atravessam gerações.'],
        'anedotas' => ['type' => 'anedota', 'title' => 'Humor e anedotas', 'intro' => 'Risos compartilhados e pequenas histórias bem-humoradas da vida cotidiana.'],
        'poesia' => ['type' => 'poema', 'title' => 'Poesia e palavra', 'intro' => 'Versos e palavras que encontram a casa da saudade, da paisagem e do pertencimento.'],
        'literatura' => ['type' => 'literatura', 'title' => 'Literatura', 'intro' => 'Obras, leituras e conversas literárias, com autoria e direitos respeitados.'],
        'musica' => ['type' => 'musica', 'title' => 'Música e patrimônio', 'intro' => 'Memórias sonoras, artistas e tradições musicais contadas sem reproduzir obras sem autorização.'],
        'tradicoes' => ['type' => 'tradição', 'title' => 'Tradições vivas', 'intro' => 'Costumes, saberes e encontros que seguem vivos em cada comunidade.'],
    ];

    public function index(Request $request, TrucoAccess $truco): Response
    {
        $query = $this->publishedQuery($request);
        // Recipes have their own area; they come into the stories only when someone searches.
        if (blank(self::text($request, 'q'))) {
            $query->where('type', '!=', Flavors::TYPE);
        }
        $featured = (clone $query)->where('is_featured', true)->latest('published_at')->first() ?? (clone $query)->latest('published_at')->first();
        $counts = Publication::query()->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())->selectRaw('type, count(*) as total')->groupBy('type')->pluck('total', 'type');
        $notebooks = collect(self::NOTEBOOKS)->map(fn (array $notebook, string $slug) => [...$notebook, 'slug' => $slug, 'count' => $counts[$notebook['type']] ?? 0])->filter(fn (array $notebook) => $notebook['count'] > 0)->values();

        $photographicMemories = Publication::query()->with(['author:id,name', 'category:id,name', 'coverMedia:id,path,alt_text,credit,mime_type,width,height,rights_type,rights_author,rights_license,rights_source,rights_source_url'])
            ->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())->whereNotNull('cover_path')->where('type', '!=', Flavors::TYPE)
            ->whereHas('coverMedia', fn ($media) => $media->where('mime_type', 'like', 'image/%'))
            ->latest('published_at')->limit(8)
            ->get(['id', 'title', 'slug', 'excerpt', 'type', 'origin_city', 'origin_state', 'municipality_code', 'published_at', 'user_id', 'category_id', 'cover_path']);

        return Inertia::render('portal/home', [
            'featured' => $featured,
            'flavors' => $this->homeFlavors(),
            // The highlight opens the first page, followed by six cards: full rows in two or three columns.
            'publications' => $query->when($featured, fn (Builder $publications, Publication $first) => $publications->orderByRaw('publications.id = ? desc', [$first->id]))->latest('published_at')->paginate(7)->withQueryString(),
            'photographicMemories' => $photographicMemories,
            'notebooks' => $notebooks,
            'featuredTools' => RegionalHubController::featuredPublicTools(),
            'truco' => $truco->current(),
            'upcomingEvents' => RegionalEvent::query()->where('status', 'published')->whereRaw('COALESCE(ends_on, starts_on) >= ?', [now()->toDateString()])
                ->orderBy('starts_on')->orderBy('id')->limit(3)->get(['id', 'name', 'slug', 'category', 'municipality', 'state', 'venue', 'starts_on', 'ends_on']),
            'categories' => $this->optionalAreaEnabled('show_categories') ? Category::query()->whereHas('publications', fn (Builder $publication) => $publication->publiclyVisible())->orWhereHas('categorizedPublications', fn (Builder $publication) => $publication->publiclyVisible())->orderBy('name')->get(['name', 'slug']) : collect(),
            'collections' => $this->optionalAreaEnabled('show_collections') ? Collection::whereHas('publications', fn ($publication) => $publication->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now()))->withCount(['publications' => fn ($publication) => $publication->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())])->orderByDesc('is_featured')->orderBy('name')->limit(4)->get(['id', 'name', 'slug', 'description']) : collect(),
            'saying' => $this->optionalAreaEnabled('show_sayings') ? Saying::where('status', 'published')->inRandomOrder()->first(['phrase', 'meaning', 'source_note']) : null,
            'query' => self::text($request, 'q'),
            'controller' => $this->confirmedController(),
        ]);
    }

    public function notebook(Request $request, string $slug): Response
    {
        abort_unless(isset(self::NOTEBOOKS[$slug]), 404);
        $notebook = self::NOTEBOOKS[$slug];
        abort_unless(Publication::query()->publiclyVisible()->where('type', $notebook['type'])->exists(), 404);
        $query = $this->publishedQuery($request)->where('type', $notebook['type']);
        if (filled(self::text($request, 'assunto'))) {
            $query->where(fn ($builder) => $builder->whereHas('category', fn ($category) => $category->where('slug', self::text($request, 'assunto')))->orWhereHas('categories', fn ($category) => $category->where('slug', self::text($request, 'assunto'))));
        }

        return Inertia::render('portal/notebook', [
            'notebook' => [...$notebook, 'slug' => $slug],
            'publications' => $query->latest('published_at')->paginate(12)->withQueryString(),
            'categories' => Category::where(fn ($query) => $query->whereHas('publications', fn ($publication) => $publication->where('type', $notebook['type'])->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now()))->orWhereHas('categorizedPublications', fn ($publication) => $publication->where('type', $notebook['type'])->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())))->orderBy('name')->get(['name', 'slug']),
            'filters' => array_filter(['q' => self::text($request, 'q'), 'assunto' => self::text($request, 'assunto')], 'is_string'),
        ]);
    }

    /**
     * Addresses of the culture area that have something to read. Empty ones leave the menus, the home
     * page and the sitemap, and answer 404 until there is content again.
     *
     * @return list<string>
     */
    public static function cultureAreas(): array
    {
        $types = Publication::query()->publiclyVisible()->distinct()->pluck('type')->all();
        $areas = array_map(fn (string $slug) => "/cadernos/{$slug}", array_keys(array_filter(self::NOTEBOOKS, fn (array $notebook) => in_array($notebook['type'], $types, true))));

        return Saying::query()->where('status', 'published')->exists() ? [...$areas, '/ditados'] : $areas;
    }

    public function show(Request $request, string $slug): Response|RedirectResponse
    {
        // A recipe lives at /sabores-da-terra/{slug}; old links and the search keep working.
        if (Publication::query()->where('slug', $slug)->where('type', Flavors::TYPE)->exists()) {
            return redirect(Flavors::url($slug), 301);
        }
        // Work taken down for copyright reasons is gone on purpose: 410 tells search engines to forget it.
        abort_if(Publication::query()->where('slug', $slug)->where('rights_status', RightsPolicy::WITHDRAWN)->exists(), 410);
        $publication = Publication::with(['author:id,name', 'category:id,name,slug', 'categories:id,name,slug', 'coverMedia:id,path,alt_text,credit,width,height,ai_generated,variants,is_public,rights_type,rights_author,rights_license,rights_source,rights_source_url', 'series', 'collections:id,name,slug', 'municipality:ibge_code,name,state_code'])->where('slug', $slug)->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())->firstOrFail();
        if ($publication->hasContribution()) {
            AdSettings::withoutAds($request);
        }
        // Texts of the same Cultura Regional section come first; the notebook and the subject complete the three.
        $section = CulturalRegion::sectionOf($publication);
        $related = collect();
        if ($section !== null) {
            $sameSection = Publication::with(['author:id,name', 'category:id,name,slug'])->where('id', '!=', $publication->id);
            CulturalRegion::scope($sameSection);
            CulturalRegion::inSection($sameSection, $section);
            $related = $sameSection->latest('published_at')->limit(3)->get(self::LISTING_COLUMNS);
        }
        if ($related->count() < 3) {
            $related = $related->concat(Publication::with(['author:id,name', 'category:id,name,slug'])->whereNotIn('id', [$publication->id, ...$related->pluck('id')])->publiclyVisible()
                ->where(fn ($query) => $query->where('type', $publication->type)->when($publication->category_id, fn ($query) => $query->orWhere('category_id', $publication->category_id)))
                ->latest('published_at')->limit(3 - $related->count())->get(self::LISTING_COLUMNS));
        }

        $chapters = $publication->series?->publications()->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())->get(['id', 'title', 'slug', 'series_position']) ?? collect();

        // An article filed under Sabores da Terra (Costumes à mesa) is found through that area.
        $flavorsCategory = $publication->category && in_array((int) $publication->category->id, Flavors::categoryIds(), true) ? $publication->category->only(['name', 'slug']) : null;

        return Inertia::render('portal/show', ['publication' => $publication, 'related' => $related->values(), 'chapters' => $chapters, 'flavors' => $flavorsCategory, 'culture' => [
            'section' => $section !== null ? ['slug' => $section, 'title' => CulturalRegion::SECTIONS[$section]['title'], 'href' => CulturalRegion::PATH.'/'.$section] : null,
            'narrative' => $publication->narrative !== null ? (CulturalRegion::NARRATIVES[$publication->narrative] ?? null) : null,
        ]]);
    }

    public function contribute(Request $request): Response
    {
        return Inertia::render('portal/contribute', ['origin' => $request->only(['origin_city', 'origin_state'])]);
    }

    /**
     * A compact choice of recipes for the home page: the chosen ones first, then the newest.
     *
     * @return array{recipes: list<array<string, mixed>>, categories: list<array{slug: string, name: string, count: int}>}
     */
    private function homeFlavors(): array
    {
        $query = Publication::query()->select(['publications.id', 'publications.category_id', 'publications.type', 'publications.reading_minutes', 'publications.title', 'publications.slug', 'publications.excerpt', 'publications.cover_path', 'publications.is_featured', 'publications.published_at'])
            ->with(['category:id,name,slug', 'coverMedia:id,path,alt_text,width,height,ai_generated,variants,is_public', 'recipe:id,publication_id,total_minutes,yield_quantity,yield_unit,difficulty,alcoholic']);
        Flavors::scope($query);

        return [
            'recipes' => array_values($query->orderByDesc('publications.is_featured')->latest('publications.published_at')->limit(3)->get()->map(fn (Publication $publication) => FlavorsController::card($publication))->all()),
            'categories' => array_values(array_map(fn (array $category) => ['slug' => $category['slug'], 'name' => $category['name'], 'count' => $category['count']], array_filter(Flavors::categories(), fn (array $category) => $category['count'] > 0))),
        ];
    }

    /** @return array{name: string, email: string}|null */
    private function confirmedController(): ?array
    {
        $settings = PortalSetting::query()->whereIn('key', [
            'legal_controller_type', 'legal_controller_name', 'legal_controller_identity_verified',
            'legal_controller_public_identity_authorized', 'contact_email',
        ])->pluck('value', 'key');
        $legal = config('legal.controller');
        $type = $settings->get('legal_controller_type', $legal['type'] ?? 'individual');
        $name = $settings->get('legal_controller_name', $legal['name'] ?? '');
        $contact = filled($settings->get('contact_email')) ? $settings->get('contact_email') : ($legal['contact'] ?? '');
        $identityVerified = $settings->has('legal_controller_identity_verified')
            ? $settings->get('legal_controller_identity_verified') === '1'
            : (bool) ($legal['identity_verified'] ?? false);
        $publicIdentityAuthorized = $settings->has('legal_controller_public_identity_authorized')
            ? $settings->get('legal_controller_public_identity_authorized') === '1'
            : (bool) ($legal['public_identity_authorized'] ?? false);

        if ($type !== 'individual' || ! $identityVerified || ! $publicIdentityAuthorized || blank($name) || ! filter_var($contact, FILTER_VALIDATE_EMAIL)) {
            return null;
        }

        return ['name' => $name, 'email' => $contact];
    }

    /** Optional home areas are on until an administrator turns them off, matching the panel and the seeder defaults. */
    private function optionalAreaEnabled(string $key): bool
    {
        return (PortalSetting::where('key', $key)->value('value') ?? '1') === '1';
    }

    /** A filter of the address. Lists ("?q[]=") are no filter at all. */
    private static function text(Request $request, string $key): ?string
    {
        $value = $request->query($key);

        return is_string($value) ? $value : null;
    }

    /** @return Builder<Publication> */
    private function publishedQuery(Request $request): Builder
    {
        $query = Publication::with(['author:id,name', 'category:id,name,slug', 'coverMedia:id,path,alt_text,credit'])->select(self::LISTING_COLUMNS)->publiclyVisible();
        if (filled($term = self::text($request, 'q'))) {
            $query->matching((string) $term);
        }
        if (filled(self::text($request, 'categoria'))) {
            $query->where(fn ($builder) => $builder->whereHas('category', fn ($category) => $category->where('slug', self::text($request, 'categoria')))->orWhereHas('categories', fn ($category) => $category->where('slug', self::text($request, 'categoria'))));
        }

        return $query;
    }
}
