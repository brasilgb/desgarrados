import { Link } from '@inertiajs/react';
import { Armchair } from 'lucide-react';
import type { LobbyTable } from '#games-core/transports/protocol.ts';
import PlayerAvatar from '@/components/club/player-avatar';
import ReportDialog, { type ReportReason } from '@/components/games/report-dialog';
import { rulesLabel } from '@/components/games/table-shell';
import { since } from '@/lib/games/lobby-feed';

type Props = {
    tables: LobbyTable[];
    now: number;
    /** Null for who must sign in first. */
    onSit: ((table: LobbyTable) => void) | null;
    /** Table whose seat is being asked for. */
    asking: string | null;
    disabled: boolean;
    reasons: ReportReason[];
};

const seat = 'inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#31453b] px-5 font-semibold text-white hover:bg-[#26382f] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]';

/** Tables with a free seat: who is there, the rules and one button. */
export function OpenTables({ tables, now, onSit, asking, disabled, reasons }: Props) {
    return <ul className="grid gap-3 sm:grid-cols-2">
        {tables.map(table => <li key={table.room} className="flex flex-col gap-3 rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-4 motion-safe:animate-in motion-safe:fade-in">
            <div className="flex items-center gap-3">
                <PlayerAvatar nickname={table.host} size="sm" />
                <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-[#31453b]">{table.host}</h3>
                    <p className="text-sm text-[#5c5a50]"><strong className="font-semibold text-[#31453b]">{formatLabel(table.format)}</strong> · {rulesLabel(table.config as { target: number; flor: boolean })}</p>
                </div>
                {onSit && <ReportDialog compact room={table.room} seat={0} nickname={table.host} reasons={reasons} />}
            </div>
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-[#5c5a50]">{table.seats > 2 && <Places taken={table.taken} seats={table.seats} />}{table.status === 'starting' ? (table.taken < table.seats ? 'Só falta um convidado' : 'Mesa completa, já vai começar') : table.seats > 2 ? since(table.since, now) : `Aguardando jogador · ${since(table.since, now)}`}</p>
                {table.status === 'waiting' && (onSit
                    ? <button type="button" disabled={disabled} aria-busy={asking === table.room || undefined} aria-label={`Sentar na mesa de ${table.host}`} onClick={() => onSit(table)} className={seat}><Armchair aria-hidden="true" className="h-4 w-4" />{asking === table.room ? 'Sentando…' : 'Sentar'}</button>
                    : <Link href="/login" aria-label={`Entrar na conta para sentar na mesa de ${table.host}`} className={seat}><Armchair aria-hidden="true" className="h-4 w-4" />Sentar</Link>)}
            </div>
        </li>)}
    </ul>;
}

/** Places taken at a table of pairs: the number and one mark each. */
function Places({ taken, seats }: { taken: number; seats: number }) {
    return <span className="mr-2 inline-flex items-center gap-1.5 font-semibold text-[#31453b]"><span aria-hidden="true" className="inline-flex gap-0.5">{Array.from({ length: seats }, (_, index) => <span key={index} className={`size-2.5 rounded-full border border-[#31453b] ${index < taken ? 'bg-[#31453b]' : ''}`} />)}</span>{taken} de {seats} lugares</span>;
}

export const formatLabel = (format: LobbyTable['format']) => (format === 'duplas' ? 'Em duplas' : 'Individual');

/** Tables one can only see: being played or just ended. */
export function OtherTables({ tables, now }: { tables: LobbyTable[]; now: number }) {
    return <ul className="divide-y divide-[#e2d9c9] rounded-2xl border border-[#ded5c5] bg-white">
        {tables.map(table => <li key={table.room} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <PlayerAvatar nickname={table.host} size="sm" className="size-8 text-xs" />
            <p className="min-w-0 flex-1 text-sm text-[#5c5a50]"><span className="block truncate font-semibold text-[#31453b]">Mesa de {table.host}</span>{formatLabel(table.format)} · {rulesLabel(table.config as { target: number; flor: boolean })}</p>
            <p className="shrink-0 text-right text-sm text-[#5c5a50]"><span className={`block font-semibold ${table.status === 'playing' ? 'text-[#31453b]' : ''}`}>{table.status === 'playing' ? 'Em andamento' : 'Encerrada'}</span>{since(table.since, now)}</p>
        </li>)}
    </ul>;
}

export function TablesSkeleton() {
    return <div role="status" aria-label="Carregando as mesas" className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map(index => <div key={index} className="h-[8.25rem] rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-4 motion-safe:animate-pulse">
            <div className="flex items-center gap-3"><span className="size-9 rounded-full bg-[#e8dfcf]" /><span className="grid flex-1 gap-2"><span className="h-4 w-1/2 rounded bg-[#e8dfcf]" /><span className="h-3 w-2/3 rounded bg-[#efe8da]" /></span></div>
            <div className="mt-4 flex items-center justify-between"><span className="h-3 w-1/3 rounded bg-[#efe8da]" /><span className="h-11 w-28 rounded-full bg-[#e8dfcf]" /></div>
        </div>)}
    </div>;
}
