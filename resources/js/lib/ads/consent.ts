import { router } from '@inertiajs/react';

/** Read by the server (AdSettings::CONSENT_COOKIE), so a page without permission never mentions an ad. */
const COOKIE = 'desgarrados_ads';
const SIX_MONTHS = 60 * 60 * 24 * 182;

export function chooseAds(choice: 'granted' | 'denied', previous: 'granted' | 'denied' | null): void {
    document.cookie = `${COOKIE}=${choice}; path=/; max-age=${SIX_MONTHS}; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
    // Taking the permission back also has to drop the script already loaded in this document.
    if (previous === 'granted' && choice === 'denied') window.location.reload();
    else router.reload({ only: ['ads'] });
}
