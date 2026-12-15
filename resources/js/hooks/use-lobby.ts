import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { LobbyFeed, requestLobbyAccess } from '@/lib/games/lobby-feed';

/** Keeps the hall on the screen while the page is open. */
export function useLobby(enabled: boolean) {
    const feed = useMemo(() => new LobbyFeed({ access: requestLobbyAccess }), []);
    const state = useSyncExternalStore(feed.watch, feed.getState, feed.getState);

    useEffect(() => {
        if (!enabled) return;
        feed.start();
        // Phones freeze the page in the background: check as soon as it is seen again.
        const check = () => { if (document.visibilityState === 'visible') feed.connect(); };
        document.addEventListener('visibilitychange', check);
        window.addEventListener('online', check);
        return () => {
            document.removeEventListener('visibilitychange', check);
            window.removeEventListener('online', check);
            feed.dispose();
        };
    }, [feed, enabled]);

    return { feed, state };
}
