import type { PageProps } from '@inertiajs/core';
import { createInertiaApp } from '@inertiajs/react';
import createServer from '@inertiajs/react/server';
import { renderToString } from 'react-dom/server';
import { layout, title, withApp } from './inertia-shared';

/*
 * Server entry for Inertia SSR (built with `npm run build:ssr` into bootstrap/ssr/ssr.js).
 * It renders the same pages, layouts and providers as app.tsx, so the browser hydrates
 * exactly what the server sent. Bound to loopback by default: the render and shutdown
 * endpoints have no authentication and must never be reachable from outside the host.
 */
// Typed with the raw page props the SSR server receives over HTTP.
const renderPromise = createInertiaApp<PageProps>({
    title,
    layout,
    withApp,
});

createServer(async (page) => {
    const render = await renderPromise;

    if (!render) {
        throw new Error('Inertia did not return a server renderer.');
    }

    return render(page, renderToString);
}, {
    host: process.env.INERTIA_SSR_HOST ?? '127.0.0.1',
    port: Number(process.env.INERTIA_SSR_PORT ?? 13714),
});
