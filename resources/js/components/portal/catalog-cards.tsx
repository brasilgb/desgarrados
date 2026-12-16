import { Link } from '@inertiajs/react';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import GameIllustration from '@/components/portal/game-illustration';
import type { Feature } from '@/lib/features/catalog';
import { featurePath } from '@/lib/features/catalog';

const frame = 'portal-card group flex h-full min-w-0 overflow-hidden rounded-2xl border border-linha bg-papel';

/** A game in the catalogue. The drawing comes first; the whole card is the link. */
export function GameCard({ game, wide = false }: { game: Feature; /** Fills a whole line of the mosaic, or half of it on computers. */ wide?: boolean }) {
    return <Link href={featurePath(game)} viewTransition className={`${frame} flex-col`}>
        <GameIllustration slug={game.slug} className={wide ? 'h-32 w-full sm:h-40 lg:h-auto lg:min-h-0 lg:flex-1 lg:basis-0' : 'aspect-[16/10] w-full'} />
        <span className={`flex flex-col p-3 sm:p-4 ${wide ? '' : 'flex-1'}`}>
            <span className="text-xs font-semibold text-terracota-escura">{game.category}</span>
            <span className="mt-0.5 font-serif text-base font-bold leading-tight text-mate sm:text-xl">{game.title}</span>
            <span className="mt-1.5 hidden text-sm leading-5 text-[#5c5a50] sm:block">{game.description}</span>
        </span>
    </Link>;
}

/** A tool in the catalogue: icon, name and what it answers. */
export function ToolCard({ href, icon: Icon, title, description, note }: { href: string; icon: LucideIcon; title: string; description: string; note?: string }) {
    return <Link href={href} viewTransition className={`${frame} items-start gap-3.5 p-4 sm:p-5`}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-areia text-terracota-escura transition-colors duration-200 group-hover:bg-ouro group-hover:text-mate-escuro"><Icon aria-hidden="true" className="card-art size-5" /></span>
        <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-2 font-serif text-lg font-bold leading-tight text-mate">{title}<ArrowRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-terracota-escura transition-transform duration-200 group-hover:translate-x-1" /></span>
            <span className="mt-1 block text-sm leading-5 text-[#5c5a50]">{description}</span>
            {note && <span className="mt-1.5 block text-xs font-semibold text-terracota-escura">{note}</span>}
        </span>
    </Link>;
}
