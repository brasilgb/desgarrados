import { Link, usePage } from '@inertiajs/react';
import { CalendarDays, CalendarPlus, Clock, ExternalLink, MapPin, MessageCircle, TriangleAlert, User } from 'lucide-react';
import AdSlot from '@/components/features/ad-slot';
import JsonLd from '@/components/json-ld';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import SeeAlso, { type SeeAlsoLink } from '@/components/portal/see-also';
import { absoluteUrl } from '@/lib/seo';
import { EventCard, statusLabel, type AgendaEvent } from '@/components/portal/event-card';

type Event = {
    name: string; slug: string; description: string | null; category: string; municipality: string; state: string; venue: string | null; address: string | null;
    starts_on: string; starts_at_time: string | null; ends_on: string | null; ends_at_time: string | null; organizer: string | null;
    source_name: string; source_url: string | null; verified_at: string; additional_url: string | null; event_status: string; admission: 'free' | 'paid' | null; updated_at: string;
};
const date = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const schemaStatus: Record<string, string> = { scheduled: 'EventScheduled', cancelled: 'EventCancelled', rescheduled: 'EventRescheduled', postponed: 'EventPostponed' };
/** Brazil has no daylight saving time since 2019: São Paulo is always -03:00. */
const iso = (day: string, time: string | null) => (time ? `${day}T${time.slice(0, 5)}:00-03:00` : day);

export default function RegionalEvent({ event, image = null, related = [], seeAlso = [] }: { event: Event; seeAlso?: SeeAlsoLink[]; image?: { url: string; width: number | null; height: number | null } | null; related?: AgendaEvent[] }) {
    const { appUrl, eventFormOpen } = usePage<{ appUrl?: string; eventFormOpen?: boolean }>().props;
    const url = absoluteUrl(appUrl, `/agenda-regional/${event.slug}`);
    const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${event.name} — ${new Date(`${event.starts_on}T12:00:00`).toLocaleDateString('pt-BR')} em ${event.municipality}/${event.state}: ${url}`)}`;
    const notice = statusLabel[event.event_status];
    const place = [event.venue, event.address].filter(Boolean).join(' · ');

    return <>
        <PortalSeo title={`${event.name} · ${event.municipality}/${event.state}`} description={event.description ?? `${event.category} em ${event.municipality}/${event.state}, ${new Date(`${event.starts_on}T12:00:00`).toLocaleDateString('pt-BR')}. Fonte: ${event.source_name}.`} type="article" image={image?.url} imageAlt={image ? `Imagem de divulgação: ${event.name}` : undefined} />
        {/* Only what the agenda knows: no prices, ratings or performers invented for the search engines. */}
        <JsonLd id="event" schema={{
            '@type': 'Event', image: image ? absoluteUrl(appUrl, image.url) : undefined, name: event.name, description: event.description,
            startDate: iso(event.starts_on, event.starts_at_time), endDate: event.ends_on || event.ends_at_time ? iso(event.ends_on ?? event.starts_on, event.ends_at_time) : undefined,
            eventStatus: `https://schema.org/${schemaStatus[event.event_status] ?? 'EventScheduled'}`, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
            location: { '@type': 'Place', name: event.venue ?? `${event.municipality}/${event.state}`, address: { '@type': 'PostalAddress', streetAddress: event.address ?? undefined, addressLocality: event.municipality, addressRegion: event.state, addressCountry: 'BR' } },
            organizer: event.organizer ? { '@type': 'Organization', name: event.organizer } : undefined,
            isAccessibleForFree: event.admission === 'free' ? true : event.admission === 'paid' ? false : undefined,
            url,
        }} />
        <article className="mx-auto max-w-3xl px-4 py-10 sm:px-5 md:py-14">
            <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Agenda Regional', href: '/agenda-regional' }, { label: event.name }]} />
            {notice && <p role="status" className={`mt-6 flex items-start gap-2 rounded-2xl p-4 font-semibold ${event.event_status === 'cancelled' ? 'bg-[#8a2b20] text-white' : 'bg-ouro text-mate-escuro'}`}><TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />{event.event_status === 'cancelled' ? 'Este evento foi cancelado, segundo a fonte.' : `Evento ${notice.toLowerCase()}: confira a nova data na fonte oficial.`}</p>}
            <p className="mt-6 text-xs font-bold uppercase tracking-[.2em] text-terracota-escura">{event.category}</p>
            <h1 className="mt-2 font-serif text-3xl font-bold leading-tight text-mate md:text-5xl">{event.name}</h1>
            <dl className="mt-6 grid gap-3 rounded-2xl bg-areia p-4 text-sm sm:grid-cols-2">
                <div className="flex gap-2"><dt><CalendarDays aria-label="Data" className="size-5 text-terracota-escura" /></dt><dd className="first-letter:uppercase">{date(event.starts_on)}{event.ends_on && event.ends_on !== event.starts_on && <> a {date(event.ends_on)}</>}</dd></div>
                {event.starts_at_time && <div className="flex gap-2"><dt><Clock aria-label="Horário" className="size-5 text-terracota-escura" /></dt><dd>{event.starts_at_time.slice(0, 5)}{event.ends_at_time && <> às {event.ends_at_time.slice(0, 5)}</>}</dd></div>}
                <div className="flex gap-2"><dt><MapPin aria-label="Local" className="size-5 text-terracota-escura" /></dt><dd>{place && <>{place}<br /></>}{event.municipality}, {event.state}</dd></div>
                {event.organizer && <div className="flex gap-2"><dt><User aria-label="Organização" className="size-5 text-terracota-escura" /></dt><dd>{event.organizer}</dd></div>}
                {event.admission && <div className="flex gap-2 sm:col-span-2"><dt className="font-semibold">Entrada:</dt><dd>{event.admission === 'free' ? 'gratuita, segundo a fonte' : 'paga, segundo a fonte'}</dd></div>}
            </dl>
            {image && <img src={image.url} width={image.width ?? undefined} height={image.height ?? undefined} alt={`Imagem de divulgação: ${event.name}`} className="mt-6 h-auto max-h-[36rem] w-full rounded-2xl object-contain" />}
            {event.description && <p className="mt-6 text-lg leading-8 text-[#4d4a42]">{event.description}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia"><MessageCircle aria-hidden="true" className="size-4" />WhatsApp<span className="sr-only"> (abre em nova janela)</span></a>
                {event.event_status !== 'cancelled' && <a href={`/agenda-regional/${event.slug}/calendario.ics`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia"><CalendarPlus aria-hidden="true" className="size-4" />Adicionar ao calendário</a>}
                {event.additional_url && <a href={event.additional_url} target="_blank" rel="noopener noreferrer" className="portal-button inline-flex items-center gap-2 rounded-full">Site oficial<ExternalLink aria-hidden="true" className="size-4" /><span className="sr-only"> (abre em nova janela)</span></a>}
            </div>
            <p className="mt-6 text-sm text-[#5c5a50]">Fonte: {event.source_url ? <a href={event.source_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-mate underline">{event.source_name}</a> : event.source_name} · conferido em {new Date(`${event.verified_at}T12:00:00`).toLocaleDateString('pt-BR')}. Datas e locais podem mudar: confirme com a organização antes de sair de casa.</p>
            {eventFormOpen && <p className="mt-2"><Link href={`/agenda-regional/${event.slug}/corrigir`} className="inline-flex min-h-11 items-center text-sm font-semibold text-mate underline">Informar correção ou cancelamento</Link></p>}
            <SeeAlso links={seeAlso} />
            <AdSlot placement="event-after-content" />
        </article>
        {related.length > 0 && <section aria-labelledby="related-events" className="bg-areia px-4 py-10 sm:px-5"><div className="mx-auto max-w-3xl"><h2 id="related-events" className="font-serif text-2xl font-bold text-mate">Outros eventos</h2><ul className="mt-4 grid gap-3">{related.map(item => <li key={item.id}><EventCard event={item} /></li>)}</ul><Link href="/agenda-regional" className="mt-4 inline-flex min-h-11 items-center font-semibold text-mate underline">Ver agenda completa</Link></div></section>}
    </>;
}
