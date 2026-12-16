/*
 * Places that may show an ad. Must match App\Support\Ads\AdPlacements (tests/js/ads.test.mjs compares both).
 * Heights are fixed and the width follows the page, so the space of an ad is known before it loads.
 */
export type AdFormat = 'banner' | 'block' | 'column';
export type AdPlacement = 'home-inline' | 'tools-directory' | 'tool-after-content' | 'article-inline' | 'article-sidebar' | 'article-after-content' | 'agenda-inline' | 'event-after-content' | 'flavors-inline' | 'recipe-after-content';

export const adPlacements: Record<AdPlacement, AdFormat> = {
    'home-inline': 'banner',
    'tools-directory': 'banner',
    'tool-after-content': 'block',
    'article-inline': 'banner',
    'article-sidebar': 'column',
    'article-after-content': 'block',
    'agenda-inline': 'banner',
    'event-after-content': 'block',
    'flavors-inline': 'banner',
    'recipe-after-content': 'block',
};

/** Shared by the server only when there is something to show (App\Support\Ads\AdSettings::forVisitor). */
export type AdsProps = { preview: boolean; client: string | null; consent: 'granted' | 'denied' | null; placements: Partial<Record<AdPlacement, string>> } | null;
