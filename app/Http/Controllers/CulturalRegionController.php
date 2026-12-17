<?php

namespace App\Http\Controllers;

use App\Models\Collection;
use App\Models\Publication;
use App\Support\CulturalRegion;
use App\Support\ImageVariants;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** /cultura-regional and its sections, over the publications and subjects of the panel. */
class CulturalRegionController extends Controller
{
    private const COLUMNS = ['id', 'user_id', 'category_id', 'title', 'slug', 'excerpt', 'type', 'narrative', 'reading_minutes', 'cover_path', 'published_at', 'is_featured'];

    private const PER_PAGE = 12;

    public function index(Request $request, ?string $section = null): Response
    {
        // An unknown section, or one with nothing to read, does not exist (as the notebooks since DESG-18).
        abort_if($section !== null && (! isset(CulturalRegion::SECTIONS[$section]) || (CulturalRegion::counts()[$section] ?? 0) === 0), 404);

        $term = self::text($request, 'q');
        $narrative = self::text($request, 'natureza');
        $narrative = isset(CulturalRegion::NARRATIVES[$narrative ?? '']) ? $narrative : null;
        $filtered = filled($term) || $narrative !== null;

        $query = $this->listing();
        if ($section !== null) {
            CulturalRegion::inSection($query, $section);
        }
        if (filled($term)) {
            $query->matching((string) $term);
        }
        if ($narrative !== null) {
            $query->where('narrative', $narrative);
        }

        // Chosen stories open the overview; on a section page they are the first of the list.
        $featured = $section === null && ! $filtered && $request->integer('page', 1) === 1
            ? $this->listing()->where('is_featured', true)->latest('published_at')->limit(3)->get()
            : collect();

        $publications = $query->whereNotIn('publications.id', $featured->pluck('id')->all())
            ->orderByDesc('is_featured')->latest('published_at')->paginate(self::PER_PAGE)->withQueryString();

        return Inertia::render('portal/cultural-region', [
            'section' => $section !== null ? ['slug' => $section, ...CulturalRegion::SECTIONS[$section]] : null,
            'sections' => CulturalRegion::sections(),
            'featured' => $featured->map(fn (Publication $publication) => $this->card($publication))->values(),
            'publications' => self::existingPage($publications)->through(fn (Publication $publication) => $this->card($publication)),
            'narratives' => collect(CulturalRegion::NARRATIVES)->map(fn (array $item, string $value) => ['value' => $value, 'label' => $item['label']])->values(),
            'filters' => array_filter(['q' => $term, 'natureza' => $narrative], 'is_string'),
            'hasContent' => CulturalRegion::hasContent(),
            // Discreet way into the collections (DESG-22): only on the overview, only those with texts to read.
            'collections' => $section === null ? Collection::query()->whereHas('publications', fn ($publication) => $publication->publiclyVisible())
                ->withCount(['publications' => fn ($publication) => $publication->publiclyVisible()])->orderByDesc('is_featured')->orderBy('name')->limit(8)->get(['id', 'name', 'slug']) : [],
        ]);
    }

    /** @return Builder<Publication> */
    private function listing(): Builder
    {
        $query = Publication::query()->select(self::COLUMNS)
            ->with(['category:id,name,slug,parent_id', 'categories:id,name,slug,parent_id', 'coverMedia:id,path,alt_text,width,height,ai_generated,variants,is_public']);
        CulturalRegion::scope($query);

        return $query;
    }

    /** @return array<string, mixed> */
    private function card(Publication $publication): array
    {
        $section = CulturalRegion::sectionOf($publication);

        return [
            ...$publication->only(['id', 'title', 'slug', 'excerpt', 'reading_minutes', 'published_at', 'is_featured']),
            'category' => $publication->category?->name,
            'section' => $section !== null ? ['slug' => $section, 'title' => CulturalRegion::SECTIONS[$section]['title']] : null,
            'narrative' => $publication->narrative !== null ? (CulturalRegion::NARRATIVES[$publication->narrative]['label'] ?? null) : null,
            'cover' => $publication->cover_path && $publication->coverMedia ? [
                'src' => '/storage/'.$publication->cover_path, ...ImageVariants::srcset($publication->coverMedia), 'alt' => $publication->coverMedia->alt_text ?: $publication->title,
                'width' => $publication->coverMedia->width, 'height' => $publication->coverMedia->height, 'ai' => (bool) $publication->coverMedia->ai_generated,
            ] : null,
        ];
    }

    /** A filter of the address. Lists ("?q[]=") are no filter at all. */
    private static function text(Request $request, string $key): ?string
    {
        $value = $request->query($key);

        return is_string($value) && $value !== '' ? mb_substr($value, 0, 120) : null;
    }
}
