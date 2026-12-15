import { Gamepad2 } from 'lucide-react';
import type { PropsWithChildren, ReactNode } from 'react';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';

/** Frame of the pages of the online tables: short header, so the table fits on phones. */
export default function TableShell({ title, intro, path, eyebrow = 'Truco Gaúcho · mesa online', crumb = 'Mesa online', description = 'Mesa online do Clube Desgarrados.', indexable = false, compact = false, children }: PropsWithChildren<{ title: string; intro?: ReactNode; path: string; eyebrow?: string; crumb?: string; description?: string; /** Only the hall: a table exists just for who sits at it. */ indexable?: boolean; /** During a match, phones keep only the title. */ compact?: boolean }>) {
    return <>
        <PortalSeo title={title} description={description} path={path} noindex={!indexable} />
        <header className={`bg-[#31453b] px-5 text-[#f5f0e6] md:py-8 ${compact ? 'py-2 tiny:py-1 landscape-short:sr-only' : 'py-6'}`}>
            <div className="mx-auto max-w-5xl">
                <p className={`items-center gap-2 text-xs ${compact ? 'hidden md:flex' : 'flex'} font-bold uppercase tracking-[.22em] text-[#d4a476]`}><Gamepad2 aria-hidden="true" className="h-4 w-4" />{eyebrow}</p>
                <h1 className={`font-serif font-bold leading-tight text-balance md:mt-2 md:text-4xl ${compact ? 'text-lg' : 'mt-2 text-2xl'}`}>{title}</h1>
                {intro && <p className="mt-2 max-w-3xl leading-7 text-[#dbe0d8]">{intro}</p>}
            </div>
        </header>
        <div className={compact ? 'hidden md:block' : undefined}><PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Jogos', href: '/jogos' }, { label: 'Truco Gaúcho', href: '/jogos/truco-gaucho' }, { label: crumb }]} /></div>
        <section className={`mx-auto max-w-5xl pb-12 sm:px-5 ${compact ? 'px-2 pt-2 md:pt-4' : 'px-3 pt-4'}`}>{children}</section>
    </>;
}

export const primaryButton = 'min-h-12 bg-[#31453b] px-6 text-base font-semibold text-white hover:bg-[#26382f]';
export const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#cfc4b2] bg-white text-[#31453b] hover:border-[#31453b] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]';
export const secondaryButton = 'min-h-12 border-[#cfc4b2] bg-white px-5 text-base font-semibold text-[#31453b] hover:border-[#31453b] hover:bg-white';

export function Notice({ tone = 'info', children }: PropsWithChildren<{ tone?: 'info' | 'warning' }>) {
    return <p role={tone === 'warning' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm font-semibold leading-6 ${tone === 'warning' ? 'border-2 border-[#bb623e] bg-[#fbf3ec] text-[#5e2f1a]' : 'bg-[#f3ede1] text-[#31453b]'}`}>{children}</p>;
}

export const rulesLabel = (config: { target: number; flor: boolean }) => `${config.target} tentos, ${config.flor ? 'com flor' : 'sem flor'}`;
