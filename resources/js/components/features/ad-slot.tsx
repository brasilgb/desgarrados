import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { loadAdSense, requestAd } from '@/lib/ads/adsense';
import { adPlacements, type AdFormat, type AdPlacement, type AdsProps } from '@/lib/ads/placements';

/*
 * The one ad component of the portal. Without ads (the default) it renders nothing: no space, no
 * border, no script. With them, the height is reserved from the server on and the Google script is
 * loaded only when the place gets close to the screen. Columns exist only where they are visible, so
 * there is never one request for the phone and another for the computer.
 */

const heights: Record<AdFormat, string> = { banner: 'h-[100px] md:h-[90px]', block: 'h-[250px]', column: 'h-[600px]' };
/** Distance from links and buttons around, so a tap aimed at them never lands on an ad. */
const spacing: Record<AdFormat, string> = { banner: 'my-12', block: 'mb-8 mt-14', column: '' };

function useAds(): AdsProps {
    return usePage<{ ads?: AdsProps }>().props.ads ?? null;
}

/** Lets a page open the side column only when there is an ad for it. */
export function useAdActive(placement: AdPlacement): boolean {
    return useAds()?.placements[placement] !== undefined;
}

export default function AdSlot({ placement, className = '' }: { placement: AdPlacement; className?: string }) {
    const ads = useAds();
    const path = usePage().url.split('?')[0];
    const slot = ads?.placements[placement];
    if (!ads || slot === undefined) return null;
    const format = adPlacements[placement];
    const frame = `${spacing[format]} ${className}`;

    if (ads.preview) {
        return <div data-ad-placement={placement} className={frame}>
            <AdLabel />
            <div className={`grid w-full place-items-center rounded-lg border border-dashed border-stone-500 bg-stone-100 p-2 text-center text-xs text-stone-700 ${heights[format]}`}><span><strong className="block font-mono">{placement}</strong>Prévia, sem anúncio real</span></div>
        </div>;
    }

    return <LiveAd key={`${path}#${placement}`} client={ads.client!} slot={slot} placement={placement} height={heights[format]} className={frame} />;
}

const AdLabel = () => <p className="mb-1 text-center text-[11px] leading-4 text-stone-600">Publicidade</p>;

function LiveAd({ client, slot, placement, height, className }: { client: string; slot: string; placement: AdPlacement; height: string; className: string }) {
    const box = useRef<HTMLDivElement>(null);
    const ad = useRef<HTMLModElement>(null);
    const [state, setState] = useState<'waiting' | 'requested' | 'empty' | 'closed'>('waiting');

    // Ask for the ad when the place is near the screen. A hidden column never gets here.
    useEffect(() => {
        if (state !== 'waiting' || !box.current) return;
        const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setState('requested'); }, { rootMargin: '400px' });
        observer.observe(box.current);
        return () => observer.disconnect();
    }, [state]);

    useEffect(() => {
        const element = ad.current;
        if (state !== 'requested' || !element) return;
        const observer = new MutationObserver(() => { if (element.dataset.adStatus === 'unfilled') setState('empty'); });
        observer.observe(element, { attributes: true, attributeFilter: ['data-ad-status'] });
        loadAdSense(client).then(() => {
            if (!element.isConnected || element.dataset.requested) return;
            element.dataset.requested = 'true';
            requestAd();
        }).catch(() => { if (element.isConnected) setState('empty'); });
        return () => observer.disconnect();
    }, [state, client]);

    // No ad, or a blocker: the space goes away only while it is still below the screen. Closing one that was already passed would push the text being read.
    useEffect(() => {
        if (state !== 'empty' || !box.current) return;
        const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && entry.boundingClientRect.top >= window.innerHeight) setState('closed'); });
        observer.observe(box.current);
        return () => observer.disconnect();
    }, [state]);

    if (state === 'closed') return null;

    return <div ref={box} data-ad-placement={placement} data-ad-state={state} className={className}>
        <div className={state === 'empty' ? 'invisible' : undefined}><AdLabel /></div>
        <div className={`w-full overflow-hidden ${height}`}>{state === 'requested' && <ins ref={ad} className={`adsbygoogle block w-full ${height}`} data-ad-client={client} data-ad-slot={slot} />}</div>
    </div>;
}
