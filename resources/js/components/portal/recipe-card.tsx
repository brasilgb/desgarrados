import { Link } from '@inertiajs/react';
import { BookOpen, ChefHat, Timer, Users } from 'lucide-react';
import { categoryIcon, categoryTone, duration, FLAVORS } from '@/lib/flavors';
import { cn } from '@/lib/utils';

export type RecipeCardData = {
    id: number;
    title: string;
    slug: string;
    excerpt: string | null;
    category: { name: string; slug: string } | null;
    total_minutes: number | null;
    yield: string | null;
    difficulty: string | null;
    alcoholic: boolean;
    url?: string;
    kind?: 'receita' | 'artigo';
    reading_minutes?: number | null;
    cover: { src: string; srcset?: string | null; alt: string; width: number | null; height: number | null; ai: boolean } | null;
};

/** A recipe in a list: picture (or the mark of its category), category, title, time, yield and difficulty. */
export default function RecipeCard({ item, large = false, eager = false }: { item: RecipeCardData; large?: boolean; eager?: boolean }) {
    const Icon = categoryIcon(item.category?.slug);
    const time = duration(item.total_minutes);

    return <Link href={item.url ?? `${FLAVORS}/${item.slug}`} className="portal-card group relative flex h-full flex-col overflow-hidden rounded-2xl border border-linha bg-papel">
        {item.cover
            ? <span className="relative block"><img src={item.cover.src} srcSet={item.cover.srcset ?? undefined} sizes={large ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'} alt={item.cover.alt} width={item.cover.width ?? 1200} height={item.cover.height ?? 750} loading={eager ? 'eager' : 'lazy'} decoding="async" className="card-art aspect-[16/10] w-full bg-areia object-cover" />{item.cover.ai && <span className="absolute bottom-2 left-2 rounded-full bg-grafite/80 px-2 py-0.5 text-[11px] font-semibold text-creme">Ilustração gerada por IA</span>}</span>
            : <span aria-hidden="true" className={cn('w-full items-center justify-center', large ? 'flex aspect-[16/9] lg:aspect-auto lg:min-h-56 lg:flex-1' : 'hidden aspect-[16/10] sm:flex', categoryTone(item.category?.slug))}><Icon className={cn('card-art', large ? 'size-16' : 'size-12')} strokeWidth={1.4} /></span>}
        <span className={cn('flex flex-col p-4 md:p-5', large && !item.cover ? 'lg:flex-none' : 'flex-1')}>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold uppercase tracking-wider text-terracota-escura">
                {!item.cover && !large && <span aria-hidden="true" className={cn('flex size-7 items-center justify-center rounded-lg sm:hidden', categoryTone(item.category?.slug))}><Icon className="size-4" /></span>}
                <span>{item.category?.name ?? 'Receita'}</span>
                {item.alcoholic && <span className="rounded-full border border-linha-forte px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-[#5c5a50]">Contém álcool</span>}
            </span>
            <span className={cn('mt-2 block font-serif font-bold leading-tight text-mate', large ? 'text-2xl md:text-3xl' : 'text-xl')}>{item.title}</span>
            {item.excerpt && <span className={cn('mt-2 block text-sm leading-6 text-[#5c5a50]', large ? 'line-clamp-4' : 'line-clamp-2')}>{item.excerpt}</span>}
            <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs text-stone-600">
                {item.kind === 'artigo' && <span className="inline-flex items-center gap-1.5"><BookOpen aria-hidden="true" className="size-3.5" />Leitura{item.reading_minutes ? ` · ${item.reading_minutes} min` : ''}</span>}
                {time && <span className="inline-flex items-center gap-1.5"><Timer aria-hidden="true" className="size-3.5" /><span className="sr-only">Tempo total: </span>{time}</span>}
                {item.yield && <span className="inline-flex items-center gap-1.5"><Users aria-hidden="true" className="size-3.5" /><span className="sr-only">Rende: </span>{item.yield}</span>}
                {item.difficulty && <span className="inline-flex items-center gap-1.5"><ChefHat aria-hidden="true" className="size-3.5" /><span className="sr-only">Dificuldade: </span>{item.difficulty}</span>}
            </span>
        </span>
    </Link>;
}
