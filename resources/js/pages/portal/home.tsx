import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, BookOpen, HandHeart, MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import AdminPagination from '@/components/admin-pagination';
import AdSlot, { useAdActive } from '@/components/features/ad-slot';
import JsonLd from '@/components/json-ld';
import { BentoGrid, FeatureCard } from '@/components/portal/bento-grid';
import { GameCard, ToolCard } from '@/components/portal/catalog-cards';
import FeaturedGameCard, { type TrucoAccess } from '@/components/portal/featured-game-card';
import SectionHeading from '@/components/portal/section-heading';
import PortalHeroImage from '@/components/portal-hero-image';
import PortalSeo from '@/components/portal-seo';
import { useSupportAvailable } from '@/components/support-nudge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { featurePath, findFeature } from '@/lib/features/catalog';
import { toolIcon } from '@/lib/features/tool-icons';
import { cultureLinks, landLinks } from '@/lib/public-navigation';
import { regionalTools } from '@/lib/regional-tools';
import { toolPath, type ToolId } from '@/lib/regional-tools-catalog';

type Publication = { id: number; title: string; slug: string; excerpt: string | null; type: string; is_featured: boolean; published_at: string; author: { name: string }; category: { name: string } | null };
type Notebook = { slug: string; title: string; intro: string; type: string; count: number };
type PhotographicMemory = Publication & { origin_city: string | null; origin_state: string | null; municipality_code: string | null; cover_path: string; cover_media: { alt_text: string | null; credit: string | null; mime_type: string; width: number | null; height: number | null } };
type UpcomingEvent = { id: number; name: string; slug: string; category: string; municipality: string; state: string; venue: string | null; starts_on: string; ends_on: string | null };
type Props = { truco: TrucoAccess; upcomingEvents: UpcomingEvent[]; featured: Publication | null; publications: { data: Publication[]; links: { url: string | null; label: string; active: boolean }[] }; photographicMemories: PhotographicMemory[]; notebooks: Notebook[]; featuredTools: { id: ToolId; title: string | null }[]; categories: { name: string; slug: string }[]; collections: { id: number; name: string; slug: string; description: string | null; publications_count: number }[]; saying: { phrase: string; meaning: string; source_note: string | null } | null; query?: string ; controller?: { name: string; email: string } | null };
const labels: Record<string, string> = { historia: 'Memória', causo: 'Causo', anedota: 'Humor', poema: 'Poesia', literatura: 'Literatura', musica: 'Patrimônio', tradição: 'Tradição' };

/** A short, editorial choice. The catalogues have the rest. */
const homeGames = ['jogo-da-memoria', 'caca-palavras', 'quiz-cultura-gaucha', 'jogo-da-forca'].map(slug => findFeature('jogos', slug)!);
const homeTools = ['calculadora-de-porcentagem', 'calculadora-de-desconto', 'diferenca-entre-datas'].map(slug => findFeature('ferramentas', slug)!);
const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const chip = 'portal-card group flex min-h-16 min-w-0 items-center gap-3 rounded-2xl border border-linha bg-papel p-3 sm:p-4';
const chipIcon = 'card-art size-5 shrink-0 text-terracota-escura';
const chipTitle = 'block font-serif font-bold leading-tight text-mate md:text-lg';
const section = 'reveal mx-auto max-w-7xl px-4 sm:px-5';

export default function Home({ truco, upcomingEvents = [], featured, publications, photographicMemories, notebooks, featuredTools = [], categories, collections, saying, query, controller = null }: Props) {
    const { props, url } = usePage<{ appUrl?: string; portalSettings?: Record<string, string | null> }>();
    const { appUrl, portalSettings } = props;
    const siteName = portalSettings?.portal_name || 'Desgarrados';
    const supportAvailable = useSupportAvailable();
    const withSidebar = useAdActive('home-sidebar');
    const [selectedMemory, setSelectedMemory] = useState<PhotographicMemory | null>(null);
    // A search, a subject or another page of the stories: the answer comes before the mosaic.
    const searching = /[?&](q|categoria|page)=/.test(url);

    function search(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        router.get('/', { q: data.get('q') || undefined }, { preserveState: true });
    }

    const stories = <section aria-labelledby="home-stories-title" className={`bg-areia py-10 md:py-14 ${searching ? 'mb-10' : 'mt-12 md:mt-16'}`}><div className="mx-auto max-w-7xl px-4 sm:px-5">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <SectionHeading id="home-stories-title" eyebrow="Da nossa gente" title={query ? `Histórias com “${query}”` : 'Histórias para levar contigo'} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <form role="search" onSubmit={search} className="flex w-full max-w-md rounded-full border border-linha-forte bg-papel p-1 sm:w-80"><input name="q" defaultValue={query} placeholder="Procure uma história…" aria-label="Buscar histórias" className="min-w-0 flex-1 rounded-full bg-transparent px-4 text-sm text-grafite" /><button aria-label="Buscar" className="grid size-11 shrink-0 place-items-center rounded-full bg-terracota text-white transition-colors hover:bg-terracota-escura"><Search aria-hidden="true" className="size-4" /></button></form>
                {searching ? <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-mate underline">Voltar ao início</Link> : <Link href="/contribua" className="inline-flex min-h-11 items-center text-sm font-semibold text-mate underline">Envie uma lembrança</Link>}
            </div>
        </div>
        <div className={withSidebar ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]' : undefined}>
            <div>
            {featured && <Link href={`/publicacao/${featured.slug}`} className="group mb-4 grid overflow-hidden rounded-3xl bg-papel md:grid-cols-[1.1fr_.9fr]"><div className="flex min-h-48 md:min-h-72 flex-col justify-between bg-ouro p-5 md:p-12"><span className="w-fit rounded-full bg-mate px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">{featured.is_featured ? 'Escolha da redação' : 'Destaque recente'} · {labels[featured.type] ?? featured.type}</span><div><p className="text-sm font-semibold text-mate">{featured.category?.name ?? 'Caderno de memórias'}</p><p className="mt-2 font-serif text-3xl md:text-4xl font-bold leading-tight text-grafite">{featured.title}</p></div></div><div className="flex flex-col justify-center p-5 md:p-12"><p className="text-xs font-bold uppercase tracking-[.18em] text-terracota-escura">Em destaque</p><p className="mt-5 text-lg leading-8 text-[#555247]">{featured.excerpt ?? 'Uma lembrança atravessa o tempo e encontra lugar na vida de quem partiu.'}</p><span className="mt-8 font-semibold text-mate">Ler história <span className="transition group-hover:ml-2">→</span></span></div></Link>}
                {publications.data.length > 0 ? <div className={`grid gap-4 md:grid-cols-2 ${withSidebar ? '' : 'lg:grid-cols-3'}`}>{publications.data.filter(item => item.id !== featured?.id).map(item => <Link key={item.id} href={`/publicacao/${item.slug}`} className="portal-card group flex flex-col rounded-2xl border border-linha bg-papel p-5 md:min-h-56 md:p-6"><div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-widest text-terracota-escura">{labels[item.type] ?? item.type}</span><span className="text-xs text-[#625f55]">{item.category?.name ?? 'Caderno aberto'}</span></div><h3 className="mt-4 font-serif md:mt-8 text-2xl font-bold leading-tight group-hover:text-terracota-escura">{item.title}</h3><p className="mt-3 line-clamp-3 text-sm leading-6 text-[#625f55]">{item.excerpt}</p><div className="mt-auto flex justify-between pt-6 text-xs text-[#625f55]"><span>{item.author.name}</span><span>{new Date(item.published_at).toLocaleDateString('pt-BR')}</span></div></Link>)}</div> : <div className="rounded-2xl bg-papel p-6 leading-7 text-[#555247]">{searching ? 'Nenhuma história encontrada nesta busca. Explore os cadernos ou tente outro termo.' : <>As primeiras histórias estão a caminho. Tem uma para contar? <Link href="/contribua" className="font-semibold text-mate underline">Envie a sua</Link>.</>}</div>}
                {publications.links.length > 3 && <AdminPagination links={publications.links} label="Paginação das histórias" />}
            </div>
            {withSidebar && <div className="hidden lg:block"><AdSlot placement="home-sidebar" /></div>}
        </div>
    </div></section>;

    return <>
        <PortalSeo title="Desgarrados | Cultura, histórias e tradições do Sul" description={portalSettings?.portal_description} path="/" noindex={Boolean(query)} />
        <JsonLd id="website" schema={{ '@type': 'WebSite', name: siteName, url: `${appUrl ?? ''}/`, inLanguage: 'pt-BR', description: portalSettings?.portal_description }} />
        {controller && <JsonLd id="controller" schema={{ '@type': 'Person', name: controller.name, url: `${appUrl ?? ''}/`, email: controller.email }} />}

        <h1 className="mx-auto max-w-7xl px-4 pb-3 pt-4 font-serif text-lg font-bold leading-snug text-mate text-balance sm:px-5 md:pb-4 md:pt-5 md:text-2xl">Para quem partiu, para quem ficou e para quem nunca deixou de <i className="text-terracota-escura">pertencer.</i></h1>

        {searching && stories}

        <div className="mx-auto max-w-7xl px-4 sm:px-5">
            <BentoGrid>
                <FeaturedGameCard access={truco} className="col-span-2 lg:col-span-8 lg:row-span-2" />
                <FeatureCard href="/jogos" area="games" tone="terracota" title="Jogos e passatempos" description="Memória, forca, quiz e mais, sem cadastro" className="lg:col-span-4" />
                <FeatureCard href="/ferramentas" area="tools" tone="ouro" title="Ferramentas gratuitas" description="Contas, datas e conversões na hora" className="lg:col-span-4" />
                <FeatureCard href="/nossa-terra" area="land" tone="campo" wide title="Nossa Terra" description="Central Campeira, saberes do campo e cultura da região" className="col-span-2 sm:col-span-1 lg:col-span-7" />
                <FeatureCard href="/agenda-regional" area="agenda" tone="papel" wide title="Agenda regional" description="Festas, feiras e feriados do Sul" className="col-span-2 sm:col-span-1 lg:col-span-5" />
            </BentoGrid>
        </div>

        <section aria-labelledby="home-games-title" className={`${section} pt-12 md:pt-16`}>
            <SectionHeading id="home-games-title" title="Jogos para uma pausa" action={{ href: '/jogos', label: 'Todos os jogos' }} />
            <ul className="mt-5 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">{homeGames.map(game => <li key={game.slug}><GameCard game={game} /></li>)}</ul>
        </section>

        <section aria-labelledby="home-tools-title" className={`${section} pt-12 md:pt-16`}>
            <SectionHeading id="home-tools-title" title="Ferramentas úteis" intro="Para o dia a dia e para a lida. Os valores ficam só no seu aparelho." action={{ href: '/ferramentas', label: 'Todas as ferramentas' }} />
            <ul className="mt-5 grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
                {homeTools.map(tool => <li key={tool.slug}><ToolCard href={featurePath(tool)} icon={toolIcon(tool.slug)} title={tool.title} description={tool.description} /></li>)}
                {featuredTools.map(item => { const tool = regionalTools.find(entry => entry.id === item.id); return tool && <li key={item.id}><ToolCard href={toolPath(item.id)} icon={tool.icon} title={item.title || tool.title} description={tool.description} note="Central Campeira" /></li>; })}
            </ul>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-5"><AdSlot placement="home-inline" /></div>

        <section aria-labelledby="home-culture-title" className={`${section} pt-12 md:pt-16`}>
            <div className="relative isolate flex min-h-64 items-end overflow-hidden rounded-3xl bg-mate p-5 text-creme md:min-h-80 md:p-9">
                <PortalHeroImage webpSrc="/images/brand/hero-oficial.webp" fallbackSrc="/images/brand/hero-oficial.png" width={1672} height={941} lazy />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#14241c] via-[#14241c]/80 to-[#14241c]/30" />
                <div className="relative max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[.18em] text-ouro">Cultura, memória e pertencimento</p>
                    <h2 id="home-culture-title" className="mt-1 font-serif text-2xl font-bold leading-tight md:text-4xl">Cultura regional</h2>
                    <p className="mt-2 leading-7 text-[#e7ece4]">Histórias de quem partiu, lembranças que ficaram e tradições que viajam junto com a gente.</p>
                    <Link href="/contribua" className="group mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-ouro px-5 text-sm font-semibold text-creme transition-colors duration-200 hover:bg-ouro hover:text-mate-escuro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ouro">Sua história também cabe aqui<ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" /></Link>
                </div>
            </div>
            <nav aria-label="Cadernos culturais" className="mt-3 grid grid-cols-2 gap-3 md:mt-4 md:gap-4 lg:grid-cols-4">
                {notebooks.map(notebook => { const Icon = cultureLinks.find(item => item.href === `/cadernos/${notebook.slug}`)?.icon ?? BookOpen; return <Link href={`/cadernos/${notebook.slug}`} key={notebook.slug} className={chip}><Icon aria-hidden="true" className={chipIcon} /><span className="min-w-0"><span className={chipTitle}>{notebook.title}</span>{notebook.count > 0 && <span className="block text-xs text-stone-600">{notebook.count} {notebook.count === 1 ? 'leitura' : 'leituras'}</span>}</span></Link>; })}
                {cultureLinks.filter(item => item.href === '/ditados').map(item => <Link href={item.href} key={item.href} className={chip}><item.icon aria-hidden="true" className={chipIcon} /><span className={chipTitle}>{item.label}</span></Link>)}
            </nav>
            <nav aria-label="Mais da Nossa Terra" className="mt-3 grid gap-3 sm:grid-cols-3 md:mt-4 md:gap-4">{landLinks.filter(item => !['/nossa-terra', '/agenda-regional'].includes(item.href)).map(item => <Link href={item.href} key={item.href} className={`${chip} bg-[#dfe8d6]! border-[#cfdcc3]!`}><item.icon aria-hidden="true" className={chipIcon} /><span className="min-w-0"><span className={chipTitle}>{item.label}</span>{item.description && <span className="block text-xs text-[#4c5a4c]">{item.description}</span>}</span></Link>)}</nav>
        </section>

        {!searching && stories}
        {saying && <section aria-label="Ditado popular" className="bg-mate py-10 text-creme md:py-12"><div className="mx-auto grid max-w-7xl px-4 sm:px-5 gap-4 md:grid-cols-[.35fr_1fr] md:items-center"><p className="text-xs font-bold uppercase tracking-[.2em] text-ouro">Da sabedoria popular</p><div><blockquote className="font-serif text-2xl font-bold leading-snug md:text-4xl">“{saying.phrase}”</blockquote><p className="mt-3 max-w-2xl text-sm leading-6 text-[#dbe0d8]">{saying.meaning}{saying.source_note && <span className="mt-2 block text-xs text-[#b8c3b6]">{saying.source_note}</span>}</p><Link href="/ditados" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-ouro underline">Conheça outros ditados</Link></div></div></section>}
        {photographicMemories.length > 0 && <section aria-labelledby="photo-memories-title" className="mx-auto max-w-7xl px-5 py-12 md:py-16"><div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.22em] text-terracota-escura">Acervo fotográfico · histórias publicadas</p><h2 id="photo-memories-title" className="mt-2 font-serif text-3xl font-bold text-mate">Imagens que guardam lugar</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">Fotografias ligadas a histórias e lembranças aprovadas pela equipe editorial.</p></div><Link href="/minha-regiao" className="text-sm font-semibold text-mate underline">Explorar por localidade ↗</Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{photographicMemories.map(memory => { const placeHref = memory.municipality_code ? `/minha-regiao?state=${memory.origin_state ?? ''}&municipality_code=${memory.municipality_code}` : `/minha-regiao${memory.origin_state ? `?state=${memory.origin_state}` : ''}`; return <article key={memory.id} className="overflow-hidden rounded-2xl border border-linha bg-papel"><button type="button" onClick={() => setSelectedMemory(memory)} className="group block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota"><img src={`/storage/${memory.cover_path}`} alt={memory.cover_media.alt_text || memory.title} width={memory.cover_media.width ?? undefined} height={memory.cover_media.height ?? undefined} loading="lazy" decoding="async" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="aspect-[4/3] w-full bg-areia object-cover transition group-hover:scale-[1.02]"/><span className="block p-4"><span className="text-xs font-bold uppercase tracking-wider text-terracota-escura">{labels[memory.type] ?? memory.type}</span><span className="mt-2 block font-serif text-lg font-bold text-mate">{memory.title}</span>{memory.cover_media.credit && <span className="mt-2 block text-xs text-stone-600">Crédito: {memory.cover_media.credit}</span>}</span></button><Link href={placeHref} className="block border-t border-linha px-4 py-3 text-sm font-semibold text-mate underline">{memory.origin_city ? `${memory.origin_city}${memory.origin_state ? ` · ${memory.origin_state}` : ''}` : memory.origin_state || 'Descobrir localidade'} ↗</Link></article>; })}</div></section>}
        {categories.length > 0 && <section className="pt-10"><div className="mx-auto max-w-7xl px-4 sm:px-5"><p className="text-xs font-bold uppercase tracking-[.22em] text-terracota-escura">Assuntos que nos aproximam</p><div className="mt-5 flex flex-wrap gap-3">{categories.map(category => <Link key={category.slug} href={`/?categoria=${category.slug}`} className="rounded-full border border-[#a69a84] px-5 py-3 text-sm font-semibold hover:border-mate hover:bg-mate hover:text-white">{category.name} ↗</Link>)}</div></div></section>}
        {collections.length > 0 && <section className="mt-10 bg-areia py-10 md:py-14"><div className="mx-auto max-w-7xl px-4 sm:px-5"><p className="text-xs font-bold uppercase tracking-[.22em] text-terracota-escura">Leituras em conjunto</p><div className="mt-2 flex flex-wrap items-end justify-between gap-3"><h2 className="font-serif text-3xl font-bold">Coleções da redação</h2><Link href="/cadernos/historias" className="text-sm font-semibold text-mate underline">Explorar cadernos</Link></div><div className="mt-7 grid gap-4 md:grid-cols-2">{collections.map((collection, index) => <Link key={collection.id} href={`/colecoes/${collection.slug}`} className={`group flex min-h-40 flex-col justify-between rounded-2xl p-6 ${index === 0 ? 'bg-mate text-white' : 'bg-papel'}`}><span className={`text-xs font-bold uppercase tracking-widest ${index === 0 ? 'text-ouro' : 'text-terracota-escura'}`}>{collection.publications_count} histórias · coleção editorial</span><div><h3 className="font-serif text-2xl font-bold">{collection.name}</h3><p className={`mt-2 max-w-xl text-sm leading-6 ${index === 0 ? 'text-[#dbe0d8]' : 'text-stone-600'}`}>{collection.description}</p></div></Link>)}</div></div></section>}

        {upcomingEvents.length > 0 && <section aria-labelledby="home-agenda-title" className={`${section} pt-12 md:pt-16`}>
            <SectionHeading id="home-agenda-title" title="Próximos encontros" intro="Eventos com município, data e fonte conferidos." action={{ href: '/agenda-regional', label: 'Agenda completa' }} />
            <ul className="mt-5 grid gap-3 md:grid-cols-3 md:gap-4">{upcomingEvents.map(event => { const [, month, day] = event.starts_on.split('-').map(Number); return <li key={event.id}><Link href={`/agenda-regional/${event.slug}`} className="portal-card group flex h-full items-start gap-4 rounded-2xl border border-linha bg-papel p-4">
                <time dateTime={event.starts_on} className="grid w-14 shrink-0 overflow-hidden rounded-xl bg-areia text-center"><span className="bg-terracota-escura py-0.5 text-xs font-bold uppercase text-white">{months[month - 1]}</span><span className="py-1 font-serif text-2xl font-bold text-mate">{day}</span></time>
                <span className="min-w-0"><span className="block text-xs font-semibold text-terracota-escura">{event.category}</span><span className="mt-0.5 block font-serif text-lg font-bold leading-tight text-mate">{event.name}</span><span className="mt-1 flex items-start gap-1 text-sm text-[#5c5a50]"><MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{event.municipality}, {event.state}</span></span>
            </Link></li>; })}</ul>
        </section>}

        {supportAvailable && <section aria-labelledby="home-support-title" className={`${section} pt-12 md:pt-16`}>
            <div className="flex flex-col gap-4 rounded-3xl border border-linha bg-papel p-5 sm:flex-row sm:items-center md:p-7">
                <HandHeart aria-hidden="true" className="size-9 shrink-0 text-terracota-escura" />
                <div className="flex-1"><h2 id="home-support-title" className="font-serif text-xl font-bold text-mate md:text-2xl">Apoie o Desgarrados</h2><p className="mt-1 text-sm leading-6 text-[#5c5a50]">Tudo aqui é gratuito. Se puder e quiser, um Pix de qualquer valor ajuda a manter o portal no ar.</p></div>
                <Link href="/apoie" className="portal-button shrink-0 rounded-full">Quero apoiar</Link>
            </div>
        </section>}
        <Dialog open={Boolean(selectedMemory)} onOpenChange={open => !open && setSelectedMemory(null)}><DialogContent className="max-h-[92dvh] w-[calc(100vw-2rem)] overflow-y-auto border-linha bg-papel p-0 sm:max-w-3xl"><DialogHeader className="px-5 pt-5 text-left sm:px-7"><p className="text-xs font-bold uppercase tracking-widest text-terracota-escura">{selectedMemory ? `${labels[selectedMemory.type] ?? selectedMemory.type}${selectedMemory.origin_city ? ` · ${selectedMemory.origin_city}${selectedMemory.origin_state ? `, ${selectedMemory.origin_state}` : ''}` : selectedMemory.origin_state ? ` · ${selectedMemory.origin_state}` : ''}` : 'Memória publicada'}</p><DialogTitle className="font-serif text-2xl text-mate">{selectedMemory?.title}</DialogTitle><DialogDescription>{selectedMemory?.excerpt || 'Uma lembrança preservada no acervo cultural.'}</DialogDescription></DialogHeader>{selectedMemory && <div className="px-5 pb-6 sm:px-7"><img src={`/storage/${selectedMemory.cover_path}`} alt={selectedMemory.cover_media.alt_text || selectedMemory.title} width={selectedMemory.cover_media.width ?? undefined} height={selectedMemory.cover_media.height ?? undefined} decoding="async" className="max-h-[58dvh] w-full rounded-xl bg-areia object-contain"/><div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600"><span>Fotografia: {selectedMemory.cover_media.credit || 'Crédito não informado'}</span><span>Texto: {selectedMemory.author?.name ?? 'Desgarrados'}</span></div><Link href={`/publicacao/${selectedMemory.slug}`} className="mt-5 inline-flex rounded-lg bg-mate px-5 py-3 text-sm font-semibold text-white">Ler história completa</Link></div>}</DialogContent></Dialog>
    </>;
}

