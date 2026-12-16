/**
 * `srcset` from the WebP copies the server keeps for a public picture (app/Support/ImageVariants.php):
 * 480, 768 and 1280 px, plus the original at its own width. Without copies, nothing: the browser uses `src`.
 */
export function srcsetFor(src: string, width: number | null | undefined, variants: Record<string, string> | null | undefined): string | undefined {
    if (!variants || Object.keys(variants).length === 0) return undefined;
    const sources = Object.entries(variants).map(([size, path]) => `/storage/${path} ${size}w`);
    if (width) sources.push(`${src} ${width}w`);

    return sources.join(', ');
}
