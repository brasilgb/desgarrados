import { router } from '@inertiajs/react';
import { Armchair, LoaderCircle, LockKeyhole, UserPlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { RoomPlayer } from '#games-core/transports/protocol.ts';
import { TeamMark } from '@/components/features/games/truco/pairs-table';
import { Button } from '@/components/ui/button';

type Props = {
    room: string;
    players: RoomPlayer[];
    me: RoomPlayer;
    /** Seat of a public table that only an invited partner may take. */
    kept: number | null;
    isPublic: boolean;
    connected: boolean;
    row: (player: RoomPlayer, role: string) => ReactNode;
};

const button = 'min-h-11 shrink-0 border-[#cfc4b2] bg-white px-4 font-semibold text-[#31453b] hover:border-[#31453b] hover:bg-white';

/** The four places, by pair. Who arrived may move to a free one, and so chooses the partner; the host stays. */
export default function PairsSeats({ room, players, me, kept, isPublic, connected, row }: Props) {
    const [asking, setAsking] = useState(false);
    const host = me.seat === 0;
    const post = (path: string, data: Record<string, number | boolean>) => {
        setAsking(true);
        router.post(`/jogos/mesas/${room}/${path}`, data, { preserveScroll: true, preserveState: true, onFinish: () => setAsking(false) });
    };
    const place = (seat: number, role: string) => {
        const player = players.find(item => item.seat === seat);
        if (player) return <li key={seat} className="contents">{row(player, role)}</li>;
        const reserved = seat === kept;
        return <li key={seat} className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border-2 border-dashed border-[#cfc4b2] px-4 py-2 text-[#5c5a50]">
            <span className="flex items-center gap-3">{reserved ? <LockKeyhole aria-hidden="true" className="h-5 w-5 shrink-0" /> : <LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 motion-safe:animate-spin" />}{reserved ? (host ? 'Guardado para o seu parceiro' : 'Guardado para um convidado') : `Lugar livre${role ? ` · ${role}` : ''}`}</span>
            {!host && !reserved && <Button type="button" variant="outline" disabled={asking || !connected} onClick={() => post('lugar', { seat })} className={button}><Armchair aria-hidden="true" />Sentar aqui</Button>}
            {host && isPublic && seat === 2 && <Button type="button" variant="outline" disabled={asking || !connected} onClick={() => post('parceiro', { keep: !reserved })} className={button}>{reserved ? 'Abrir para qualquer pessoa' : <><UserPlus aria-hidden="true" />Convidar parceiro</>}</Button>}
        </li>;
    };
    const partner = (me.seat + 2) % 4;
    const rivals = [(me.seat + 1) % 4, (me.seat + 3) % 4];

    return <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Group title="Nós" hint="a sua dupla" ours>{[place(me.seat, 'você'), place(partner, 'seu parceiro')]}</Group>
        <Group title="Eles" hint="a outra dupla">{[place(rivals[0], 'à sua direita'), place(rivals[1], 'à sua esquerda')]}</Group>
    </div>;
}

function Group({ title, hint, ours = false, children }: { title: string; hint: string; ours?: boolean; children: ReactNode }) {
    return <section aria-label={`${title}: ${hint}`} className={`rounded-2xl border-2 p-3 ${ours ? 'border-[#31453b]' : 'border-[#b98468]'}`}>
        <h3 className="mb-2 flex items-center gap-2 font-serif text-lg font-bold text-[#31453b]"><TeamMark ours={ours} className="size-4" />{title} <span className="font-sans text-sm font-normal text-[#5c5a50]">{hint}</span></h3>
        <ul className="grid gap-2">{children}</ul>
    </section>;
}
