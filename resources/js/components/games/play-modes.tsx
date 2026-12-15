import { Link } from '@inertiajs/react';
import { Armchair, Bot, Swords, Trophy, Users } from 'lucide-react';

const card = 'flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3';

/** The ways to play Truco: here against the computer, in the hall with whoever is there, or with a friend. */
export default function PlayModes({ hall, ranking, tournaments }: { hall: boolean; ranking: boolean; tournaments: boolean }) {
    return <nav aria-label="Modalidades" className="mb-4">
        <ul className={`grid gap-3 ${hall ? 'md:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <li><a href="#feature-area-title" aria-current="page" className={`${card} border-[#31453b] bg-[#31453b] text-white`}><Bot aria-hidden="true" className="h-6 w-6 shrink-0" /><span><span className="block font-semibold">Jogar contra o computador</span><span className="block text-sm text-[#dbe0d8]">Aqui mesmo, sem cadastro</span></span></a></li>
            {hall && <li><Link href="/jogos/salao" className={`${card} border-[#cfc4b2] bg-white text-[#31453b] hover:border-[#31453b]`}><Armchair aria-hidden="true" className="h-6 w-6 shrink-0" /><span><span className="block font-semibold">Salão do Truco</span><span className="block text-sm text-[#5c5a50]">Mesas abertas, com quem estiver por lá</span></span></Link></li>}
            <li><Link href="/jogos/mesas/nova" className={`${card} border-[#cfc4b2] bg-white text-[#31453b] hover:border-[#31453b]`}><Users aria-hidden="true" className="h-6 w-6 shrink-0" /><span><span className="block font-semibold">Jogar com um amigo</span><span className="block text-sm text-[#5c5a50]">Mesa online privada, por convite</span></span></Link></li>
        </ul>
        {tournaments && <Link href="/jogos/campeonatos" className="mr-6 mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-[#31453b] underline underline-offset-4"><Swords aria-hidden="true" className="h-5 w-5" />Campeonatos</Link>}
        {ranking && <Link href="/jogos/classificacao" className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-[#31453b] underline underline-offset-4"><Trophy aria-hidden="true" className="h-5 w-5" />Ver a classificação</Link>}
    </nav>;
}
