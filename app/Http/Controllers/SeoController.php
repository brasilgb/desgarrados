<?php

namespace App\Http\Controllers;

use App\Models\Collection;
use App\Models\ProductionGuide;
use App\Models\Publication;
use App\Models\RegionalEvent;
use App\Models\SitePage;
use App\Models\Tournament;
use App\Support\Ads\AdSettings;
use App\Support\CulturalRegion;
use App\Support\FreeFeatures;
use App\Support\Games\Multiplayer;
use App\Support\InstitutionalPages;
use App\Support\PublicNavigation;
use App\Support\Recipes\Flavors;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Response;

class SeoController extends Controller
{
    /** Public sections that are indexable without query parameters. */
    private const SECTIONS = ['/', '/nossa-terra', '/minha-regiao', '/calendario-rural', '/nossa-terra/producao', '/contribua', '/termos-de-uso', '/politica-de-privacidade'];

    /** Canonical, published and indexable public pages only; unpublished content drops out automatically. */
    public function sitemap(Multiplayer $multiplayer): Response
    {
        $urls = collect(self::SECTIONS)->map(fn (string $path) => ['loc' => $path]);
        $urls = $urls->merge(array_map(fn (string $path) => ['loc' => $path], PortalController::cultureAreas()));
        if (CulturalRegion::hasContent()) {
            $urls = $urls->push(['loc' => CulturalRegion::PATH])->merge(array_map(fn (array $section) => ['loc' => $section['href']], CulturalRegion::sections(onlyWithContent: true)));
        }
        // An agenda without events and a closed form are pages without anything to find yet.
        $urls = $urls->merge(PublicNavigation::agendaHasEvents() ? [['loc' => '/agenda-regional']] : [])->merge(config('agenda.submissions.form_open') ? [['loc' => '/divulgue-seu-evento']] : []);
        $urls = $urls->merge($this->institutionalPages());
        $urls = $urls->merge(array_map(fn (string $id) => ['loc' => RegionalHubController::toolPath($id)], RegionalHubController::publicTools()['enabled']));
        $urls = $urls->merge(array_map(fn (string $path) => ['loc' => $path], FreeFeatures::paths()));
        $urls = $urls->merge($multiplayer->lobbyEnabled() ? [['loc' => '/jogos/salao']] : []);

        $tournaments = Tournament::query()->visible()->orderBy('id')->get(['slug', 'updated_at']);
        if ($tournaments->isNotEmpty()) {
            $urls = $urls->push(['loc' => '/jogos/campeonatos'])->merge($tournaments->map(fn (Tournament $tournament) => ['loc' => "/jogos/campeonatos/{$tournament->slug}", 'lastmod' => $tournament->updated_at]));
        }

        if (Flavors::hasContent()) {
            $urls = $urls->push(['loc' => Flavors::PATH])->merge(array_map(fn (array $category) => ['loc' => Flavors::PATH.'/categoria/'.$category['slug']], array_values(array_filter(Flavors::categories(), fn (array $category) => $category['count'] > 0))));
        }
        $urls = $urls->merge(Publication::query()->publiclyVisible()->orderByDesc('published_at')->get(['slug', 'type', 'updated_at'])
            ->map(fn (Publication $publication) => ['loc' => $publication->type === Flavors::TYPE ? Flavors::url($publication->slug) : "/publicacao/{$publication->slug}", 'lastmod' => $publication->updated_at]));
        $urls = $urls->merge(Collection::query()->whereHas('publications', fn (Builder $publication) => $publication->publiclyVisible())->orderBy('slug')->get(['slug', 'updated_at'])
            ->map(fn (Collection $collection) => ['loc' => "/colecoes/{$collection->slug}", 'lastmod' => $collection->updated_at]));
        // Events that people may still look for: upcoming, or ended in the last 30 days.
        $urls = $urls->merge(RegionalEvent::query()->where('status', 'published')->whereRaw('COALESCE(ends_on, starts_on) >= ?', [now()->subDays(30)->toDateString()])->orderBy('slug')->get(['slug', 'updated_at'])
            ->map(fn (RegionalEvent $event) => ['loc' => "/agenda-regional/{$event->slug}", 'lastmod' => $event->updated_at]));
        $urls = $urls->merge(ProductionGuide::query()->where('status', 'published')->orderBy('slug')->get(['slug', 'updated_at'])
            ->map(fn (ProductionGuide $guide) => ['loc' => "/nossa-terra/producao/{$guide->slug}", 'lastmod' => $guide->updated_at]));

        $base = rtrim((string) config('app.url'), '/');
        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($urls->unique('loc') as $url) {
            $xml .= '  <url><loc>'.e($base.$url['loc']).'</loc>';
            if (($url['lastmod'] ?? null) instanceof CarbonInterface) {
                $xml .= '<lastmod>'.$url['lastmod']->toAtomString().'</lastmod>';
            }
            $xml .= "</url>\n";
        }
        $xml .= '</urlset>'."\n";

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }

    /** Production allows crawling and points to the sitemap; any other environment is kept out of search engines. */
    public function robots(): Response
    {
        $lines = app()->isProduction()
            ? ['User-agent: *', 'Disallow: /admin', 'Disallow: /settings', 'Disallow: /busca/', 'Disallow: /jogos/mesas/', 'Disallow: /jogos/convite/', '', 'Sitemap: '.rtrim((string) config('app.url'), '/').'/sitemap.xml']
            : ['User-agent: *', 'Disallow: /'];

        return response(implode("\n", $lines)."\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }

    /** Who may sell the ads of the portal. Absent until the advertising is configured. */
    public function adsTxt(AdSettings $ads): Response
    {
        $line = $ads->adsTxt();
        abort_if($line === null, 404);

        return response($line, 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }

    /** @return list<array{loc: string, lastmod?: CarbonInterface|null}> */
    private function institutionalPages(): array
    {
        $saved = SitePage::query()->whereIn('slug', array_keys(InstitutionalPages::defaults()))->get(['slug', 'body', 'status', 'updated_at'])->keyBy('slug');
        $pages = [];

        foreach (InstitutionalPages::defaults() as $slug => $default) {
            $page = $saved->get($slug);
            $body = $page->body ?? $default['body'];
            // Same rules as the public page: drafts are hidden and empty pages are not indexable.
            if (($page && $page->status !== 'published') || trim(html_entity_decode(strip_tags($body))) === '') {
                continue;
            }
            $pages[] = ['loc' => "/{$slug}", 'lastmod' => $page?->updated_at];
        }

        return $pages;
    }
}
