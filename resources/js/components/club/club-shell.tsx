import { Link, usePage } from '@inertiajs/react';
import { Gamepad2, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import PlayerAvatar from '@/components/club/player-avatar';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import type { Auth } from '@/types';

const TABS = [
    { href: '/clube/perfil', label: 'Perfil' },
    { href: '/clube/partidas', label: 'Minhas partidas' },
    { href: '/clube/campeonatos', label: 'Meus campeonatos' },
    { href: '/clube/conta', label: 'Conta e segurança' },
] as const;

/** Frame of the player's private pages: portal header style, tabs and the way back to the games. */
export default function ClubShell({ title, nickname, children }: { title: string; nickname: string; children: ReactNode }) {
    const { url, props } = usePage<{ auth: Auth }>();
    const notices = props.auth.player?.notices ?? 0;
    const path = url.split(/[?#]/)[0];

    return <>
        <PortalSeo title={`${title} · Clube Desgarrados`} noindex />
        <header className="bg-[#31453b] px-5 pb-8 pt-8 text-[#f5f0e6] md:pb-10 md:pt-12">
            <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-4">
                <PlayerAvatar nickname={nickname} size="lg" className="ring-4 ring-[#f5f0e6]/15" />
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-[#d4a476]"><Gamepad2 aria-hidden="true" className="h-4 w-4" />Clube Desgarrados</p>
                    <h1 className="mt-2 break-words font-serif text-3xl font-bold md:text-4xl">{nickname}</h1>
                </div>
            </div>
        </header>
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Jogos', href: '/jogos' }, { label: title }]} />
        <div className="mx-auto max-w-4xl px-5 pb-14 pt-2">
            <nav aria-label="Área do jogador" className="flex flex-wrap items-center gap-2 border-b border-[#ded5c5] pb-3">
                {TABS.map(tab => <Link key={tab.href} href={tab.href} aria-current={path === tab.href ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e] ${path === tab.href ? 'bg-[#31453b] text-white' : 'text-[#31453b] hover:bg-[#e8dfcf]'}`}>{tab.label}{tab.href === '/clube/campeonatos' && notices > 0 && <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-[#8f2f1c] px-1.5 text-xs leading-6 text-white">{notices > 99 ? '99+' : notices}<span className="sr-only"> {notices === 1 ? 'aviso novo' : 'avisos novos'}</span></span>}</Link>)}
                <Link href="/jogos" className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-[#31453b] hover:bg-[#e8dfcf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]">Jogar agora</Link>
                <Link href="/logout" method="post" as="button" className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-stone-700 hover:bg-[#e8dfcf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]"><LogOut aria-hidden="true" className="size-4" />Sair</Link>
            </nav>
            {children}
        </div>
    </>;
}

/** Card section used by the club pages. */
export function ClubSection({ id, title, description, children, tone = 'default' }: { id: string; title: string; description?: ReactNode; children: ReactNode; tone?: 'default' | 'danger' }) {
    return <section aria-labelledby={id} className={`mt-6 rounded-2xl border p-5 sm:p-7 ${tone === 'danger' ? 'border-[#e2b9a8] bg-[#fbf3ef]' : 'border-[#ded5c5] bg-[#fbf8f1]'}`}>
        <h2 id={id} className={`font-serif text-2xl font-bold ${tone === 'danger' ? 'text-[#7e2f1b]' : 'text-[#31453b]'}`}>{title}</h2>
        {description && <div className="mt-1 text-sm leading-6 text-[#625f55]">{description}</div>}
        <div className="mt-5">{children}</div>
    </section>;
}
