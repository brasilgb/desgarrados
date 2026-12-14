import { Link, usePage } from '@inertiajs/react';
import { Calculator, Gamepad2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import ClubAccess from '@/components/club/club-access';
import AdSlot from '@/components/features/ad-slot';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import { Input } from '@/components/ui/input';
import { AREAS, KIND_LABELS, areaFeatures, categoriesOf, featurePath, type FeatureArea } from '@/lib/features/catalog';

type Props = { area: FeatureArea; regionalTools?: { enabled: string[]; titles: Partial<Record<string, string>> } };

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');

/** Index of the free tools or of the games, grouped by category, with search and category filter. */
export default function FeatureDirectory() {
    const { area, regionalTools } = usePage<Props>().props;
    const section = AREAS[area];
    const items = useMemo(() => areaFeatures(area, regionalTools), [area, regionalTools]);
    const categories = categoriesOf(items);
    const [category, setCategory] = useState('Todas');
    const [query, setQuery] = useState('');
    const needle = normalize(query.trim());
    const visible = items.filter(item => (category === 'Todas' || item.category === category) && (!needle || normalize(`${item.title} ${item.description} ${item.category}`).includes(needle)));
    const Icon = area === 'jogos' ? Gamepad2 : Calculator;
    const other = area === 'jogos' ? AREAS.ferramentas : AREAS.jogos;

    return <>
        <PortalSeo title={area === 'jogos' ? 'Jogos e passatempos online grátis' : 'Ferramentas e calculadoras online grátis'} description={section.description} />
        <header className="bg-[#31453b] px-5 pb-8 pt-8 text-[#f5f0e6] md:pb-10 md:pt-12">
            <div className="mx-auto max-w-5xl">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-[#d4a476]"><Icon aria-hidden="true" className="h-4 w-4" />Desgarrados</p>
                <h1 className="mt-3 font-serif text-3xl font-bold md:text-5xl">{section.title}</h1>
                <p className="mt-3 max-w-3xl leading-7 text-[#dbe0d8]">{section.description}</p>
            </div>
        </header>
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: section.title }]} />
        <section className="mx-auto max-w-5xl px-5 pb-12 pt-4">
            {area === 'jogos' && <div className="mb-6"><ClubAccess playHref="/jogos/truco-gaucho" /></div>}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div role="group" aria-label="Filtrar por categoria" className="flex flex-wrap gap-2">{['Todas', ...categories].map(name => <button type="button" key={name} aria-pressed={category === name} onClick={() => setCategory(name)} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold ${category === name ? 'border-[#31453b] bg-[#31453b] text-white' : 'border-[#cfc4b2] bg-white hover:border-[#31453b]'}`}>{name}</button>)}</div>
                <label className="relative w-full sm:max-w-xs"><span className="sr-only">Buscar em {section.title.toLocaleLowerCase('pt-BR')}</span><Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" /><Input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar" className="h-11 border-[#cfc4b2] bg-white pl-9" /></label>
            </div>
            <p role="status" aria-live="polite" className="sr-only">{visible.length} {visible.length === 1 ? 'resultado' : 'resultados'}</p>
            {visible.length === 0 ? <p className="mt-8 rounded-2xl bg-[#e8dfcf] p-5 text-[#31453b]">Nada encontrado para “{query}”. <button type="button" onClick={() => { setQuery(''); setCategory('Todas'); }} className="font-semibold underline">Ver tudo</button></p>
                : categoriesOf(visible).map(name => <section key={name} aria-labelledby={`cat-${normalize(name).replace(/\W+/g, '-')}`} className="mt-8">
                    <h2 id={`cat-${normalize(name).replace(/\W+/g, '-')}`} className="font-serif text-2xl font-bold text-[#31453b]">{name}</h2>
                    <ul className="mt-3 divide-y divide-[#e2d9c9] rounded-2xl border border-[#ded5c5] bg-[#fbf8f1]">{visible.filter(item => item.category === name).map(item => <li key={item.slug}><Link href={featurePath(item)} className="flex flex-col gap-1 px-5 py-4 hover:bg-[#f3ede1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bb623e] sm:flex-row sm:items-baseline sm:gap-4"><span className="font-semibold text-[#31453b] sm:w-64 sm:shrink-0">{item.title}</span><span className="text-sm leading-6 text-[#625f55]">{item.description}{item.regionalTool && <span className="ml-1 text-xs text-[#9a4a2a]">· Central Campeira</span>}</span></Link></li>)}</ul>
                    {area === 'ferramentas' && name === 'Viagem e transporte' && <p className="mt-2 text-sm text-[#625f55]">Mais calculadoras para o campo na <Link href="/nossa-terra#ferramentas" className="font-semibold text-[#31453b] underline">Central Campeira</Link>.</p>}
                </section>)}
            <AdSlot placement="directory-after-list" />
            <p className="mt-10 text-sm text-[#625f55]">Veja também: <Link href={other.path} className="font-semibold text-[#31453b] underline">{other.title}</Link></p>
        </section>
    </>;
}
