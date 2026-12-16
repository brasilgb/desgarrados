import { Head } from '@inertiajs/react';

type Props = {
    webpSrc: string;
    fallbackSrc?: string;
    /** Intrinsic size of the largest file, so the browser reserves the right box. */
    width: number;
    height: number;
    /** Widths of the `<name>-<width>.webp` variants generated next to the original. */
    variants?: readonly number[];
    /** Below the first screen: downloaded only when the reader gets close, and never preloaded. */
    lazy?: boolean;
    /** `object-position`: which part of the picture survives the crop. */
    position?: string;
};

/*
 * The hero fills a tall box with `object-fit: cover`, so on phones the image is drawn wider than
 * the viewport (about 1.5×). `sizes` reflects that crop instead of plain 100vw.
 */
const HERO_SIZES = '(max-width: 767px) 150vw, 100vw';

function variantSrcSet(webpSrc: string, width: number, variants: readonly number[]): string {
    const [path, query] = webpSrc.split('?');
    const suffix = query ? `?${query}` : '';

    return [...variants.map(variant => `${path.replace(/\.webp$/, `-${variant}.webp`)}${suffix} ${variant}w`), `${webpSrc} ${width}w`].join(', ');
}

export default function PortalHeroImage({ webpSrc, fallbackSrc, width, height, variants = [640, 960, 1280], lazy = false, position }: Props) {
    const srcSet = variantSrcSet(webpSrc, width, variants);

    return (
        <>
            {/* The hero is the LCP element: announce it in <head> so it is not queued behind scripts and fonts. */}
            {!lazy && <Head>
                <link head-key="hero-image-preload" rel="preload" as="image" href={webpSrc} imageSrcSet={srcSet} imageSizes={HERO_SIZES} fetchPriority="high" />
            </Head>}
            <img
                aria-hidden="true"
                className="portal-hero-image"
                style={position ? { objectPosition: position } : undefined}
                src={webpSrc}
                srcSet={srcSet}
                sizes={HERO_SIZES}
                width={width}
                height={height}
                data-fallback-src={fallbackSrc}
                onError={event => {
                    const image = event.currentTarget;
                    const fallback = image.dataset.fallbackSrc;

                    if (fallback && image.dataset.fallbackAttempted !== 'true') {
                        image.dataset.fallbackAttempted = 'true';
                        image.removeAttribute('srcset');
                        image.src = fallback;
                    }
                }}
                alt=""
                fetchPriority={lazy ? undefined : 'high'}
                loading={lazy ? 'lazy' : undefined}
                decoding="async"
            />
        </>
    );
}
