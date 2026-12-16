import { Link, router } from '@inertiajs/react';
import { ArrowRight, Search } from 'lucide-react';
import type { FormEvent } from 'react';
import AdminPagination from '@/components/admin-pagination';
import AdSlot, { useAdActive } from '@/components/features/ad-slot';
import RecipeCard, { type RecipeCardData } from '@/components/portal/recipe-card';
import SectionHeading from '@/components/portal/section-heading';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';
import { categoryIcon, categoryTone, FLAVORS } from '@/lib/flavors';
import { cn } from '@/lib/utils';

type Category = { id: number; slug: string; name: string; description: string | null; count: number };
type Option = { value: string; label: string };
type Props = {
    category: Category | null;
    categories: Category[];
    featured: RecipeCardData[];
    recipes: { data: RecipeCardData[]; total: number; links: { url: string | null; label: string; active: boolean }[] };
    difficulties: Option[];
    times: Option[];
    filters: { q?: string; dificuldade?: string; tempo?: string };
    hasContent: boolean;
};

const TAGLINE = 'Receitas, tradições e lembranças que passam de geração em geração.';

export default function FlavorsPage({ category, categories, featured, recipes, difficulties, times, filters, hasContent }: Props) {
    const filtered = Boolean(filters.q || filters.dificuldade || filters.tempo);
    const withRecipes = categories.filter(item => item.count > 0);
    // The space for an ad exists only when ads are on, and only between full rows of a long list.
    const adActive = useAdActive('flavors-inline');
    const split = adActive && recipes.data.length > 6 ? 6 : undefined;

    function search(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const target = String(data.get('categoria') || '');
        router.get(target ? `${FLAVORS}/categoria/${target}` : FLAVORS, { q: data.get('q') || undefined, dificuldade: data.get('dificuldade') || undefined, tempo: data.get('tempo') || undefined });
    }

    return <>
        <PortalSeo title={category ? `${category.name} · Sabores da Terra` : 'Sabores da Terra: receitas gaúchas e do Sul'} description={category?.description ?? `${TAGLINE} Churrasco, cozinha campeira, cucas, doces, chimarrão e as receitas de família do Sul.`} noindex={!hasContent} />
        <PortalPageHero image="sabores" eyebrow="Sabores da Terra" title={category?.name ?? 'Sabores da Terra'} intro={category?.description ?? TAGLINE} />
        <PortalBreadcrumb items={category ? [{ label: 'Portal', href: '/' }, { label: 'Sabores da Terra', href: FLAVORS }, { label: category.name }] : [{ label: 'Portal', href: '/' }, { label: 'Sabores da Terra' }]} />

        {categories.length > 0 && <div className="mx-auto max-w-7xl px-4 pb-4 sm:px-5">
            {category === null ? <nav aria-labelledby="flavor-categories-title" className="pt-6"><h2 id="flavor-categories-title" className="sr-only">Categorias de receitas</h2>
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">{categories.map(item => {
                    const Icon = categoryIcon(item.slug);
                    const inner = <><Icon aria-hidden="true" className="card-art size-7 shrink-0" strokeWidth={1.6} /><span className="mt-auto block pt-3"><span className="block font-serif text-lg font-bold leading-tight">{item.name}</span><span className="mt-1 block text-xs font-semibold">{item.count > 0 ? `${item.count} ${item.count === 1 ? 'receita' : 'receitas'}` : 'Em preparação'}</span></span></>;
                    const box = cn('flex h-full min-h-28 flex-col rounded-2xl p-4 md:min-h-32', categoryTone(item.slug));

                    return <li key={item.slug}>{item.count > 0 ? <Link href={`${FLAVORS}/categoria/${item.slug}`} className={cn('portal-card group', box)}>{inner}</Link> : <div aria-disabled="true" className={cn(box, 'border border-dashed border-current/40')}>{inner}</div>}</li>;
                })}</ul>
            </nav> : <nav aria-label="Outras categorias" className="-mx-4 overflow-x-auto px-4 pt-4 sm:mx-0 sm:px-0"><ul className="flex gap-2 sm:flex-wrap">
                <li><Link href={FLAVORS} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia">Todas</Link></li>
                {withRecipes.map(item => { const Icon = categoryIcon(item.slug); const current = item.slug === category.slug; return <li key={item.slug}><Link href={`${FLAVORS}/categoria/${item.slug}`} aria-current={current ? 'page' : undefined} className={cn('inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold', current ? 'border-mate bg-mate text-creme' : 'border-linha-forte text-mate hover:bg-areia')}><Icon aria-hidden="true" className="size-4" />{item.name}</Link></li>; })}
            </ul></nav>}
        </div>}

        {!hasContent ? <section className="mx-auto max-w-3xl px-4 py-10 text-center sm:px-5">
            <h2 className="font-serif text-2xl font-bold text-mate">As primeiras receitas estão no fogo</h2>
            <p className="mt-3 leading-7 text-[#5c5a50]">A redação está conferindo quantidades, tempos e cada passo antes de publicar. Se a sua família guarda uma receita que merece ser contada, mande para a gente.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/contribua" className="portal-button rounded-full">Deixe sua história</Link><Link href="/cultura-regional" className="inline-flex min-h-11 items-center rounded-full border border-linha-forte px-5 font-semibold text-mate hover:bg-areia">Ler a Cultura Regional</Link></div>
        </section> : <>
            {featured.length > 0 && <section aria-labelledby="flavors-featured-title" className="reveal mx-auto max-w-7xl px-4 pt-8 sm:px-5">
                <SectionHeading id="flavors-featured-title" eyebrow="Escolhidas pela redação" title="Para pôr a mesa" />
                <ul className="mt-5 grid gap-4 lg:grid-cols-3">{featured.map((item, index) => <li key={item.id} className={cn(index === 0 && 'lg:col-span-2 lg:row-span-2')}><RecipeCard item={item} large={index === 0} eager={index === 0} /></li>)}</ul>
            </section>}
            <section aria-labelledby="flavors-list-title" className="mx-auto max-w-7xl px-4 pt-10 sm:px-5">
                <h2 id="flavors-list-title" className="font-serif text-2xl font-bold text-mate md:text-3xl">{category ? `Receitas de ${category.name.toLocaleLowerCase('pt-BR')}` : 'Todas as receitas'}</h2>
                <form role="search" onSubmit={search} className="mt-4 grid gap-3 rounded-2xl bg-areia p-4 sm:grid-cols-2 lg:grid-cols-[1fr_13rem_11rem_11rem_auto]">
                    <label className="sr-only" htmlFor="flavors-q">Buscar receita</label>
                    <input id="flavors-q" name="q" type="search" defaultValue={filters.q} placeholder="Buscar receita ou ingrediente" className="portal-field sm:col-span-2 lg:col-span-1" />
                    <label className="sr-only" htmlFor="flavors-category">Categoria</label>
                    <select id="flavors-category" name="categoria" defaultValue={category?.slug ?? ''} className="portal-field"><option value="">Todas as categorias</option>{withRecipes.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select>
                    <label className="sr-only" htmlFor="flavors-difficulty">Dificuldade</label>
                    <select id="flavors-difficulty" name="dificuldade" defaultValue={filters.dificuldade ?? ''} className="portal-field"><option value="">Qualquer dificuldade</option>{difficulties.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                    <label className="sr-only" htmlFor="flavors-time">Tempo total</label>
                    <select id="flavors-time" name="tempo" defaultValue={filters.tempo ?? ''} className="portal-field"><option value="">Qualquer tempo</option>{times.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                    <button className="portal-button inline-flex items-center justify-center gap-2"><Search aria-hidden="true" className="size-4" />Buscar</button>
                </form>
                {filtered && <p className="mt-3 text-sm text-[#5c5a50]" aria-live="polite">{recipes.total} {recipes.total === 1 ? 'receita' : 'receitas'}. <Link href={category ? `${FLAVORS}/categoria/${category.slug}` : FLAVORS} className="font-semibold text-mate underline">Limpar a busca</Link></p>}
                {recipes.data.length > 0
                    ? <>
                        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-5">{recipes.data.slice(0, split).map(item => <li key={item.id}><RecipeCard item={item} /></li>)}</ul>
                        {split !== undefined && <><AdSlot placement="flavors-inline" /><ul aria-label="Mais receitas" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-5">{recipes.data.slice(split).map(item => <li key={item.id}><RecipeCard item={item} /></li>)}</ul></>}
                    </>
                    : <div className="mt-6 rounded-2xl bg-areia p-8"><h3 className="font-serif text-xl font-bold text-mate">Nenhuma receita com esses filtros.</h3><p className="mt-2 text-stone-600">Tente outra palavra, outra categoria ou um tempo maior. A receita da sua família não está aqui? Conte para a gente.</p><Link href="/contribua" className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-mate underline">Deixe sua história<ArrowRight aria-hidden="true" className="size-4" /></Link></div>}
                <AdminPagination links={recipes.links} label="Paginação das receitas" />
            </section>
        </>}
    </>;
}
