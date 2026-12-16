import { usePage } from '@inertiajs/react';
import { mainAreas } from '@/lib/public-navigation';

export type CulturalSectionLink = { slug: string; title: string; href: string };
type Navigation = { culture: CulturalSectionLink[]; areas: { flavors: boolean; agenda: boolean } };

const empty: Navigation = { culture: [], areas: { flavors: false, agenda: false } };

/** Cultura Regional sections with texts, and the main areas that exist today (PublicNavigation::forMenus). */
export function useNavigation() {
    const navigation = usePage<{ navigation?: Navigation | null }>().props.navigation ?? empty;

    return { culturalSections: navigation.culture, areas: mainAreas.filter(area => !area.when || navigation.areas[area.when]) };
}
