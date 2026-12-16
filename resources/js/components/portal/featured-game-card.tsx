import { Link } from '@inertiajs/react';
import { Armchair, Play, Swords, Trophy, type LucideIcon } from 'lucide-react';
import { TrucoIllustration } from '@/components/portal/game-illustration';

/** Ways into Truco that are open now (App\Support\Games\TrucoAccess). */
export type TrucoAccess = { onlineTables: boolean; hall: boolean; ranking: boolean; tournaments: boolean };

/** Main highlight of the home page and of the games: play now, or go to the hall, the classification and the championships. */
export default function FeaturedGameCard({ access, className = '' }: { access: TrucoAccess; className?: string }) {
    const ways: { href: string; label: string; icon: LucideIcon; open: boolean }[] = [
        { href: '/jogos/salao', label: 'Salão', icon: Armchair, open: access.hall },
        { href: '/jogos/classificacao', label: 'Classificação', icon: Trophy, open: access.ranking },
        // The page of the championships also works while none is published, as long as the online tables are on.
        { href: '/jogos/campeonatos', label: 'Campeonatos', icon: Swords, open: access.onlineTables || access.tournaments },
    ];
    const open = ways.filter(way => way.open);

    return <section aria-labelledby="truco-title" className={`relative grid overflow-hidden rounded-3xl bg-mate text-creme sm:grid-cols-[1.15fr_1fr] sm:items-center ${className}`}>
        <div className="order-2 p-5 pt-2 sm:order-1 sm:p-7 lg:p-9">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-ouro">Truco Gaúcho</p>
            <h2 id="truco-title" className="mt-1 font-serif text-3xl font-bold leading-[1.08] text-balance md:text-4xl lg:text-5xl">Bah, vamos de truco?</h2>
            <p className="mt-2 max-w-md leading-6 text-[#dfe6dd] md:mt-3">Envido, flor e retruco contra o computador, sem cadastro{access.onlineTables ? '. Ou numa mesa online, com outras pessoas.' : '.'}</p>
            <Link href="/jogos/truco-gaucho" className="portal-cta mt-4 w-full sm:w-auto md:mt-6"><Play aria-hidden="true" className="size-5 fill-current" />Jogar Truco Gaúcho</Link>
            {open.length > 0 && <nav aria-label="Truco com outras pessoas" className="mt-3 flex flex-wrap gap-2">
                {open.map(way => <Link key={way.href} href={way.href} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ouro/50 px-3.5 text-sm font-semibold text-creme transition-colors duration-200 hover:border-ouro hover:bg-mate-escuro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ouro"><way.icon aria-hidden="true" className="size-4 text-ouro" />{way.label}</Link>)}
            </nav>}
        </div>
        <TrucoIllustration className="order-1 mx-auto h-32 w-auto max-w-full pt-3 sm:order-2 sm:h-auto sm:w-full sm:p-4 tiny:h-24" />
    </section>;
}
