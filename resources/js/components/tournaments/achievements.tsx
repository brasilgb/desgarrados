import { Link } from '@inertiajs/react';
import { Medal, Trophy } from 'lucide-react';
import { day, type Achievement } from '@/lib/games/tournaments';

/** Symbolic titles. They are worth nothing anywhere else. */
export default function Achievements({ items }: { items: Achievement[] }) {
    return <ul className="grid gap-3 sm:grid-cols-2">{items.map(item => <li key={item.slug} className="flex items-center gap-3 rounded-2xl border border-[#ded5c5] bg-white p-4">
        <span className={`grid size-12 shrink-0 place-items-center rounded-full ${item.kind === 'champion' ? 'bg-[#d9a441] text-[#3a2a08]' : 'bg-[#c9c6bd] text-[#33322d]'}`}>{item.kind === 'champion' ? <Trophy aria-hidden="true" className="h-6 w-6" /> : <Medal aria-hidden="true" className="h-6 w-6" />}</span>
        <div className="min-w-0"><p className="font-semibold text-[#31453b]">{item.label}</p><Link href={`/jogos/campeonatos/${item.slug}`} className="block break-words text-sm font-semibold text-[#3c3a31] underline underline-offset-4">{item.tournament}</Link><p className="text-sm text-[#5c5a50]">{item.format} · {day(item.at)}</p></div>
    </li>)}</ul>;
}
