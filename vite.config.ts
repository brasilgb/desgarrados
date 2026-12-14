import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { local } from 'laravel-vite-plugin/fonts';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
            fonts: [
                // Local WOFF2 only (latin subset, OFL). The bunny provider emitted a separate WOFF
                // @font-face after each WOFF2 one, so browsers downloaded both and the preloads were wasted.
                local('Instrument Sans', {
                    variants: [400, 500, 600].map((weight) => ({
                        src: `resources/fonts/instrument-sans/instrument-sans-${weight}-normal.woff2`,
                        weight,
                    })),
                    optimizedFallbacks: false,
                }),
            ],
        }),
        inertia(),
        react({
            babel: {
                plugins: ['babel-plugin-react-compiler'],
            },
        }),
        tailwindcss(),
        wayfinder({
            formVariants: true,
        }),
    ],
    ssr: {
        // Self-contained SSR bundle: the production image runs bootstrap/ssr/ssr.js with Node
        // alone, without shipping node_modules next to PHP-FPM.
        noExternal: true,
    },
    server: {
        watch: {
            ignored: [
                '**/.agents/**',
                '**/.claude/**',
                '**/.cursor/**',
                '**/.junie/**',
                '**/vendor/**',
            ],
        },
    },
});
