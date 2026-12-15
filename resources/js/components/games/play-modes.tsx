import { Link } from '@inertiajs/react';
import { Bot, Users } from 'lucide-react';

const card = 'flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3';

/** The two ways to play Truco: here against the computer, or at an online table with a friend. */
export default function PlayModes() {
    return <nav aria-label="Modalidades" className="mb-4">
        <ul className="grid gap-3 sm:grid-cols-2">
            <li><a href="#feature-area-title" aria-current="page" className={`${card} border-[#31453b] bg-[#31453b] text-white`}><Bot aria-hidden="true" className="h-6 w-6 shrink-0" /><span><span className="block font-semibold">Jogar contra o computador</span><span className="block text-sm text-[#dbe0d8]">Aqui mesmo, sem cadastro</span></span></a></li>
            <li><Link href="/jogos/mesas/nova" className={`${card} border-[#cfc4b2] bg-white text-[#31453b] hover:border-[#31453b]`}><Users aria-hidden="true" className="h-6 w-6 shrink-0" /><span><span className="block font-semibold">Jogar com um amigo</span><span className="block text-sm text-[#5c5a50]">Mesa online privada, por convite</span></span></Link></li>
        </ul>
    </nav>;
}
