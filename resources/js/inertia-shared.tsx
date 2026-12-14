import type { ReactElement } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import AdminLayout from '@/layouts/admin-layout';
import AuthLayout from '@/layouts/auth-layout';
import PublicLayout from '@/layouts/public-layout';
import { pageTitle } from '@/lib/page-title';

/** Options shared by the browser entry (app.tsx) and the server entry (ssr.tsx). */
export const title = (value: string) => pageTitle(value);

export function layout(name: string) {
    switch (true) {
        case name.startsWith('portal/'):
            return PublicLayout;
        case name === 'welcome':
            // The starter welcome page already owns its standalone markup.
            return undefined;
        case name === 'admin/publications/preview':
            return PublicLayout;
        case name.startsWith('auth/'):
            return AuthLayout;
        default:
            return AdminLayout;
    }
}

export function withApp(app: ReactElement) {
    return <TooltipProvider delayDuration={0}>{app}</TooltipProvider>;
}
