import { Link, router, usePage } from '@inertiajs/react';
import { CalendarDays, CalendarPlus, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import AdminPagination from '@/components/admin-pagination';
import AdSlot, { useAdActive } from '@/components/features/ad-slot';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';
import { getMunicipalityPreference } from '@/lib/location-preference';
import { cn } from '@/lib/utils';
import { EventCard, type AgendaEvent } from '@/components/portal/event-card';

type Props = {
    events: { data: AgendaEvent[]; total: number; links: { url: string | null; label: string; active: boolean }[] };
    holidays: { id: number; name: string; date: string; scope: string }[];
    filters: { periodo?: string; mes?: string; municipio?: string; categoria?: string; q?: string };
    place: { code: string; name: string; state: string } | null;
    range: { from: string; to: string | null };
    municipalities: { code: string; name: string; state: string }[];
    categories: { name: string; count: number }[];
};

const PATH = '/agenda-regional';
const longDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

export default function RegionalEvents({ events, holidays, filters, place, range, municipalities, categories }: Props) {
    const period = filters.periodo ?? 'proximos';
    const [near, setNear] = useState<{ code: string } | null>(null);
    useEffect(() => { const saved = getMunicipalityPreference(); if (saved) setNear({ code: saved.code }); }, []);
    const nearName = near && municipalities.find(item => item.code === near.code);
    const go = (changes: Record<string, string | undefined>) => router.get(PATH, Object.fromEntries(Object.entries({ ...filters, ...changes }).filter(([, value]) => value)), { preserveScroll: true });
    const submitHref = `/divulgue-seu-evento${Object.keys(filters).some(key => key !== 'periodo' || filters.periodo !== 'proximos') ? `?${new URLSearchParams(filters as Record<string, string>).toString()}` : ''}`;
    const { eventFormOpen } = usePage<{ eventFormOpen?: boolean }>().props;
    const submitLink = eventFormOpen && <Link href={submitHref} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-mate px-4 text-sm font-semibold text-mate hover:bg-areia"><CalendarPlus aria-hidden="true" className="size-4" />Divulgue seu evento</Link>;
    const adActive = useAdActive('agenda-inline');
    const split = adActive && events.data.length > 6 ? 6 : undefined;
    const activeFilters = [filters.municipio && place && { key: 'municipio', label: `${place.name}, ${place.state}` }, filters.categoria && { key: 'categoria', label: filters.categoria }, filters.q && { key: 'q', label: `“${filters.q}”` }].filter(Boolean) as { key: string; label: string }[];

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        go({ q: String(data.get('q') || '') || undefined, categoria: String(data.get('categoria') || '') || undefined, municipio: String(data.get('municipio') || '') || undefined, periodo: String(data.get('periodo') || 'proximos'), mes: String(data.get('mes') || '') || undefined });
    }

    const heading = period === 'fim-de-semana' ? 'Este fim de semana' : period === 'mes' ? new Date(`${filters.mes ?? range.from.slice(0, 7)}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : 'Próximos eventos';
    const chip = (active: boolean) => cn('inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold', active ? 'border-mate bg-mate text-creme' : 'border-linha-forte text-mate hover:bg-areia');

    return <>
        <PortalSeo title={place ? `Agenda de ${place.name} · Agenda Regional` : 'Agenda Regional: rodeios, festas e eventos do Sul'} description="Rodeios crioulos, festivais, festas municipais, feiras e encontros tradicionalistas, com data, local e fonte oficial conferidos." noindex={events.total === 0} />
        <PortalPageHero image="nossa-terra" eyebrow="Agenda Regional" title={place ? `Eventos em ${place.name}` : 'Agenda Regional'} intro="Rodeios, festivais, feiras e festas do Sul, sempre com o link da fonte oficial." icon={CalendarDays} />
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Agenda Regional', href: place ? PATH : undefined }, ...(place ? [{ label: place.name }] : [])]} />

        <section className="mx-auto max-w-5xl px-4 pb-12 sm:px-5">
            <nav aria-label="Período" className="-mx-4 overflow-x-auto px-4 pt-2 sm:mx-0 sm:px-0"><ul className="flex gap-2">
                <li><button type="button" onClick={() => go({ periodo: 'proximos', mes: undefined })} aria-pressed={period === 'proximos'} className={chip(period === 'proximos')}>Próximos</button></li>
                <li><button type="button" onClick={() => go({ periodo: 'fim-de-semana', mes: undefined })} aria-pressed={period === 'fim-de-semana'} className={chip(period === 'fim-de-semana')}>Este fim de semana</button></li>
                {nearName && filters.municipio !== nearName.code && <li><button type="button" onClick={() => go({ municipio: nearName.code })} className={chip(false)}><MapPin aria-hidden="true" className="size-4" />Perto de você: {nearName.name}</button></li>}
            </ul></nav>

            <details className="group mt-3 rounded-2xl border border-linha bg-papel" open={Boolean(filters.q || filters.categoria || filters.municipio || period === 'mes') || undefined}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 font-semibold text-mate [&::-webkit-details-marker]:hidden"><SlidersHorizontal aria-hidden="true" className="size-4" />Buscar e filtrar</summary>
                <form role="search" onSubmit={submit} className="grid gap-3 border-t border-linha p-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="portal-label sm:col-span-2 lg:col-span-3">Evento ou lugar<input name="q" type="search" defaultValue={filters.q} placeholder="Rodeio, festa, cidade…" className="portal-field mt-1.5" /></label>
                    <label className="portal-label">Município<select name="municipio" defaultValue={filters.municipio ?? ''} className="portal-field mt-1.5"><option value="">Todos</option>{municipalities.map(item => <option key={item.code} value={item.code}>{item.name}, {item.state}</option>)}</select></label>
                    <label className="portal-label">Categoria<select name="categoria" defaultValue={filters.categoria ?? ''} className="portal-field mt-1.5"><option value="">Todas</option>{categories.map(item => <option key={item.name} value={item.name}>{item.name} ({item.count})</option>)}</select></label>
                    <label className="portal-label">Período<select name="periodo" defaultValue={period} className="portal-field mt-1.5"><option value="proximos">Próximos</option><option value="fim-de-semana">Este fim de semana</option><option value="mes">Um mês</option></select></label>
                    <label className="portal-label">Mês (se escolher “um mês”)<input name="mes" type="month" defaultValue={filters.mes} className="portal-field mt-1.5" /></label>
                    <div className="flex items-end"><button className="portal-button inline-flex w-full items-center justify-center gap-2"><Search aria-hidden="true" className="size-4" />Buscar</button></div>
                </form>
            </details>

            {activeFilters.length > 0 && <ul aria-label="Filtros ativos" className="mt-3 flex flex-wrap gap-2">{activeFilters.map(item => <li key={item.key}><button type="button" onClick={() => go({ [item.key]: undefined })} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-areia px-3 text-sm font-semibold text-mate" aria-label={`Remover filtro ${item.label}`}>{item.label}<X aria-hidden="true" className="size-4" /></button></li>)}</ul>}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl font-bold text-mate first-letter:uppercase" aria-live="polite">{heading}<span className="ml-2 align-middle text-sm font-normal normal-case text-[#5c5a50]">{events.total} {events.total === 1 ? 'evento' : 'eventos'}</span></h2>{events.data.length > 0 && submitLink}</div>
            {events.data.length > 0
                ? <><ul className="mt-4 grid gap-3 md:grid-cols-2">{events.data.slice(0, split).map(event => <li key={event.id}><EventCard event={event} /></li>)}</ul>
                    {split !== undefined && <><AdSlot placement="agenda-inline" /><ul aria-label="Mais eventos" className="grid gap-3 md:grid-cols-2">{events.data.slice(split).map(event => <li key={event.id}><EventCard event={event} /></li>)}</ul></>}</>
                : <div className="mt-4 rounded-2xl bg-areia p-6 text-center"><CalendarDays aria-hidden="true" className="mx-auto size-8 text-terracota-escura" /><h3 className="mt-2 font-serif text-xl font-bold text-mate">Nenhum evento confirmado {period === 'fim-de-semana' ? 'para este fim de semana' : 'com esses filtros'}</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#5c5a50]">A agenda mostra só eventos com data, local e fonte conferidos. Veja todos os próximos ou envie de graça um evento que está faltando.</p><div className="mt-3 flex flex-wrap justify-center gap-2"><Link href={PATH} className="inline-flex min-h-11 items-center rounded-full border border-linha-forte px-4 font-semibold text-mate">Ver todos os próximos</Link>{submitLink}</div></div>}
            {events.links.length > 3 && <AdminPagination links={events.links} label="Paginação da agenda" />}

            {holidays.length > 0 && <aside aria-labelledby="agenda-holidays" className="mt-10 rounded-2xl border border-linha p-4"><h2 id="agenda-holidays" className="font-serif text-lg font-bold text-mate">Feriados no período</h2><ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">{holidays.map(holiday => <li key={holiday.id} className="flex gap-2"><span className="font-semibold text-terracota-escura">{longDate(holiday.date)}</span><span>{holiday.name}{holiday.scope === 'state' ? ' (estadual)' : ''}</span></li>)}</ul></aside>}
        </section>
    </>;
}
