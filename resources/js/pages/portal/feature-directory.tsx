import { Link, usePage } from '@inertiajs/react';
import { Wheat } from 'lucide-react';
import { useMemo, useState } from 'react';
import ClubAccess from '@/components/club/club-access';
import AdSlot from '@/components/features/ad-slot';
import { GameCard, ToolCard } from '@/components/portal/catalog-cards';
import CategoryFilter from '@/components/portal/category-filter';
import FeaturedGameCard, { type TrucoAccess } from '@/components/portal/featured-game-card';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import { AREAS, areaFeatures, categoriesOf, featurePath, type FeatureArea } from '@/lib/features/catalog';
import { toolIcon } from '@/lib/features/tool-icons';

type Props = { area: FeatureArea; truco?: TrucoAccess; regionalTools?: { enabled: string[]; titles: Partial<Record<string, string>> } };

const ALL = 'Todas';
const TRUCO = 'truco-gaucho';
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
/** Columns of a category in the three-column catalogue, so short ones share a line. */
const spans = ['', 'lg:col-span-1', 'md:col-span-2 lg:col-span-2', 'md:col-span-2 lg:col-span-3'];
const columns = ['', '', 'md:grid-cols-2', 'md:grid-cols-2 lg:grid-cols-3'];

/** Catalogue of the games (with Truco always on top) or of the free tools (by purpose), with search and category filter. */
export default function FeatureDirectory() {
    const { area, truco, regionalTools } = usePage<Props>().props;
    const section = AREAS[area];
    const games = area === 'jogos';
    const items = useMemo(() => areaFeatures(area, regionalTools), [area, regionalTools]);
    const [category, setCategory] = useState(ALL);
    const [query, setQuery] = useState('');
    const needle = normalize(query.trim());
    const filtered = category !== ALL || needle !== '';
    // Truco already has the highlight above, so it joins the grid only as the answer to a filter.
    const visible = items.filter(item => (filtered || item.slug !== TRUCO) && (category === ALL || item.category === category) && (!needle || normalize(`${item.title} ${item.description} ${item.category}`).includes(needle)));
    const other = games ? AREAS.ferramentas : AREAS.jogos;

    return <>
        <PortalSeo title={games ? 'Jogos e passatempos online grátis' : 'Ferramentas e calculadoras online grátis'} description={section.description} />
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: section.title }]} />
        <div className="mx-auto max-w-7xl px-5 pb-4">
            <header className="pb-5 pt-2">
                <h1 className="font-serif text-3xl font-bold leading-tight text-mate md:text-5xl">{section.title}</h1>
                <p className="mt-1.5 max-w-3xl leading-6 text-[#5c5a50] md:mt-2 md:text-lg md:leading-7">{section.description}</p>
            </header>
            {games && truco && <FeaturedGameCard access={truco} className="mb-8 md:mb-10" />}
            <CategoryFilter all={ALL} categories={categoriesOf(items)} category={category} onCategory={setCategory} query={query} onQuery={setQuery} searchLabel={games ? 'Buscar jogo' : 'Buscar ferramenta'} results={visible.length} />
            {visible.length === 0 && <p className="mt-6 rounded-2xl bg-areia p-5 text-mate">Nada encontrado para “{query}”{category !== ALL && ` em ${category}`}. <button type="button" onClick={() => { setQuery(''); setCategory(ALL); }} className="min-h-11 font-semibold underline">Ver tudo</button></p>}
            {games ? <>
                {visible.length > 0 && <section aria-labelledby="games-title" className="mt-6">
                    <h2 id="games-title" className="sr-only">{filtered ? 'Jogos encontrados' : 'Mais jogos'}</h2>
                    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">{visible.map((game, index) => { const wide = !filtered && index === 0; return <li key={game.slug} className={wide ? 'col-span-full lg:col-span-2' : undefined}><GameCard game={game} wide={wide} /></li>; })}</ul>
                </section>}
                <AdSlot placement="games-directory" />
                <div className="mt-10"><ClubAccess /></div>
            </> : <ToolCategories items={visible} withAd={!filtered} />}
            <p className="mt-8 text-sm text-[#5c5a50]">Veja também: <Link href={other.path} className="inline-flex min-h-11 items-center font-semibold text-mate underline">{other.title}</Link></p>
        </div>
    </>;
}

function ToolCategories({ items, withAd }: { items: ReturnType<typeof areaFeatures>; withAd: boolean }) {
    const groups = categoriesOf(items).map(name => ({ name, id: `cat-${normalize(name).replace(/\W+/g, '-')}`, tools: items.filter(item => item.category === name) }));
    const renderGroups = (list: typeof groups) => <div className="grid gap-x-4 gap-y-8 md:grid-cols-2 lg:grid-cols-3">{list.map(group => { const size = Math.min(group.tools.length, 3); return <section key={group.name} aria-labelledby={group.id} className={spans[size]}>
        <h2 id={group.id} className="font-serif text-xl font-bold text-mate md:text-2xl">{group.name}</h2>
        <ul className={`mt-3 grid gap-3 md:gap-4 ${columns[size]}`}>{group.tools.map(tool => <li key={tool.slug}><ToolCard href={featurePath(tool)} icon={toolIcon(tool.slug)} title={tool.title} description={tool.description} note={tool.regionalTool && 'Central Campeira'} /></li>)}</ul>
    </section>; })}</div>;

    return <div className="mt-6">
        {withAd ? <>{renderGroups(groups.slice(0, 2))}<AdSlot placement="tools-directory" /><div className="mt-8">{renderGroups(groups.slice(2))}</div></> : renderGroups(groups)}
        <Link href="/nossa-terra#ferramentas" className="portal-card group mt-8 flex items-center gap-4 rounded-2xl border border-[#cfdcc3] bg-[#dfe8d6] p-5"><Wheat aria-hidden="true" className="card-art size-7 shrink-0 text-mate" /><span><span className="block font-serif text-lg font-bold text-mate">Mais calculadoras para o campo</span><span className="mt-0.5 block text-sm leading-5 text-grafite">Sementes, arrobas, lotação, leite, lã e outras contas na Central Campeira</span></span></Link>
    </div>;
}
