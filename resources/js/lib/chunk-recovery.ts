/*
 * A browser keeps a failed module as failed until the page is loaded again: repeating import()
 * never asks the server a second time (checked in Chromium, Firefox and WebKit, DESG-25). So the
 * only real recovery from a dropped request, or from a file replaced by a deploy, is a reload.
 * WebKit (Safari) keeps the failure even across reloads, the visitor's own included, until the
 * file is fetched again past its cache: that is what `refresh` does.
 * The saved match and preferences are in localStorage and survive it.
 */
const KEY = 'desgarrados:recarga-automatica';
const WAITS = [800, 2000, 4000];

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Environment = { store: () => Store; path: () => string; reachable: () => Promise<boolean>; refresh: () => Promise<unknown>; reload: () => void; wait: (ms: number) => Promise<void> };

const browser: Environment = {
    store: () => window.sessionStorage,
    path: () => window.location.pathname,
    // Reloading without a connection would trade the page for the browser's own error screen.
    reachable: () => fetch(window.location.href, { method: 'HEAD', cache: 'no-store' }).then(response => response.ok, () => false),
    // Vite adds one modulepreload link for each file of a dynamic import, the failed ones included.
    refresh: () => Promise.allSettled([...new Set([...document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')].map(link => link.href))].map(href => fetch(href, { cache: 'reload' }).then(response => response.arrayBuffer()))),
    reload: () => window.location.reload(),
    wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
};

/** Reloads the page if the site answers. False: still unreachable, nothing happened. */
export async function reloadWhenReachable(env: Environment = browser): Promise<boolean> {
    if (!(await env.reachable())) return false;
    await env.refresh();
    env.reload();
    return true;
}

/**
 * One automatic reload per page after a failed chunk, never two in a row: the mark stays until
 * something loads. Resolves to false when the visitor has to decide.
 */
export async function recoverOnce(env: Environment = browser, wanted: () => boolean = () => true): Promise<boolean> {
    try {
        if (env.store().getItem(KEY) === env.path()) return false;
        for (const ms of WAITS) {
            await env.wait(ms);
            if (!wanted()) return true;
            if (!(await env.reachable())) continue;
            await env.refresh();
            if (!wanted()) return true;
            env.store().setItem(KEY, env.path());
            env.reload();
            return true;
        }
    } catch {
        // Storage blocked: without the mark a reload could loop, so leave it to the button.
    }
    return false;
}

/** Call when the chunk loaded, so a later failure has its own automatic attempt. */
export function markLoaded(env: Environment = browser): void {
    try {
        env.store().removeItem(KEY);
    } catch {
        // Storage blocked: there is no mark to clear.
    }
}
