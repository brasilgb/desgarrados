import { useEffect, useState, type ComponentType } from 'react';
import { markLoaded, recoverOnce, reloadWhenReachable } from '@/lib/chunk-recovery';
import { widgetLoaders, widgetMinHeights, type WidgetProps } from '@/lib/features/widgets';

/*
 * Server and first client render show the same skeleton, so hydration always matches; the widget
 * (which uses randomness, storage and other browser APIs) is fetched only in the browser.
 */
export default function ClientWidget({ slug }: { slug: string }) {
    const [Widget, setWidget] = useState<ComponentType<WidgetProps> | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        setWidget(null);
        setFailed(false);
        widgetLoaders[slug]?.()
            .then(module => {
                markLoaded();
                if (active) setWidget(() => module.default);
            })
            .catch(async () => {
                if (!active) return;
                // The skeleton stays while the page recovers by itself.
                if (!(await recoverOnce(undefined, () => active)) && active) setFailed(true);
            });
        return () => { active = false; };
    }, [slug]);

    if (failed) return <LoadFailure className={widgetMinHeights[slug] ?? ''} />;
    if (!Widget) return <div aria-busy="true" aria-label="Carregando" className={`flex flex-col gap-3 motion-safe:animate-pulse ${widgetMinHeights[slug] ?? ''}`}><div className="h-11 rounded-lg bg-areia" /><div className="h-11 rounded-lg bg-areia" /><div className={`rounded-2xl bg-areia ${widgetMinHeights[slug] ? 'flex-1' : 'h-40'}`} /></div>;

    return <Widget slug={slug} />;
}

/** Keeps the height of the skeleton: a shorter box would pull the text below up (layout shift). */
function LoadFailure({ className }: { className: string }) {
    const [state, setState] = useState<'idle' | 'trying' | 'offline'>('idle');

    async function retry() {
        setState('trying');
        if (!(await reloadWhenReachable())) setState('offline');
    }

    useEffect(() => {
        const online = () => { void reloadWhenReachable(); };
        window.addEventListener('online', online);
        return () => window.removeEventListener('online', online);
    }, []);

    return <div className={className}>
        <div className="rounded-2xl bg-areia p-5 text-sm leading-6 text-mate">
            <div role="alert">
                <p className="font-semibold">Não foi possível carregar esta parte da página.</p>
                <p className="mt-1">{state === 'offline' ? 'Ainda sem resposta do site. Verifique a conexão e tente de novo.' : 'Pode ter sido uma falha passageira da conexão. O que estava salvo neste navegador continua guardado.'}</p>
            </div>
            <button type="button" onClick={retry} aria-disabled={state === 'trying'} className="mt-4 min-h-11 rounded-full bg-mate px-5 font-bold text-white hover:bg-[#24352d]">{state === 'trying' ? 'Tentando…' : 'Tentar novamente'}</button>
        </div>
    </div>;
}
