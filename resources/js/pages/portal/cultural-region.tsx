import { Link, router } from '@inertiajs/react';
import { ArrowRight, Compass, Search } from 'lucide-react';
import type { FormEvent } from 'react';
import AdminPagination from '@/components/admin-pagination';
import CultureCard, { sectionTones, type CultureCardData } from '@/components/portal/culture-card';
import SectionHeading from '@/components/portal/section-heading';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';
import { CULTURAL_REGION, sectionIcons } from '@/lib/public-navigation';
import { cn } from '@/lib/utils';

type Section = { slug: string; title: string; intro: string; count: number; href: string };
type Props = {
    section: { slug: string; title: string; intro: string } | null;
    sections: Section[];
    featured: CultureCardData[];
    publications: { data: CultureCardData[]; total: number; links: { url: string | null; label: string; active: boolean }[] };
    narratives: { value: string; label: string }[];
    filters: { q?: string; natureza?: string };
    hasContent: boolean;
    collections?: { id: number; name: string; slug: string; publications_count: number }[];
};

const TAGLINE = 'Histórias de quem partiu, lembranças que ficaram e tradições que viajam junto com a gente.';

export default function CulturalRegionPage({ section, sections, featured, publications, narratives, filters, hasContent, collections = [] }: Props) {
    const filtered = Boolean(filters.q || filters.natureza);
    const title = section?.title ?? 'Cultura Regional';

    function search(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const target = String(data.get('secao') || '');
        router.get(target ? `${CULTURAL_REGION}/${target}` : CULTURAL_REGION, { q: data.get('q') || undefined, natureza: data.get('natureza') || undefined });
    }

    return <>
        <PortalSeo title={section ? `${section.title} · Cultura Regional` : 'Cultura Regional: causos, lendas, mistérios e memórias'} description={section?.intro ?? `${TAGLINE} Causos de galpão, lendas, assombrações, costumes e memórias do Sul.`} noindex={!hasContent} />
        <PortalPageHero image="cultura" eyebrow="Cultura, memória e pertencimento" title={title} intro={section?.intro ?? TAGLINE} aside={<div className="md:justify-self-end"><Link href="/contribua" className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-ouro px-5 text-sm font-semibold text-mate-escuro transition-colors hover:bg-creme focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ouro">Deixe sua história<ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" /></Link><p className="mt-2 max-w-60 text-sm leading-5 text-[#dbe0d8]">Um causo, uma lembrança, uma receita de família: a equipe lê tudo antes de publicar.</p></div>} />
        <PortalBreadcrumb items={section ? [{ label: 'Portal', href: '/' }, { label: 'Cultura Regional', href: CULTURAL_REGION }, { label: section.title }] : [{ label: 'Portal', href: '/' }, { label: 'Cultura Regional' }]} />

        <div className="mx-auto max-w-7xl px-4 pb-6 sm:px-5">
            {section === null ? <nav aria-labelledby="culture-sections-title" className="pt-6">
                <h2 id="culture-sections-title" className="sr-only">Seções da Cultura Regional</h2>
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
                    {sections.map((item, index) => {
                        const Icon = sectionIcons[item.slug] ?? Compass;
                        const inner = <>
                            <Icon aria-hidden="true" className="card-art size-7 shrink-0 md:size-8" strokeWidth={1.6} />
                            <span className="mt-auto block pt-4"><span className="block font-serif text-lg font-bold leading-tight md:text-xl">{item.title}</span>
                                <span className={cn('mt-1 hidden text-sm leading-5 sm:line-clamp-2', index === 0 && 'md:line-clamp-3')}>{item.intro}</span>
                                <span className="mt-2 block text-xs font-semibold">{item.count > 0 ? `${item.count} ${item.count === 1 ? 'leitura' : 'leituras'}` : 'Em preparação'}</span></span>
                        </>;
                        const box = cn('flex h-full min-h-32 flex-col rounded-2xl p-4 md:min-h-40 md:p-5', sectionTones[item.slug] ?? 'bg-areia text-mate', index === 0 && 'col-span-2 md:row-span-2 md:min-h-full');

                        return <li key={item.slug} className={cn(index === 0 && 'col-span-2 md:row-span-2')}>{item.count > 0
                            ? <Link href={item.href} className={cn('portal-card group', box)}>{inner}</Link>
                            : <div aria-disabled="true" className={cn(box, 'border border-dashed border-current/40')}>{inner}</div>}</li>;
                    })}
                    <li className="col-span-2"><Link href="/contribua" className="portal-card group flex h-full min-h-32 flex-col justify-between rounded-2xl border border-dashed border-terracota p-4 text-mate md:min-h-40 md:p-5"><span className="font-serif text-lg font-bold leading-tight md:text-xl">Sua história também cabe aqui</span><span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-terracota-escura">Compartilhe um causo ou uma lembrança<ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" /></span></Link></li>
                </ul>
            </nav> : <nav aria-label="Outras seções" className="-mx-4 overflow-x-auto px-4 pt-4 sm:mx-0 sm:px-0"><ul className="flex gap-2 sm:flex-wrap">
                <li><Link href={CULTURAL_REGION} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia"><Compass aria-hidden="true" className="size-4" />Todas</Link></li>
                {sections.filter(item => item.count > 0).map(item => { const Icon = sectionIcons[item.slug] ?? Compass; const current = item.slug === section.slug; return <li key={item.slug}><Link href={item.href} aria-current={current ? 'page' : undefined} className={cn('inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold', current ? 'border-mate bg-mate text-creme' : 'border-linha-forte text-mate hover:bg-areia')}><Icon aria-hidden="true" className="size-4" />{item.title}</Link></li>; })}
            </ul></nav>}
        </div>

        {!hasContent ? <section className="mx-auto max-w-3xl px-4 py-10 text-center sm:px-5">
            <h2 className="font-serif text-2xl font-bold text-mate">Os primeiros causos estão a caminho</h2>
            <p className="mt-3 leading-7 text-[#5c5a50]">A redação está revisando as histórias desta área: cada texto só aparece depois de conferidas a autoria e as fontes. Enquanto isso, a roda está aberta para quem quiser contar a sua.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/contribua" className="portal-button rounded-full">Compartilhe uma história</Link><Link href="/jogos" className="inline-flex min-h-11 items-center rounded-full border border-linha-forte px-5 font-semibold text-mate hover:bg-areia">Jogar um truco enquanto isso</Link></div>
        </section> : <>
            {featured.length > 0 && <section aria-labelledby="culture-featured-title" className="reveal mx-auto max-w-7xl px-4 pt-8 sm:px-5">
                <SectionHeading id="culture-featured-title" eyebrow="Escolhidas pela redação" title="Para começar a prosa" />
                <ul className="mt-5 grid gap-4 lg:grid-cols-3">{featured.map((item, index) => <li key={item.id} className={cn(index === 0 && 'lg:col-span-2 lg:row-span-2')}><CultureCard item={item} large={index === 0} eager={index === 0} /></li>)}</ul>
            </section>}

            <section aria-labelledby="culture-list-title" className="mx-auto max-w-7xl px-4 pt-10 sm:px-5">
                <h2 id="culture-list-title" className="font-serif text-2xl font-bold text-mate md:text-3xl">{section ? `Leituras de ${section.title.toLocaleLowerCase('pt-BR')}` : 'Todas as leituras'}</h2>
                <form role="search" onSubmit={search} className="mt-4 grid gap-3 rounded-2xl bg-areia p-4 sm:grid-cols-2 lg:grid-cols-[1fr_14rem_14rem_auto]">
                    <label className="sr-only" htmlFor="culture-q">Buscar na Cultura Regional</label>
                    <input id="culture-q" name="q" type="search" defaultValue={filters.q} placeholder="Buscar causo, lenda ou lugar" className="portal-field sm:col-span-2 lg:col-span-1" />
                    <label className="sr-only" htmlFor="culture-section">Seção</label>
                    <select id="culture-section" name="secao" defaultValue={section?.slug ?? ''} className="portal-field"><option value="">Todas as seções</option>{sections.filter(item => item.count > 0).map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}</select>
                    <label className="sr-only" htmlFor="culture-narrative">Tipo de texto</label>
                    <select id="culture-narrative" name="natureza" defaultValue={filters.natureza ?? ''} className="portal-field"><option value="">Todos os tipos de texto</option>{narratives.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                    <button className="portal-button inline-flex items-center justify-center gap-2"><Search aria-hidden="true" className="size-4" />Buscar</button>
                </form>
                {filtered && <p className="mt-3 text-sm text-[#5c5a50]" aria-live="polite">{publications.total} {publications.total === 1 ? 'resultado' : 'resultados'}. <Link href={section ? `${CULTURAL_REGION}/${section.slug}` : CULTURAL_REGION} className="font-semibold text-mate underline">Limpar a busca</Link></p>}
                {publications.data.length > 0
                    ? <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-5">{publications.data.map(item => <li key={item.id}><CultureCard item={item} /></li>)}</ul>
                    : <div className="mt-6 rounded-2xl bg-areia p-8"><h3 className="font-serif text-xl font-bold text-mate">Nada encontrado com essa busca.</h3><p className="mt-2 text-stone-600">Tente outra palavra, outra seção ou outro tipo de texto. Se a história que falta é sua, envie para a equipe editorial avaliar.</p><Link href="/contribua" className="mt-2 inline-flex min-h-11 items-center font-semibold text-mate underline">Contribua com uma história →</Link></div>}
                <AdminPagination links={publications.links} label="Paginação da Cultura Regional" />
            </section>
            {collections.length > 0 && <nav aria-labelledby="culture-collections-title" className="mx-auto max-w-7xl px-4 pt-10 sm:px-5">
                <h2 id="culture-collections-title" className="text-xs font-bold uppercase tracking-[.2em] text-terracota-escura">Coleções da redação</h2>
                <ul className="mt-3 flex flex-wrap gap-2">{collections.map(item => <li key={item.id}><Link href={`/colecoes/${item.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia">{item.name}<span className="text-xs font-normal text-[#5c5a50]">{item.publications_count}</span></Link></li>)}</ul>
            </nav>}
        </>}
    </>;
}
