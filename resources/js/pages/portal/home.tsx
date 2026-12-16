import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, BookOpen, HandHeart, MapPin } from 'lucide-react';
import AdminPagination from '@/components/admin-pagination';
import AdSlot from '@/components/features/ad-slot';
import JsonLd from '@/components/json-ld';
import { BentoGrid, FeatureCard } from '@/components/portal/bento-grid';
import { GameCard, ToolCard } from '@/components/portal/catalog-cards';
import FeaturedGameCard, { type TrucoAccess } from '@/components/portal/featured-game-card';
import RecipeCard, { type RecipeCardData } from '@/components/portal/recipe-card';
import SectionHeading from '@/components/portal/section-heading';
import PortalHeroImage from '@/components/portal-hero-image';
import PortalSeo from '@/components/portal-seo';
import { useSupportAvailable } from '@/components/support-nudge';
import { useCultureLinks } from '@/hooks/use-culture-links';
import { useNavigation } from '@/hooks/use-navigation';
import { featurePath, findFeature } from '@/lib/features/catalog';
import { FLAVORS } from '@/lib/flavors';
import { toolIcon } from '@/lib/features/tool-icons';
import { CULTURAL_REGION, sectionIcons } from '@/lib/public-navigation';
import { regionalTools } from '@/lib/regional-tools';
import { publicationLabels as labels } from '@/lib/publication-labels';
import { toolPath, type ToolId } from '@/lib/regional-tools-catalog';

type Publication = { id: number; title: string; slug: string; excerpt: string | null; type: string; is_featured: boolean; published_at: string; author: { name: string }; category: { name: string } | null };
type Notebook = { slug: string; title: string; intro: string; type: string; count: number };
type UpcomingEvent = { id: number; name: string; slug: string; category: string; municipality: string; state: string; venue: string | null; starts_on: string; ends_on: string | null };
type Props = {
    flavors?: { recipes: RecipeCardData[]; categories: { slug: string; name: string; count: number }[] };
    truco: TrucoAccess; upcomingEvents: UpcomingEvent[];
    publications: { data: Publication[]; links: { url: string | null; label: string; active: boolean }[] };
    notebooks: Notebook[]; featuredTools: { id: ToolId; title: string | null }[];
    query?: string | null; controller?: { name: string; email: string } | null;
};

/** A short, editorial choice. The catalogues have the rest. */
const homeGames = ['jogo-da-memoria', 'caca-palavras', 'quiz-cultura-gaucha', 'jogo-da-forca'].map(slug => findFeature('jogos', slug)!);
const homeTools = ['calculadora-de-porcentagem', 'calculadora-de-desconto', 'diferenca-entre-datas'].map(slug => findFeature('ferramentas', slug)!);
/** At most four tools: the three general ones and the first one chosen for the Central Campeira. */
const TOOLS_ON_HOME = 4;
const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const chip = 'portal-card group flex min-h-14 min-w-0 items-center gap-3 rounded-2xl border border-linha bg-papel p-3';
const section = 'reveal mx-auto max-w-7xl px-4 sm:px-5';

/**
 * The home page (DESG-21.1): a door to the areas, not a list of the archive. Every block is a short,
 * fixed choice made by the server; lists, pages and filters live in the catalogues.
 */
export default function Home({ flavors = { recipes: [], categories: [] }, truco, upcomingEvents = [], publications, notebooks, featuredTools = [], query, controller = null }: Props) {
    const { props, url } = usePage<{ appUrl?: string; portalSettings?: Record<string, string | null> }>();
    const { appUrl, portalSettings } = props;
    const siteName = portalSettings?.portal_name || 'Desgarrados';
    const supportAvailable = useSupportAvailable();
    const cultureLinks = useCultureLinks();
    const { culturalSections } = useNavigation();
    // A search keeps its own page of results, above everything else.
    const searching = /[?&](q|categoria)=/.test(url);
    const tools = [
        ...homeTools.map(tool => ({ key: tool.slug, href: featurePath(tool), icon: toolIcon(tool.slug), title: tool.title, description: tool.description, note: undefined as string | undefined })),
        ...featuredTools.flatMap(item => { const tool = regionalTools.find(entry => entry.id === item.id); return tool ? [{ key: item.id, href: toolPath(item.id), icon: tool.icon, title: item.title || tool.title, description: tool.description, note: 'Central Campeira' }] : []; }),
    ].slice(0, TOOLS_ON_HOME);

    const storyCard = (item: Publication) => <Link key={item.id} href={`/publicacao/${item.slug}`} className="portal-card group flex h-full flex-col rounded-2xl border border-linha bg-papel p-4 md:p-5">
        <span className="flex items-center justify-between gap-2 text-xs"><span className="font-bold uppercase tracking-widest text-terracota-escura">{labels[item.type] ?? item.type}</span>{item.is_featured && <span className="text-[#625f55]">Escolha da redação</span>}</span>
        <h3 className="mt-2 font-serif text-lg font-bold leading-tight text-mate group-hover:text-terracota-escura md:text-xl">{item.title}</h3>
        {item.excerpt && <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-[#625f55]">{item.excerpt}</p>}
    </Link>;

    const searchResults = <section aria-labelledby="home-search-title" className="mb-10 bg-areia py-10 md:py-14"><div className="mx-auto max-w-7xl px-4 sm:px-5">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><SectionHeading id="home-search-title" eyebrow="Busca" title={query ? `Histórias com “${query}”` : 'Histórias deste assunto'} /><Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-mate underline">Voltar ao início</Link></div>
        {publications.data.length > 0 ? <div className="grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">{publications.data.map(storyCard)}</div> : <p className="rounded-2xl bg-papel p-6 leading-7 text-[#555247]">Nenhuma história encontrada nesta busca. Tente outro termo ou <Link href={CULTURAL_REGION} className="font-semibold text-mate underline">explore a Cultura Regional</Link>.</p>}
        {publications.links.length > 3 && <AdminPagination links={publications.links} label="Paginação da busca" />}
    </div></section>;

    // Culture boxes: the sections with texts; before there are any, the notebooks with texts.
    const cultureBoxes = culturalSections.length > 0
        ? culturalSections.map(item => ({ href: item.href, title: item.title, icon: sectionIcons[item.slug] ?? BookOpen }))
        : notebooks.map(notebook => ({ href: `/cadernos/${notebook.slug}`, title: notebook.title, icon: cultureLinks.find(link => link.href === `/cadernos/${notebook.slug}`)?.icon ?? BookOpen }));

    return <>
        <PortalSeo title="Desgarrados | Cultura, histórias e tradições do Sul" description={portalSettings?.portal_description} path="/" noindex={searching} />
        <JsonLd id="website" schema={{ '@type': 'WebSite', name: siteName, url: `${appUrl ?? ''}/`, inLanguage: 'pt-BR', description: portalSettings?.portal_description }} />
        {controller && <JsonLd id="controller" schema={{ '@type': 'Person', name: controller.name, url: `${appUrl ?? ''}/`, email: controller.email }} />}

        <h1 className="mx-auto max-w-7xl px-4 pb-3 pt-4 font-serif text-lg font-bold leading-snug text-mate text-balance sm:px-5 md:pb-4 md:pt-5 md:text-2xl">Para quem partiu, para quem ficou e para quem nunca deixou de <i className="text-terracota-escura">pertencer.</i></h1>

        {searching && searchResults}

        <div className="mx-auto max-w-7xl px-4 sm:px-5">
            <BentoGrid>
                <FeaturedGameCard access={truco} className="col-span-2 lg:col-span-8 lg:row-span-2" />
                <FeatureCard href="/jogos" area="games" tone="terracota" title="Jogos e passatempos" description="Memória, forca, quiz e mais, sem cadastro" className="lg:col-span-4" />
                <FeatureCard href="/ferramentas" area="tools" tone="ouro" title="Ferramentas gratuitas" description="Contas, datas e conversões na hora" className="lg:col-span-4" />
                <FeatureCard href={FLAVORS} area="flavors" tone="mate" title="Sabores da Terra" description="Receitas e costumes à mesa" className="lg:col-span-3" />
                <FeatureCard href="/agenda-regional" area="agenda" tone="papel" title="Agenda regional" description="Festas, feiras e feriados do Sul" className="lg:col-span-3" />
                <FeatureCard href="/nossa-terra" area="land" tone="campo" wide title="Nossa Terra" description="Central Campeira, saberes do campo e cultura da região" className="col-span-2 lg:col-span-6" />
            </BentoGrid>
        </div>

        <section aria-labelledby="home-games-title" className={`${section} pt-10 md:pt-14`}>
            <SectionHeading id="home-games-title" title="Jogos para uma pausa" action={{ href: '/jogos', label: 'Todos os jogos' }} />
            <ul className="mt-4 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">{homeGames.map(game => <li key={game.slug}><GameCard game={game} /></li>)}</ul>
        </section>

        <section aria-labelledby="home-tools-title" className={`${section} pt-10 md:pt-14`}>
            <SectionHeading id="home-tools-title" title="Ferramentas úteis" intro="Os valores ficam só no seu aparelho." action={{ href: '/ferramentas', label: 'Todas as ferramentas' }} />
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-4">{tools.map(tool => <li key={tool.key}><ToolCard href={tool.href} icon={tool.icon} title={tool.title} description={tool.description} note={tool.note} /></li>)}</ul>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-5"><AdSlot placement="home-inline" /></div>

        <section aria-labelledby="home-culture-title" className={`${section} pt-10 md:pt-14`}>
            <div className="relative isolate flex min-h-52 items-end overflow-hidden rounded-3xl bg-mate p-5 text-creme md:min-h-64 md:p-8">
                <PortalHeroImage webpSrc="/images/brand/hero-oficial.webp" fallbackSrc="/images/brand/hero-oficial.png" width={1672} height={941} lazy />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#14241c] via-[#14241c]/80 to-[#14241c]/30" />
                <div className="relative max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[.18em] text-ouro">Da nossa gente · cultura, memória e pertencimento</p>
                    <h2 id="home-culture-title" className="mt-1 font-serif text-2xl font-bold leading-tight md:text-4xl">Histórias para levar contigo</h2>
                    <p className="mt-2 hidden leading-7 text-[#e7ece4] sm:block">Histórias de quem partiu, lembranças que ficaram e tradições que viajam junto com a gente.</p>
                </div>
            </div>
            {cultureBoxes.length > 0 && <nav aria-label="Categorias culturais" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:mt-4 md:gap-3 lg:grid-cols-4">
                {cultureBoxes.map(box => <Link key={box.href} href={box.href} className={chip}><box.icon aria-hidden="true" className="card-art size-5 shrink-0 text-terracota-escura" /><span className="min-w-0 font-serif text-sm font-bold leading-tight text-mate md:text-base">{box.title}</span></Link>)}
            </nav>}
            {!searching && (publications.data.length > 0
                ? <ul aria-label="Histórias escolhidas" className="mt-4 grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-4">{publications.data.map(item => <li key={item.id}>{storyCard(item)}</li>)}</ul>
                : <p className="mt-4 rounded-2xl bg-areia p-5 leading-7 text-[#555247]">As primeiras histórias estão a caminho. Tem uma para contar? <Link href="/contribua" className="font-semibold text-mate underline">Deixe sua história</Link></p>)}
            <div className="mt-4 flex flex-wrap gap-2">
                <Link href={CULTURAL_REGION} className="portal-button group inline-flex items-center gap-2 rounded-full">Explorar todas as histórias<ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" /></Link>
                <Link href="/contribua" className="inline-flex min-h-11 items-center rounded-full border border-linha-forte px-5 text-sm font-semibold text-mate hover:bg-areia">Deixe sua história</Link>
            </div>
        </section>

        {flavors.recipes.length > 0 && <section aria-labelledby="home-flavors-title" className={`${section} pt-10 md:pt-14`}>
            <SectionHeading id="home-flavors-title" eyebrow="Sabores da Terra" title="Receitas que passam de mão em mão" action={{ href: FLAVORS, label: 'Todas as receitas' }} />
            {/* On phones the recipes slide sideways, by hand only: the page does not grow. */}
            <ul className="-mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0">{flavors.recipes.map(item => <li key={item.id} className="w-[78%] shrink-0 snap-start sm:w-auto"><RecipeCard item={item} /></li>)}</ul>
        </section>}

        {upcomingEvents.length > 0 && <section aria-labelledby="home-agenda-title" className={`${section} pt-10 md:pt-14`}>
            <SectionHeading id="home-agenda-title" title="Próximos encontros" intro="Eventos com município, data e fonte conferidos." action={{ href: '/agenda-regional', label: 'Ver agenda completa' }} />
            <ul className="mt-4 grid gap-3 md:grid-cols-3 md:gap-4">{upcomingEvents.map(event => { const [, month, day] = event.starts_on.split('-').map(Number); return <li key={event.id}><Link href={`/agenda-regional/${event.slug}`} className="portal-card group flex h-full items-start gap-4 rounded-2xl border border-linha bg-papel p-4">
                <time dateTime={event.starts_on} className="grid w-14 shrink-0 overflow-hidden rounded-xl bg-areia text-center"><span className="bg-terracota-escura py-0.5 text-xs font-bold uppercase text-white">{months[month - 1]}</span><span className="py-1 font-serif text-2xl font-bold text-mate">{day}</span></time>
                <span className="min-w-0"><span className="block text-xs font-semibold text-terracota-escura">{event.category}</span><span className="mt-0.5 block font-serif text-lg font-bold leading-tight text-mate">{event.name}</span><span className="mt-1 flex items-start gap-1 text-sm text-[#5c5a50]"><MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{event.municipality}, {event.state}</span></span>
            </Link></li>; })}</ul>
        </section>}

        {supportAvailable && <section aria-labelledby="home-support-title" className={`${section} pt-10 md:pt-14`}>
            <div className="flex flex-col gap-4 rounded-3xl border border-linha bg-papel p-5 sm:flex-row sm:items-center md:p-7">
                <HandHeart aria-hidden="true" className="size-9 shrink-0 text-terracota-escura" />
                <div className="flex-1"><h2 id="home-support-title" className="font-serif text-xl font-bold text-mate md:text-2xl">Apoie o Desgarrados</h2><p className="mt-1 text-sm leading-6 text-[#5c5a50]">Tudo aqui é gratuito. Se puder e quiser, um Pix de qualquer valor ajuda a manter o portal no ar.</p></div>
                <Link href="/apoie" className="portal-button shrink-0 rounded-full">Quero apoiar</Link>
            </div>
        </section>}

    </>;
}
