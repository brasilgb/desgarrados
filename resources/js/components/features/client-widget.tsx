import { useEffect, useState, type ComponentType } from 'react';
import { widgetLoaders, type WidgetProps } from '@/lib/features/widgets';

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
            .then(module => { if (active) setWidget(() => module.default); })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [slug]);

    if (failed) return <div role="alert" className="rounded-2xl bg-[#e8dfcf] p-5 text-sm text-[#31453b]">Não foi possível carregar esta ferramenta. Verifique a conexão e <button type="button" onClick={() => window.location.reload()} className="font-semibold underline">recarregue a página</button>.</div>;
    if (!Widget) return <div aria-busy="true" aria-label="Carregando" className="grid gap-3 motion-safe:animate-pulse"><div className="h-11 rounded-lg bg-[#e8dfcf]" /><div className="h-11 rounded-lg bg-[#e8dfcf]" /><div className="h-40 rounded-2xl bg-[#e8dfcf]" /></div>;

    return <Widget slug={slug} />;
}
