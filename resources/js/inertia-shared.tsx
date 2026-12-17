import type { ComponentType, ReactNode } from 'react';
import PublicLayout from '@/layouts/public-layout';
import { recoverOnce } from '@/lib/chunk-recovery';
import { pageTitle } from '@/lib/page-title';

/** Options shared by the browser entry (app.tsx) and the server entry (ssr.tsx). */
export const title = (value: string) => pageTitle(value);

type LayoutComponent = ComponentType<{ children: ReactNode }>;
type PrivateLayout = 'admin' | 'auth';

/*
 * The public layout ships with every public page, so it stays in the main bundle. The admin and
 * auth layouts (sidebar, dropdown menus, tooltips) load on demand: visitors never download them.
 * `resolve` loads the page and its private layout together, so `layout` can answer synchronously.
 */
const privateLayoutLoaders: Record<PrivateLayout, () => Promise<{ default: LayoutComponent }>> = {
    admin: () => import('@/layouts/admin-layout'),
    auth: () => import('@/layouts/auth-layout'),
};

const loadedPrivateLayouts: Partial<Record<PrivateLayout, LayoutComponent>> = {};

function layoutKind(name: string): 'public' | 'none' | PrivateLayout {
    switch (true) {
        case name.startsWith('portal/'):
        case name === 'admin/publications/preview':
            return 'public';
        case name === 'welcome':
            // The starter welcome page already owns its standalone markup.
            return 'none';
        case name.startsWith('auth/'):
            return 'auth';
        default:
            return 'admin';
    }
}

async function loadLayout(name: string): Promise<void> {
    const kind = layoutKind(name);

    if ((kind === 'admin' || kind === 'auth') && !loadedPrivateLayouts[kind]) {
        loadedPrivateLayouts[kind] = (await privateLayoutLoaders[kind]()).default;
    }
}

const pages = import.meta.glob<{ default: ComponentType }>('./pages/**/*.tsx');

export async function resolve(name: string) {
    const page = pages[`./pages/${name}.tsx`];

    if (!page) {
        throw new Error(`Page not found: ${name}`);
    }

    try {
        const [module] = await Promise.all([page(), loadLayout(name)]);

        return module.default;
    } catch (error) {
        // In the browser, without its file the server-rendered page would stay on screen but dead.
        if (typeof window !== 'undefined') {
            await recoverOnce();
        }

        throw error;
    }
}

export function layout(name: string) {
    const kind = layoutKind(name);

    switch (kind) {
        case 'public':
            return PublicLayout;
        case 'none':
            return undefined;
        default:
            return loadedPrivateLayouts[kind];
    }
}
