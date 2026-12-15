import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { GameAction, GameEvent, PlayerView } from '#games-core/core/contracts.ts';
import { OnlineRoom, requestTicket } from '@/lib/games/online-room';

/** Keeps one connection to the room while the page is open, also when the person changes places. */
export function useOnlineRoom<View extends PlayerView, Action extends GameAction, Event extends GameEvent>(room: string, seat: number) {
    const online = useMemo(() => new OnlineRoom<View, Action, Event>({ seat, ticket: () => requestTicket(room) }), [room]);
    const state = useSyncExternalStore(online.watch, online.getState, online.getState);

    useEffect(() => {
        online.start();
        // Phones freeze the page in the background: check as soon as it is seen again.
        const check = () => { if (document.visibilityState === 'visible' && !['replaced', 'refused'].includes(online.getState().connection)) online.connect(); };
        document.addEventListener('visibilitychange', check);
        window.addEventListener('online', check);
        window.addEventListener('offline', online.networkLost);
        return () => {
            document.removeEventListener('visibilitychange', check);
            window.removeEventListener('online', check);
            window.removeEventListener('offline', online.networkLost);
            online.dispose();
        };
    }, [online]);

    return { online, state };
}
