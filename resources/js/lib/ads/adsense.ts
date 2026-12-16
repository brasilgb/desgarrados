/* Google AdSense, only in the browser and only after the server and the visitor allowed it. */

type AdsQueue = unknown[] & { requestNonPersonalizedAds?: 0 | 1 };
declare global {
    interface Window { adsbygoogle?: AdsQueue }
}

let loading: Promise<void> | null = null;

/** Adds the official script once per document, however many ads or Inertia visits there are. Rejects when it is blocked. */
export function loadAdSense(client: string, page: Window & typeof globalThis = window): Promise<void> {
    loading ??= new Promise<void>((resolve, reject) => {
        // Non-personalized ads for everybody: the portal is open to teenagers and profiles nobody.
        page.adsbygoogle ??= [];
        page.adsbygoogle.requestNonPersonalizedAds = 1;
        const script = page.document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('AdSense unavailable'));
        page.document.head.appendChild(script);
    });

    return loading;
}

/** Asks for the ad of the one <ins> just rendered. There is no automatic refresh. */
export function requestAd(page: Window & typeof globalThis = window): void {
    (page.adsbygoogle ??= []).push({});
}
