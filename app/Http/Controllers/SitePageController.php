<?php

namespace App\Http\Controllers;

use App\Models\Collection;
use App\Models\Saying;
use App\Models\SitePage;
use App\Support\CulturalRegion;
use App\Support\HtmlContentSanitizer;
use App\Support\InstitutionalPages;
use App\Support\PublicNavigation;
use App\Support\Recipes\Flavors;
use Inertia\Inertia;
use Inertia\Response;

class SitePageController extends Controller
{
    public function show(string $slug, HtmlContentSanitizer $sanitizer): Response
    {
        $page = SitePage::where('slug', $slug)->first();

        // Keep the footer pages available on installations where the portal content
        // seeder has not been run yet. A saved page, even unpublished, takes precedence.
        if (! $page && ($default = InstitutionalPages::default($slug))) {
            $page = new SitePage([...$default, 'slug' => $slug, 'status' => 'published']);
        }

        abort_unless($page && $page->status === 'published', 404);
        $page->body = $sanitizer->sanitize($page->body);

        // The About page wears its own frame; title, summary and text are still the ones saved in the panel.
        if ($slug === 'sobre') {
            return Inertia::render('portal/about', [
                'page' => $page->only(['title', 'slug', 'summary', 'body']),
                'indexable' => trim(html_entity_decode(strip_tags($page->body))) !== '',
                'areas' => [
                    'culture' => CulturalRegion::hasContent(),
                    'flavors' => Flavors::hasContent(),
                    'agenda' => PublicNavigation::agendaHasEvents(),
                ],
            ]);
        }

        return Inertia::render('portal/institutional', [
            'page' => $page->only(['title', 'slug', 'summary', 'body']),
            // Never let search engines index a page whose body has no readable text.
            'indexable' => trim(html_entity_decode(strip_tags($page->body))) !== '',
        ]);
    }

    public function collection(string $slug): Response
    {
        $collection = Collection::where('slug', $slug)->firstOrFail();
        abort_unless($collection->publications()->publiclyVisible()->exists(), 404);
        $publications = $collection->publications()->with(['author:id,name', 'category:id,name'])->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())->latest('published_at')->paginate(12);

        return Inertia::render('portal/collection', ['collection' => $collection, 'publications' => self::existingPage($publications)]);
    }

    public function sayings(): Response
    {
        $sayings = Saying::where('status', 'published')->latest()->get(['id', 'phrase', 'meaning', 'context', 'source_note']);
        abort_if($sayings->isEmpty(), 404);

        return Inertia::render('portal/sayings', ['sayings' => $sayings]);
    }

    public function notFound(): \Symfony\Component\HttpFoundation\Response
    {
        return Inertia::render('portal/not-found')->toResponse(request())->setStatusCode(404);
    }

    /** An address that was taken off the portal for good, such as a work withdrawn for copyright reasons. */
    public function gone(): \Symfony\Component\HttpFoundation\Response
    {
        return Inertia::render('portal/not-found', ['gone' => true])->toResponse(request())->setStatusCode(410);
    }

    public function adminNotFound(): \Symfony\Component\HttpFoundation\Response
    {
        return Inertia::render('admin/not-found')->toResponse(request())->setStatusCode(404);
    }
}
