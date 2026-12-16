/** Articles shorter than this have no ad in the middle or after the text. */
export const MIN_PARAGRAPHS = 8;

export const countParagraphs = (html: string) => html.match(/<\/p>/g)?.length ?? 0;

const CONTAINERS = /<(\/?)(blockquote|ul|ol|li|figure|table|div|section|aside)\b[^>]*>/g;

/**
 * Cuts the sanitized body of an article near the middle, always between two paragraphs that are not
 * inside a quotation, a list or a figure. Returns null when the text is short or has no such place.
 */
export function splitArticle(html: string): [string, string] | null {
    if (countParagraphs(html) < MIN_PARAGRAPHS) return null;
    const cuts = [...html.matchAll(/<\/p>(?=\s*<p[\s>])/g)].map(match => match.index + match[0].length).filter(position => {
        let depth = 0;
        for (const tag of html.slice(0, position).matchAll(CONTAINERS)) depth += tag[1] ? -1 : 1;
        return depth === 0;
    });
    if (cuts.length === 0) return null;
    const middle = html.length / 2;
    const cut = cuts.reduce((best, position) => (Math.abs(position - middle) < Math.abs(best - middle) ? position : best));

    return [html.slice(0, cut), html.slice(cut)];
}
