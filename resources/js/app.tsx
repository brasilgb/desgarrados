import { createInertiaApp } from '@inertiajs/react';
import { initializeTheme } from '@/hooks/use-appearance';
import { layout, title, withApp } from './inertia-shared';

createInertiaApp({
    title,
    layout,
    strictMode: true,
    withApp,
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
