import { Gamepad2 } from 'lucide-react';
import type { PropsWithChildren, ReactNode } from 'react';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';

/** Frame of the pages of the online tables: short header, so the table fits on phones. */
export default function TableShell({ title, intro, path, children }: PropsWithChildren<{ title: string; intro?: ReactNode; path: string }>) {
    return <>
        <PortalSeo title={title} description="Mesa online privada do Clube Desgarrados." path={path} noindex />
        <header className="bg-[#31453b] px-5 py-6 text-[#f5f0e6] md:py-8">
            <div className="mx-auto max-w-5xl">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-[#d4a476]"><Gamepad2 aria-hidden="true" className="h-4 w-4" />Truco Gaúcho · mesa online</p>
                <h1 className="mt-2 font-serif text-2xl font-bold leading-tight text-balance md:text-4xl">{title}</h1>
                {intro && <p className="mt-2 max-w-3xl leading-7 text-[#dbe0d8]">{intro}</p>}
            </div>
        </header>
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Jogos', href: '/jogos' }, { label: 'Truco Gaúcho', href: '/jogos/truco-gaucho' }, { label: 'Mesa online' }]} />
        <section className="mx-auto max-w-5xl px-3 pb-12 pt-4 sm:px-5">{children}</section>
    </>;
}

export const primaryButton = 'min-h-12 bg-[#31453b] px-6 text-base font-semibold text-white hover:bg-[#26382f]';
export const secondaryButton = 'min-h-12 border-[#cfc4b2] bg-white px-5 text-base font-semibold text-[#31453b] hover:border-[#31453b] hover:bg-white';

export function Notice({ tone = 'info', children }: PropsWithChildren<{ tone?: 'info' | 'warning' }>) {
    return <p role={tone === 'warning' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm font-semibold leading-6 ${tone === 'warning' ? 'border-2 border-[#bb623e] bg-[#fbf3ec] text-[#5e2f1a]' : 'bg-[#f3ede1] text-[#31453b]'}`}>{children}</p>;
}

export const rulesLabel = (config: { target: number; flor: boolean }) => `${config.target} tentos, ${config.flor ? 'com flor' : 'sem flor'}`;
