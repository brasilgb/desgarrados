import { Link, usePage } from '@inertiajs/react';
import { Users } from 'lucide-react';
import PlayerAvatar from '@/components/club/player-avatar';
import type { Auth } from '@/types';

const primary = 'inline-flex min-h-11 items-center justify-center rounded-full bg-mate px-5 text-sm font-semibold text-white hover:bg-mate-escuro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota';
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-full border border-linha-forte bg-white px-5 text-sm font-semibold text-mate hover:border-mate focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota';

/**
 * Discreet entry to the games community on the games index, after the games. Signing in or up is
 * offered, never required, and nothing opens by itself.
 */
export default function ClubAccess() {
    const { auth } = usePage<{ auth: Auth }>().props;
    const nickname = auth.player?.nickname ?? null;

    return <section id="clube" aria-labelledby="club-title" className="mt-2 flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-linha bg-papel p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
            {nickname ? <PlayerAvatar nickname={nickname} size="sm" /> : <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-areia text-mate"><Users aria-hidden="true" className="size-5" /></span>}
            <div className="min-w-0">
                <h2 id="club-title" className="font-serif text-lg font-bold text-mate">Clube Desgarrados</h2>
                <p className="text-sm leading-5 text-[#625f55]">{nickname ? <>Você entrou como <strong className="break-all text-mate">{nickname}</strong>.</> : 'Jogue à vontade sem conta. Com uma conta, você reserva o seu apelido e joga com outras pessoas.'}</p>
            </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
            {nickname ? <Link href="/clube/perfil" className={primary}>Meu perfil</Link>
                : !auth.user && <>
                    <Link href="/login" className={secondary}>Entrar</Link>
                    <Link href="/clube/cadastro" className={primary}>Criar conta</Link>
                </>}
        </div>
    </section>;
}
