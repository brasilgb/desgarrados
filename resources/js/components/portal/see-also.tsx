import { Link } from '@inertiajs/react';

export type SeeAlsoLink = { href: string; title: string };

/** One quiet line at the end of a page: up to three other places of the portal about the same subject. */
export default function SeeAlso({ links }: { links?: SeeAlsoLink[] }) {
    if (!links?.length) return null;

    return <nav aria-label="Veja também" className="mt-8 flex flex-wrap items-center gap-x-5 text-sm print:hidden"><span className="font-semibold text-[#625f55]">Veja também:</span>{links.map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center font-semibold text-mate underline decoration-terracota/50 underline-offset-4 hover:text-terracota-escura">{link.title}</Link>)}</nav>;
}
