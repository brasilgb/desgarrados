import { usePage } from '@inertiajs/react';
import { useMemo } from 'react';
import { cultureLinks, type PublicNavigationLink } from '@/lib/public-navigation';

const none: string[] = [];

/** Only the culture pages with something to read; the server says which (PortalController::cultureAreas). */
export function useCultureLinks(): PublicNavigationLink[] {
    const areas = usePage<{ cultureAreas?: string[] }>().props.cultureAreas ?? none;

    return useMemo(() => cultureLinks.filter(link => areas.includes(link.href)), [areas]);
}
