import { createInertiaApp } from '@inertiajs/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AuthLayout from '@/layouts/auth-layout';
import AdminLayout from '@/layouts/admin-layout';
import PublicLayout from '@/layouts/public-layout';
import { pageTitle } from '@/lib/page-title';

createInertiaApp({
    title: (title) => pageTitle(title),
    layout: (name) => {
        switch (true) {
            case name.startsWith('portal/'):
                return PublicLayout;
            case name === 'welcome':
                // The starter welcome page already owns its standalone markup.
                return undefined;
            case name === 'admin/publications/preview':
                return PublicLayout;
            case name.startsWith('admin/'):
                return AdminLayout;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return AdminLayout;
            default:
                return AdminLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
