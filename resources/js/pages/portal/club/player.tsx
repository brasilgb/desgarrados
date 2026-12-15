import { Link } from '@inertiajs/react';
import { Gamepad2 } from 'lucide-react';
import PlayerAvatar from '@/components/club/player-avatar';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import Achievements from '@/components/tournaments/achievements';
import { joinedLabel } from '@/lib/club/nickname';
import type { Achievement } from '@/lib/games/tournaments';

type Props = { achievements: Achievement[]; player: { nickname: string; joined_at: string | null; location: string | null } };

/** Public card of a player. Carries only what the player chose to show: never name or e-mail. */
export default function PublicPlayer({ player, achievements }: Props) {
    const joined = joinedLabel(player.joined_at);

    return <>
        <PortalSeo title={`${player.nickname} · Clube Desgarrados`} description={`Perfil de ${player.nickname} no Clube Desgarrados.`} noindex />
        <header className="bg-[#31453b] px-5 pb-10 pt-10 text-[#f5f0e6] md:pt-14">
            <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                <PlayerAvatar nickname={player.nickname} size="lg" className="ring-4 ring-[#f5f0e6]/15" />
                <div className="min-w-0">
                    <p className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-[#d4a476] sm:justify-start"><Gamepad2 aria-hidden="true" className="h-4 w-4" />Clube Desgarrados</p>
                    <h1 className="mt-2 break-words font-serif text-3xl font-bold md:text-4xl">{player.nickname}</h1>
                    <p className="mt-2 text-[#dbe0d8]">{[joined && `No Clube desde ${joined}`, player.location].filter(Boolean).join(' · ')}</p>
                </div>
            </div>
        </header>
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Jogos', href: '/jogos' }, { label: player.nickname }]} />
        <section className="mx-auto max-w-4xl px-5 pb-14 pt-4">
            <p className="leading-7 text-[#3c3a31]">Este é o perfil público de um jogador do Clube Desgarrados.</p>
            {achievements.length > 0 && <div className="mt-6"><h2 className="mb-3 font-serif text-2xl font-bold text-[#31453b]">Conquistas</h2><Achievements items={achievements} /></div>}
            <Link href="/jogos" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#31453b] px-5 text-sm font-semibold text-white">Ver os jogos</Link>
        </section>
    </>;
}
