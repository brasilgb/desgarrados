import { Link, usePage } from '@inertiajs/react';
import AdSlot, { useAdActive } from '@/components/features/ad-slot';
import PhotoCredit, { type CreditedPhoto } from '@/components/portal/photo-credit';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import JsonLd from '@/components/json-ld';
import { countParagraphs, MIN_PARAGRAPHS, splitArticle } from '@/lib/ads/split-article';
import { srcsetFor } from '@/lib/responsive-image';
import SeeAlso, { type SeeAlsoLink } from '@/components/portal/see-also';
import { absoluteUrl } from '@/lib/seo';

/** Titles as in PortalController::NOTEBOOKS: the notebook is the page above a text without a Cultura Regional section. */
const notebooks: Record<string, { label: string; href: string }> = {
    historia: { label: 'Histórias de vida', href: '/cadernos/historias' }, causo: { label: 'Causos de todo pago', href: '/cadernos/causos' }, anedota: { label: 'Humor e anedotas', href: '/cadernos/anedotas' },
    poema: { label: 'Poesia e palavra', href: '/cadernos/poesia' }, literatura: { label: 'Literatura', href: '/cadernos/literatura' }, musica: { label: 'Música e patrimônio', href: '/cadernos/musica' }, 'tradição': { label: 'Tradições vivas', href: '/cadernos/tradicoes' },
};

type Item = { id: number; title: string; slug: string; excerpt: string | null; category: { name: string } | null };
type Props = { publication: { title: string; seo_title: string | null; seo_description: string | null; excerpt: string | null; body: string; type: string; credit: string | null; rights_type: string | null; rights_author: string | null; origin_scope: string; origin_city: string | null; origin_state: string | null; municipality_code: number | null; municipality: { ibge_code: number; name: string; state_code: string } | null; source_references: { name: string; url: string; note: string | null; author?: string | null; license?: string | null }[] | null; reading_minutes: number | null; cover_path: string | null; cover_media: (CreditedPhoto & { alt_text: string | null; width: number | null; height: number | null; variants?: Record<string, string> | null }) | null; published_at: string; updated_at: string; author: { name: string }; category: { name: string } | null; categories: { id: number; name: string; slug: string }[]; series: { id: number; title: string; slug: string; description: string | null } | null; collections: { id: number; name: string; slug: string }[] }; related: Item[]; chapters: { id: number; title: string; slug: string; series_position: number | null }[]; culture?: Culture; flavors?: { name: string; slug: string } | null; seeAlso?: SeeAlsoLink[] };
type Culture = { section: { slug: string; title: string; href: string } | null; narrative: { label: string; note: string } | null };

export default function Show({ publication: p, related, chapters, culture = { section: null, narrative: null }, flavors = null, seeAlso = [] }: Props) {
    const { props, url } = usePage<{ appUrl?: string }>();
    const appUrl = props.appUrl;
    const currentSlug = url.split('/').pop()?.split('?')[0];
    // The text is split only when there is an ad for the middle of it; otherwise the page is exactly the same.
    const inlineAd = useAdActive('article-inline');
    const sidebarAd = useAdActive('article-sidebar');
    const halves = inlineAd ? splitArticle(p.body) : null;
    const notebook = notebooks[p.type] ?? notebooks.literatura;
    const article = <article className="mx-auto max-w-3xl px-5 py-14">
            <PortalBreadcrumb items={flavors ? [{ label: 'Portal', href: '/' }, { label: 'Sabores da Terra', href: '/sabores-da-terra' }, { label: flavors.name, href: `/sabores-da-terra/categoria/${flavors.slug}` }, { label: p.title }] : culture.section ? [{ label: 'Portal', href: '/' }, { label: 'Cultura Regional', href: '/cultura-regional' }, { label: culture.section.title, href: culture.section.href }, { label: p.title }] : [{ label: 'Portal', href: '/' }, notebook, { label: p.title }]} />
            {p.cover_path && <figure className="mt-8"><img src={`/storage/${p.cover_path}`} srcSet={srcsetFor(`/storage/${p.cover_path}`, p.cover_media?.width, p.cover_media?.variants)} sizes="(min-width: 768px) 720px, 100vw" alt={p.cover_media?.alt_text || p.title} width={p.cover_media?.width ?? undefined} height={p.cover_media?.height ?? undefined} decoding="async" className="max-h-[32rem] w-full rounded-2xl object-cover" /><PhotoCredit media={p.cover_media} className="mt-2 text-right text-xs text-stone-600" /></figure>}
            <p className="mt-10 text-xs font-bold uppercase tracking-[.2em] text-terracota-escura">{culture.section?.title ?? p.category?.name ?? p.type} · {new Date(p.published_at).toLocaleDateString('pt-BR')}{p.reading_minutes ? <> · <span>{p.reading_minutes} min de leitura</span></> : null}</p>
            <h1 className="mt-4 font-serif text-4xl font-bold leading-tight wrap-break-word hyphens-auto md:text-6xl">{p.title}</h1>
            {p.excerpt && <p className="mt-6 text-xl leading-8 text-[#625f55]">{p.excerpt}</p>}
            <div className="mt-8 border-y border-linha py-4 text-sm text-[#625f55]">Por <strong>{p.author.name}</strong>{p.credit && <> · Crédito: {p.credit}</>}{p.origin_scope === 'municipality' && (p.municipality || p.origin_city) && <> · <Link className="underline" href={`/minha-regiao?state=${p.municipality?.state_code ?? p.origin_state}&municipality_code=${p.municipality?.ibge_code ?? p.municipality_code}`}>{p.municipality?.name ?? p.origin_city}{p.municipality?.state_code ?? p.origin_state ? `, ${p.municipality?.state_code ?? p.origin_state}` : ''}</Link></>}{p.origin_scope === 'state' && p.origin_state && <> · Conteúdo estadual de {p.origin_state}</>}{p.origin_scope === 'regional' && <> · Memória regional / várias localidades</>}</div>
            {culture.narrative && <aside aria-label="Que tipo de texto é este" className="mt-5 rounded-2xl border border-linha bg-papel px-4 py-3 text-sm leading-6 text-[#4d4a42]"><strong className="text-mate">{culture.narrative.label}.</strong> {culture.narrative.note}</aside>}
            {p.collections.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{p.collections.map(collection => <Link key={collection.id} href={`/colecoes/${collection.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-areia px-4 text-xs font-semibold text-mate">{collection.name}</Link>)}</div>}
            {p.categories.length > 0 && <div className="mt-3 flex flex-wrap gap-2" aria-label="Assuntos">{p.categories.map(category => <Link key={category.id} href={`${notebook.href}?assunto=${category.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-linha px-4 text-xs font-semibold text-mate">{category.name}</Link>)}</div>}
            {halves ? <div className="mt-9">
                <div className="editorial-body" dangerouslySetInnerHTML={{ __html: halves[0] }} />
                <AdSlot placement="article-inline" />
                <div className="editorial-body" dangerouslySetInnerHTML={{ __html: halves[1] }} />
            </div> : <div className="editorial-body mt-9" dangerouslySetInnerHTML={{ __html: p.body }} />}
            {p.source_references?.length ? <section aria-labelledby="references-title" className="mt-10 rounded-2xl bg-areia p-5"><h2 id="references-title" className="font-serif text-xl font-bold text-mate">Fontes e referências</h2><ul className="mt-2 space-y-1">{p.source_references.map((source, index) => <li key={`${source.url}-${index}`}><a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-mate underline">{source.name}</a>{source.note && <p className="mt-1 text-sm text-stone-600">{source.note}</p>}{(source.author || source.license) && <p className="mt-1 text-xs text-stone-600">{[source.author, source.license].filter(Boolean).join(' · ')}</p>}</li>)}</ul></section> : null}
            {p.rights_type === 'public_domain' && <p className="mt-6 text-sm leading-6 text-stone-600">Obra em domínio público{p.rights_author && <> · {p.rights_author}</>}.</p>}
            {p.series && chapters.length > 0 && <section className="mt-10 rounded-2xl border border-linha bg-papel p-5"><p className="text-xs font-bold uppercase tracking-widest text-terracota-escura">Série</p><h2 className="mt-2 font-serif text-xl font-bold">{p.series.title}</h2>{p.series.description && <p className="mt-2 text-sm text-stone-600">{p.series.description}</p>}<ol className="mt-4 space-y-2">{chapters.map(chapter => <li key={chapter.id}><Link aria-current={chapter.slug === currentSlug ? 'page' : undefined} href={`/publicacao/${chapter.slug}`} className={`block rounded-lg px-3 py-2 ${chapter.slug === currentSlug ? 'bg-mate text-white' : 'hover:bg-areia'}`}>{chapter.series_position}. {chapter.title}</Link></li>)}</ol></section>}
            <SeeAlso links={seeAlso} />
            {countParagraphs(p.body) >= MIN_PARAGRAPHS && <AdSlot placement="article-after-content" />}
    </article>;

    return <>
        <PortalSeo
            title={p.seo_title || p.title}
            description={p.seo_description || p.excerpt || p.body}
            type="article"
            image={p.cover_path ? `/storage/${p.cover_path}` : null}
            imageAlt={p.cover_path ? p.cover_media?.alt_text || p.title : null}
            article={{ publishedTime: p.published_at, modifiedTime: p.updated_at, section: culture.section?.title ?? p.category?.name }}
        />
        <JsonLd id="article" schema={{
            '@type': 'Article',
            headline: p.title,
            description: p.seo_description || p.excerpt,
            datePublished: p.published_at,
            dateModified: p.updated_at,
            // The person who wrote it, when the rights say so; the account that published it is the editorial team.
            author: p.rights_type === 'public_domain' && p.rights_author && !/desconhecid/i.test(p.rights_author) ? { '@type': 'Person', name: p.rights_author.replace(/\s*\([^)]*\)\s*$/, '') } : { '@type': /desgarrados/i.test(p.author.name) ? 'Organization' : 'Person', name: p.author.name },
            publisher: { '@type': 'Organization', name: 'Desgarrados', logo: { '@type': 'ImageObject', url: absoluteUrl(appUrl, '/images/brand/favicon.png') } },
            image: p.cover_path ? [absoluteUrl(appUrl, `/storage/${p.cover_path}`)] : null,
            articleSection: culture.section?.title ?? p.category?.name,
            genre: culture.narrative?.label,
            timeRequired: p.reading_minutes ? `PT${p.reading_minutes}M` : undefined,
            mainEntityOfPage: absoluteUrl(appUrl, `/publicacao/${currentSlug}`),
            inLanguage: 'pt-BR',
        }} />
        {sidebarAd ? <div className="mx-auto max-w-3xl xl:grid xl:max-w-7xl xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-8 xl:px-5">{article}<div className="hidden pt-32 xl:block"><AdSlot placement="article-sidebar" className="sticky top-28" /></div></div> : article}
        {related.length > 0 && <section className="bg-areia px-5 py-12"><div className="mx-auto max-w-5xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-terracota-escura">Continue a viagem</p><h2 className="mt-2 font-serif text-2xl font-bold">Outras histórias que conversam com esta</h2><div className="mt-5 grid gap-4 sm:grid-cols-3">{related.map(item => <Link key={item.id} href={`/publicacao/${item.slug}`} className="rounded-xl bg-papel p-5"><span className="text-xs text-stone-600">{item.category?.name ?? 'Caderno cultural'}</span><h3 className="mt-2 font-serif text-xl font-bold">{item.title}</h3>{item.excerpt && <p className="mt-2 line-clamp-3 text-sm text-stone-600">{item.excerpt}</p>}</Link>)}</div></div></section>}
    </>;
}
