import { Link } from '@inertiajs/react';
import { ArrowLeft, CalendarPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';

/** The frame of the small pages around a request: title, text and the way back to the agenda. */
export default function SubmissionPage({ title, intro, back, children }: { title: string; intro?: string; back: string; children: ReactNode }) {
    return <>
        <PortalSeo title={title} noindex />
        <PortalPageHero image="nossa-terra" width="text" eyebrow="Agenda Regional" title={title} intro={intro} icon={CalendarPlus} />
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-5">
            {children}
            <p><Link href={back} className="inline-flex min-h-11 items-center gap-2 font-semibold text-mate underline"><ArrowLeft aria-hidden="true" className="size-4" />{back.startsWith('/agenda-regional/') ? 'Voltar ao evento' : 'Voltar à agenda'}</Link></p>
        </div>
    </>;
}
