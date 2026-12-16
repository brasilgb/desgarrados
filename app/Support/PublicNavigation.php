<?php

namespace App\Support;

use App\Models\RegionalEvent;
use Illuminate\Support\Facades\Cache;

/**
 * What the main menu offers. The order of the areas is fixed on the page (resources/js/lib/public-navigation.ts):
 * Início, Cultura Regional, Sabores da Terra, Agenda Regional, Jogos, Ferramentas. An area that is not
 * ready yet is simply left out, never shown as a link to an empty page.
 */
final class PublicNavigation
{
    /** @return array{culture: list<array{slug: string, title: string, href: string}>, areas: array{flavors: bool, agenda: bool}} */
    public static function forMenus(): array
    {
        return [
            'culture' => array_map(fn (array $section) => ['slug' => $section['slug'], 'title' => $section['title'], 'href' => $section['href']], CulturalRegion::sections(onlyWithContent: true)),
            'areas' => [
                // Sabores da Terra is always in the menu (DESG-21.1): an empty area shows its own waiting page.
                'flavors' => true,
                // The agenda is always in the menu (DESG-22), with its own page when there is nothing yet.
                'agenda' => true,
            ],
        ];
    }

    /** The agenda is a main area only while it announces something; it stays under "Nossa Terra" anyway. */
    public static function agendaHasEvents(): bool
    {
        return Cache::remember('navigation:agenda', 60, fn (): bool => RegionalEvent::query()->where('status', 'published')
            ->whereRaw('COALESCE(ends_on, starts_on) >= ?', [now()->toDateString()])->exists());
    }
}
