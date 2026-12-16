import { Link } from '@inertiajs/react';
import { Clock, Compass } from 'lucide-react';
import { sectionIcons } from '@/lib/public-navigation';
import { cn } from '@/lib/utils';

export type CultureCardData = {
    id: number;
    title: string;
    slug: string;
    excerpt: string | null;
    reading_minutes: number | null;
    category: string | null;
    section: { slug: string; title: string } | null;
    narrative: string | null;
    cover: { src: string; srcset?: string | null; alt: string; width: number | null; height: number | null; ai: boolean } | null;
};

/** The colour of each section when a text has no picture: the card still says where it belongs. */
export const sectionTones: Record<string, string> = {
    'memorias-e-pertencimento': 'bg-[#dfe8d6] text-mate',
    'historias-e-tradicoes': 'bg-areia text-terracota-escura',
    'costumes-gauchos': 'bg-[#efe1c8] text-terracota-escura',
    'causos-de-galpao': 'bg-terracota-escura text-creme',
    'lendas-e-folclore': 'bg-mate text-ouro',
    'assombracoes-e-misterios': 'bg-[#1d2723] text-[#cfd8c8]',
    'contos-fantasticos': 'bg-mate-escuro text-creme',
};

/** A text of the Cultura Regional: picture (or the section mark), section, title, summary and time to read. */
export default function CultureCard({ item, large = false, eager = false }: { item: CultureCardData; large?: boolean; eager?: boolean }) {
    const Icon = (item.section && sectionIcons[item.section.slug]) || Compass;
    const tone = (item.section && sectionTones[item.section.slug]) || 'bg-areia text-mate';

    return <Link href={`/publicacao/${item.slug}`} className="portal-card group relative flex h-full flex-col overflow-hidden rounded-2xl border border-linha bg-papel">
        {item.cover
            ? <span className="relative block"><img src={item.cover.src} srcSet={item.cover.srcset ?? undefined} alt={item.cover.alt} width={item.cover.width ?? 1200} height={item.cover.height ?? 750} loading={eager ? 'eager' : 'lazy'} decoding="async" sizes={large ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'} className="card-art aspect-[16/10] w-full bg-areia object-cover" />{item.cover.ai && <span className="absolute bottom-2 left-2 rounded-full bg-grafite/80 px-2 py-0.5 text-[11px] font-semibold text-creme">Ilustração gerada por IA</span>}</span>
            : <span aria-hidden="true" className={cn('w-full items-center justify-center', large ? 'flex aspect-[16/9] lg:aspect-auto lg:min-h-56 lg:flex-1' : 'hidden aspect-[16/10] sm:flex', tone)}><Icon className={cn('card-art', large ? 'size-16' : 'size-12', 'opacity-90')} strokeWidth={1.4} /></span>}
        <span className={cn('flex flex-col p-4 md:p-5', large && !item.cover ? 'lg:flex-none' : 'flex-1')}>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold uppercase tracking-wider text-terracota-escura">
                {/* On phones a text without a picture keeps only the mark of its section: the list stays short. */}
                {!item.cover && !large && <span aria-hidden="true" className={cn('flex size-7 items-center justify-center rounded-lg sm:hidden', tone)}><Icon className="size-4" /></span>}
                <span>{item.section?.title ?? item.category ?? 'Cultura Regional'}</span>
                {item.narrative && <span className="rounded-full border border-linha-forte px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-[#5c5a50]">{item.narrative}</span>}
            </span>
            <span className={cn('mt-2 block font-serif font-bold leading-tight text-mate', large ? 'text-2xl md:text-3xl' : 'text-xl')}>{item.title}</span>
            {item.excerpt && <span className={cn('mt-2 block text-sm leading-6 text-[#5c5a50]', large ? 'line-clamp-4' : 'line-clamp-3')}>{item.excerpt}</span>}
            {item.reading_minutes ? <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-stone-600"><Clock aria-hidden="true" className="size-3.5" />{item.reading_minutes} min de leitura</span> : null}
        </span>
    </Link>;
}
