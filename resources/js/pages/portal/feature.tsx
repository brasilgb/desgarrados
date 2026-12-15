import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Calculator, Gamepad2 } from 'lucide-react';
import JsonLd from '@/components/json-ld';
import AdSlot from '@/components/features/ad-slot';
import ClientWidget from '@/components/features/client-widget';
import ShareButton from '@/components/features/share-button';
import PlayModes from '@/components/games/play-modes';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import { AREAS, KIND_LABELS, areaFeatures, featurePath, findFeature, relatedFeatures, type FeatureArea } from '@/lib/features/catalog';
import { featureContent } from '@/lib/features/content';

type Props = { area: FeatureArea; slug: string; onlineTables?: boolean; hall?: boolean; ranking?: boolean; tournaments?: boolean; regionalTools?: { enabled: string[]; titles: Partial<Record<string, string>> }; appUrl?: string };

/** Shared page of one free tool or game: header, interactive area, instructions, details and related links. */
export default function FeaturePage() {
    const { area, slug, onlineTables, hall = false, ranking = false, tournaments = false, regionalTools, appUrl } = usePage<Props>().props;
    const feature = findFeature(area, slug)!;
    const content = featureContent[slug];
    const section = AREAS[area];
    const game = area === 'jogos';
    const Icon = game ? Gamepad2 : Calculator;
    const url = `${appUrl ?? ''}${featurePath(feature)}`;
    const related = relatedFeatures(feature, areaFeatures(area, regionalTools));

    return <>
        <PortalSeo title={content.seoTitle} description={`${feature.description} Grátis, sem cadastro e direto no navegador.`} path={featurePath(feature)} />
        <JsonLd id="feature" schema={{ '@type': 'WebApplication', name: feature.title, url, description: `${feature.description} ${content.about[0]}`, applicationCategory: game ? 'GameApplication' : 'UtilitiesApplication', operatingSystem: 'Qualquer navegador', inLanguage: 'pt-BR', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' }, ...content.schema }} />
        <header className="bg-[#31453b] px-5 pb-8 pt-8 text-[#f5f0e6] md:pb-10 md:pt-12">
            <div className="mx-auto max-w-5xl">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-[#d4a476]"><Icon aria-hidden="true" className="h-4 w-4" />{section.title} · {feature.category}</p>
                <h1 className="mt-3 font-serif text-3xl font-bold leading-tight text-balance md:text-5xl">{feature.title}</h1>
                <p className="mt-3 max-w-3xl leading-7 text-[#dbe0d8]">{feature.description}</p>
            </div>
        </header>
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: section.title, href: section.path }, { label: feature.title }]} />
        <section aria-labelledby="feature-area-title" className="mx-auto max-w-5xl px-3 pb-8 pt-4 sm:px-5">
            {onlineTables && <PlayModes hall={hall} ranking={ranking} tournaments={tournaments} />}
            <div className="rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-3 sm:p-7">
                <h2 id="feature-area-title" className="sr-only">{game ? 'Jogar' : 'Usar a ferramenta'}</h2>
                <ClientWidget slug={slug} />
            </div>
            <div className="mt-4"><ShareButton title={feature.title} url={url} /></div>
        </section>
        <section className="mx-auto grid max-w-5xl gap-10 px-5 pb-12 md:grid-cols-[1.4fr_1fr]">
            <div>
                <h2 className="font-serif text-2xl font-bold text-[#31453b]">{game ? 'Sobre o jogo' : 'Para que serve'}</h2>
                {content.about.map(paragraph => <p key={paragraph} className="mt-3 leading-7 text-[#3c3a31]">{paragraph}</p>)}
                <h2 className="mt-9 font-serif text-2xl font-bold text-[#31453b]">{game ? 'Como jogar' : 'Como usar'}</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 leading-7 text-[#3c3a31]">{content.howTo.map(step => <li key={step}>{step}</li>)}</ol>
                {content.method && <>
                    <h2 className="mt-9 font-serif text-2xl font-bold text-[#31453b]">Como a conta é feita</h2>
                    <ul className="mt-3 space-y-2 text-[#3c3a31]">{content.method.map(formula => <li key={formula} className="rounded-xl bg-[#f3ede1] px-4 py-2 font-mono text-sm leading-6">{formula}</li>)}</ul>
                </>}
                {content.sections?.map(section => <section key={section.title} aria-label={section.title}>
                    <h2 className="mt-9 font-serif text-2xl font-bold text-[#31453b]">{section.title}</h2>
                    {section.paragraphs?.map(paragraph => <p key={paragraph} className="mt-3 leading-7 text-[#3c3a31]">{paragraph}</p>)}
                    {section.items && <ul className="mt-3 list-disc space-y-2 pl-5 leading-7 text-[#3c3a31]">{section.items.map(item => <li key={item}>{item}</li>)}</ul>}
                </section>)}
                {content.note && <p className="mt-6 rounded-xl border-l-4 border-[#bb623e] bg-[#f3ede1] px-4 py-3 text-sm leading-6 text-[#3c3a31]">{content.note}</p>}
                <p className="mt-6 text-sm leading-6 text-[#625f55]">{game ? 'Gratuito e sem cadastro. Recordes ficam guardados só neste navegador.' : 'Gratuito e sem cadastro. Os valores ficam só neste aparelho: nada é salvo nem enviado.'}</p>
                <AdSlot placement="feature-after-content" />
            </div>
            <aside className="space-y-4">
                {related.length > 0 && <nav aria-labelledby="related-features-title" className="rounded-2xl bg-[#e8dfcf] p-5">
                    <h2 id="related-features-title" className="text-xs font-bold uppercase tracking-widest text-[#9a4a2a]">{game ? 'Outros jogos' : 'Outras ferramentas'}</h2>
                    <ul className="mt-3 space-y-1">{related.map(item => <li key={item.slug}><Link href={featurePath(item)} className="block rounded-xl px-2 py-2 hover:bg-[#fbf8f1]"><span className="block font-semibold text-[#31453b]">{item.title}</span><span className="block text-xs leading-5 text-[#625f55]">{KIND_LABELS[item.kind]} · {item.category}</span></Link></li>)}</ul>
                </nav>}
                <Link href={section.path} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#31453b] underline"><ArrowLeft aria-hidden="true" className="h-4 w-4" />{game ? 'Todos os jogos' : 'Todas as ferramentas'}</Link>
            </aside>
        </section>
    </>;
}
