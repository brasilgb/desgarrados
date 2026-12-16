import { Link } from '@inertiajs/react';
import { CalendarRange, Clock, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AgendaEvent = { id: number; name: string; slug: string; category: string; municipality: string; municipality_code: number | null; state: string; venue: string | null; starts_on: string; starts_at_time: string | null; ends_on: string | null; ends_at_time: string | null; event_status: string; admission: 'free' | 'paid' | null; is_featured: boolean };

const PATH = '/agenda-regional';
const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const longDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
export const statusLabel: Record<string, string> = { cancelled: 'Cancelado', rescheduled: 'Remarcado', postponed: 'Adiado' };

/** One event in a list: the date first, then what, where and the situation. */
export function EventCard({ event }: { event: AgendaEvent }) {
    const [, month, day] = event.starts_on.split('-').map(Number);
    const cancelled = event.event_status === 'cancelled';

    return <Link href={`${PATH}/${event.slug}`} className="portal-card group flex h-full items-start gap-4 rounded-2xl border border-linha bg-papel p-4">
        <time dateTime={event.starts_on} className="grid w-14 shrink-0 overflow-hidden rounded-xl bg-areia text-center"><span className="bg-terracota-escura py-0.5 text-xs font-bold uppercase text-white">{months[month - 1]}</span><span className="py-1 font-serif text-2xl font-bold text-mate">{day}</span></time>
        <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold"><span className="text-terracota-escura">{event.category}</span>
                {statusLabel[event.event_status] && <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', cancelled ? 'bg-[#8a2b20] text-white' : 'bg-ouro text-mate-escuro')}>{statusLabel[event.event_status]}</span>}
                {event.admission === 'free' && <span className="rounded-full border border-linha-forte px-2 py-0.5 text-[11px] text-[#5c5a50]">Gratuito</span>}</span>
            <span className={cn('mt-1 block font-serif text-lg font-bold leading-tight text-mate', cancelled && 'line-through decoration-1')}>{event.name}</span>
            <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[#5c5a50]">
                <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" className="size-4 shrink-0" />{event.municipality}, {event.state}</span>
                {event.ends_on && event.ends_on !== event.starts_on && <span className="inline-flex items-center gap-1"><CalendarRange aria-hidden="true" className="size-4 shrink-0" />até {longDate(event.ends_on)}</span>}
                {event.starts_at_time && <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" className="size-4 shrink-0" />{event.starts_at_time.slice(0, 5)}</span>}
            </span>
        </span>
    </Link>;
}
