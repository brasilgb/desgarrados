import { Link, usePage } from '@inertiajs/react';
import { Users } from 'lucide-react';
import PlayerAvatar from '@/components/club/player-avatar';
import type { Auth } from '@/types';

const primary = 'inline-flex min-h-11 items-center justify-center rounded-full bg-[#31453b] px-5 text-sm font-semibold text-white hover:bg-[#26382f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]';
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-full border border-[#cfc4b2] bg-white px-5 text-sm font-semibold text-[#31453b] hover:border-[#31453b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]';

/**
 * Discreet entry to the games community on the games index. Playing comes first; signing in or up is
 * offered, never required, and nothing opens by itself.
 */
export default function ClubAccess({ playHref }: { playHref: string }) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const nickname = auth.player?.nickname ?? null;

    return <section id="clube" aria-labelledby="club-title" className="mt-2 flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
            {nickname ? <PlayerAvatar nickname={nickname} size="sm" /> : <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e8dfcf] text-[#31453b]"><Users aria-hidden="true" className="size-5" /></span>}
            <div className="min-w-0">
                <h2 id="club-title" className="font-serif text-lg font-bold text-[#31453b]">Clube Desgarrados</h2>
                <p className="text-sm leading-5 text-[#625f55]">{nickname ? <>Você entrou como <strong className="break-all text-[#31453b]">{nickname}</strong>.</> : 'Jogue à vontade sem conta. Com uma conta, você reserva seu apelido para as mesas online que vêm por aí.'}</p>
            </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
            <Link href={playHref} className={primary}>Jogar agora</Link>
            {nickname ? <Link href="/clube/perfil" className={secondary}>Meu perfil</Link>
                : !auth.user && <>
                    <Link href="/login" className={secondary}>Entrar</Link>
                    <Link href="/clube/cadastro" className={secondary}>Criar conta</Link>
                </>}
        </div>
    </section>;
}
