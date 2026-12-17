import { Link, usePage } from '@inertiajs/react';
import { ChefHat, CookingPot, Link2, MessageCircle, Minus, Plus, Printer, RotateCcw, Share2, Timer, TriangleAlert, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import AdSlot from '@/components/features/ad-slot';
import JsonLd from '@/components/json-ld';
import PhotoCredit, { type CreditedPhoto } from '@/components/portal/photo-credit';
import RecipeCard, { type RecipeCardData } from '@/components/portal/recipe-card';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalSeo from '@/components/portal-seo';
import { duration, FLAVORS } from '@/lib/flavors';
import { formatQuantity, ingredientText, type Ingredient } from '@/lib/recipe-quantity';
import SeeAlso, { type SeeAlsoLink } from '@/components/portal/see-also';
import { absoluteUrl } from '@/lib/seo';

type Recipe = {
    id: number; title: string; slug: string; excerpt: string | null; body: string | null; credit: string | null;
    source_references: { name: string; url: string; note?: string | null }[] | null;
    seo_title: string | null; seo_description: string | null; published_at: string; updated_at: string;
    rights_type: string | null; rights_author: string | null; author: string | null;
    category: { name: string; slug: string } | null;
    cover: { src: string; srcset?: string | null; alt: string; width: number | null; height: number | null; ai: boolean } | null;
    cover_media: CreditedPhoto | null;
    prep_minutes: number | null; cook_minutes: number | null; total_minutes: number | null;
    yield_quantity: number | null; yield_unit: string | null; difficulty: string | null; difficulty_label: string | null; alcoholic: boolean;
    tips: string[] | null; variations: string[] | null; ingredients: Ingredient[]; steps: string[];
};

const iso = (minutes: number | null) => (minutes === null ? undefined : `PT${minutes}M`);

export default function RecipePage({ recipe: r, related, seeAlso = [] }: { recipe: Recipe; related: RecipeCardData[]; seeAlso?: SeeAlsoLink[] }) {
    const { props } = usePage<{ appUrl?: string }>();
    const base = r.yield_quantity ?? null;
    const [portions, setPortions] = useState<number | null>(base);
    const factor = base && portions ? portions / base : 1;
    const storageKey = `desgarrados:receita:${r.slug}`;
    const [checked, setChecked] = useState<number[]>([]);
    const [shareStatus, setShareStatus] = useState('');
    // Known only in the browser: the server renders the "copy link" form and the phone swaps it after loading.
    const [canShare, setCanShare] = useState(false);
    useEffect(() => setCanShare(typeof navigator.share === 'function'), []);
    // Kitchen mode: larger text and, where the phone allows, a screen that does not go dark with flour on the hands.
    const [kitchen, setKitchen] = useState(false);
    const [awake, setAwake] = useState<'off' | 'on' | 'unsupported'>('off');
    useEffect(() => {
        if (!kitchen) return;
        let lock: WakeLockSentinel | null = null;
        let cancelled = false;
        async function hold() {
            if (!('wakeLock' in navigator)) { setAwake('unsupported'); return; }
            try { lock = await navigator.wakeLock.request('screen'); if (cancelled) await lock.release(); else setAwake('on'); } catch { setAwake('unsupported'); }
        }
        const again = () => { if (document.visibilityState === 'visible') void hold(); };
        void hold();
        document.addEventListener('visibilitychange', again);

        return () => { cancelled = true; document.removeEventListener('visibilitychange', again); void lock?.release().catch(() => undefined); setAwake('off'); };
    }, [kitchen]);
    const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${r.title} — receita no Desgarrados: ${absoluteUrl(props.appUrl, `${FLAVORS}/${r.slug}`)}`)}`;
    const scalable = r.ingredients.some(item => item.scalable && item.quantity !== null);
    const step = base && base < 4 ? 0.5 : 1;

    // The ticks stay on this device only, so the list survives a phone that locks in the middle of the recipe.
    useEffect(() => {
        try { setChecked(JSON.parse(localStorage.getItem(storageKey) ?? '[]') as number[]); } catch { /* storage blocked: start empty */ }
    }, [storageKey]);
    function toggle(id: number) {
        const next = checked.includes(id) ? checked.filter(item => item !== id) : [...checked, id];
        setChecked(next);
        try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* the list still works without memory */ }
    }
    function clearChecks() {
        setChecked([]);
        try { localStorage.removeItem(storageKey); } catch { /* nothing to clear */ }
    }

    async function share() {
        const url = window.location.href.split('?')[0];
        try {
            if (navigator.share) {
                await navigator.share({ title: r.title, text: r.excerpt ?? undefined, url });
                return;
            }
            await navigator.clipboard.writeText(url);
            setShareStatus('Endereço copiado.');
        } catch (error) {
            if ((error as DOMException)?.name !== 'AbortError') setShareStatus('Não foi possível compartilhar. Copie o endereço do navegador.');
        }
    }

    const groups = useMemo(() => {
        const result: { name: string | null; items: Ingredient[] }[] = [];
        for (const item of r.ingredients) {
            const last = result.at(-1);
            if (last && last.name === item.group) last.items.push(item); else result.push({ name: item.group, items: [item] });
        }

        return result;
    }, [r.ingredients]);

    const facts = [
        r.prep_minutes !== null && ['Preparo', duration(r.prep_minutes)],
        r.cook_minutes ? ['Cozimento', duration(r.cook_minutes)] : null,
        r.total_minutes !== null && ['Tempo total', duration(r.total_minutes)],
        base && ['Rende', `${formatQuantity(base, null)} ${r.yield_unit ?? ''}`.trim()],
        r.difficulty_label && ['Dificuldade', r.difficulty_label],
    ].filter(Boolean) as [string, string][];

    return <>
        <PortalSeo title={r.seo_title || `${r.title} · receita`} description={r.seo_description || r.excerpt} type="article" image={r.cover?.src ?? null} imageAlt={r.cover?.alt ?? null} article={{ publishedTime: r.published_at, modifiedTime: r.updated_at, section: r.category?.name }} />
        {/* Only what the recipe really has: no ratings, nutrition or invented times. */}
        <JsonLd id="recipe" schema={{
            '@type': 'Recipe', name: r.title, description: r.seo_description || r.excerpt,
            image: r.cover ? [absoluteUrl(props.appUrl, r.cover.src)] : null,
            author: r.author ? { '@type': 'Organization', name: r.author } : null,
            datePublished: r.published_at, recipeCategory: r.category?.name, recipeCuisine: 'Gaúcha',
            prepTime: iso(r.prep_minutes), cookTime: r.cook_minutes ? iso(r.cook_minutes) : undefined, totalTime: iso(r.total_minutes),
            recipeYield: base ? `${formatQuantity(base, null)} ${r.yield_unit ?? ''}`.trim() : undefined,
            recipeIngredient: r.ingredients.map(item => ingredientText(item)),
            recipeInstructions: r.steps.map((text, index) => ({ '@type': 'HowToStep', position: index + 1, text })),
            inLanguage: 'pt-BR',
        }} />
        <article className={`recipe-page mx-auto max-w-5xl px-4 pb-14 pt-6 sm:px-5 ${kitchen ? 'recipe-kitchen' : ''}`}>
            <div className="print:hidden"><PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Sabores da Terra', href: FLAVORS }, ...(r.category ? [{ label: r.category.name, href: `${FLAVORS}/categoria/${r.category.slug}` }] : []), { label: r.title }]} /></div>
            <header className="mt-4 grid gap-6 md:grid-cols-[1.1fr_.9fr] md:items-center">
                <div>
                    <p className="text-xs font-bold uppercase tracking-[.2em] text-terracota-escura">{r.category?.name ?? 'Receita'} · Sabores da Terra</p>
                    <h1 className="mt-3 font-serif text-4xl font-bold leading-tight text-mate md:text-5xl">{r.title}</h1>
                    {r.excerpt && <p className="mt-4 text-lg leading-8 text-[#5c5a50]">{r.excerpt}</p>}
                    <div className="mt-5 flex flex-wrap gap-2 print:hidden">
                        <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota"><Printer aria-hidden="true" className="size-4" />Imprimir</button>
                        <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota">{canShare ? <Share2 aria-hidden="true" className="size-4" /> : <Link2 aria-hidden="true" className="size-4" />}Compartilhar</button>
                        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-linha-forte px-4 text-sm font-semibold text-mate hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota"><MessageCircle aria-hidden="true" className="size-4" />WhatsApp<span className="sr-only"> (abre em nova janela)</span></a>
                        <button type="button" aria-pressed={kitchen} onClick={() => setKitchen(value => !value)} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota ${kitchen ? 'border-mate bg-mate text-creme' : 'border-linha-forte text-mate hover:bg-areia'}`}><CookingPot aria-hidden="true" className="size-4" />Modo cozinha</button>
                        <span role="status" className="self-center text-sm text-mate">{shareStatus}{kitchen && (awake === 'on' ? 'Letra maior e tela acesa enquanto a receita estiver aberta.' : awake === 'unsupported' ? 'Letra maior. Este aparelho não deixa o site manter a tela acesa.' : '')}</span>
                    </div>
                </div>
                {r.cover && <figure className="print:hidden"><img src={r.cover.src} srcSet={r.cover.srcset ?? undefined} sizes="(min-width: 768px) 440px, 100vw" alt={r.cover.alt} width={r.cover.width ?? 1200} height={r.cover.height ?? 800} decoding="async" fetchPriority="high" className="aspect-[4/3] w-full rounded-2xl bg-areia object-cover" /><PhotoCredit media={r.cover_media} className="mt-2 text-right text-xs text-stone-600" /></figure>}
            </header>

            <dl className="mt-8 grid grid-cols-2 gap-3 rounded-2xl bg-areia p-4 sm:grid-cols-3 md:grid-cols-5 print:bg-transparent print:p-0">
                {facts.map(([label, value]) => <div key={label}><dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terracota-escura">{label === 'Rende' ? <Users aria-hidden="true" className="size-3.5" /> : label === 'Dificuldade' ? <ChefHat aria-hidden="true" className="size-3.5" /> : <Timer aria-hidden="true" className="size-3.5" />}{label}</dt><dd className="mt-1 font-serif text-lg font-bold text-mate">{value}</dd></div>)}
            </dl>

            {r.alcoholic && <aside className="mt-5 flex gap-3 rounded-2xl border border-terracota/40 bg-papel p-4 text-sm leading-6 text-[#4d4a42]"><TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-terracota-escura" /><p><strong className="text-mate">Contém álcool.</strong> Proibida a venda e o consumo por menores de 18 anos. Aprecie com moderação e, se beber, não dirija.</p></aside>}

            <div className="mt-10 grid gap-10 md:grid-cols-[.85fr_1.15fr]">
                <section aria-labelledby="ingredients-title" className="md:sticky md:top-24 md:self-start print:static">
                    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="ingredients-title" className="font-serif text-2xl font-bold text-mate">Ingredientes</h2>
                        {checked.length > 0 && <button type="button" onClick={clearChecks} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-mate underline print:hidden"><RotateCcw aria-hidden="true" className="size-4" />Desmarcar tudo</button>}</div>
                    {base && scalable && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-linha bg-papel p-3 print:hidden">
                        <span id="portions-label" className="text-sm font-semibold text-mate">Rendimento</span>
                        <div className="flex items-center gap-1" role="group" aria-labelledby="portions-label">
                            <button type="button" onClick={() => setPortions(value => Math.max(step, (value ?? base) - step))} aria-label="Diminuir o rendimento" className="inline-flex size-11 items-center justify-center rounded-full border border-linha-forte text-mate hover:bg-areia"><Minus aria-hidden="true" className="size-4" /></button>
                            <output aria-live="polite" className="min-w-24 text-center font-semibold">{formatQuantity(portions ?? base, null)} {r.yield_unit}</output>
                            <button type="button" onClick={() => setPortions(value => Math.min(base * 10, (value ?? base) + step))} aria-label="Aumentar o rendimento" className="inline-flex size-11 items-center justify-center rounded-full border border-linha-forte text-mate hover:bg-areia"><Plus aria-hidden="true" className="size-4" /></button>
                        </div>
                        {portions !== base && <button type="button" onClick={() => setPortions(base)} className="text-sm font-semibold text-mate underline">Voltar ao original</button>}
                        {portions !== base && <p className="w-full text-xs text-stone-600">Quantidades recalculadas. O que está “a gosto” e os tempos não mudam; ao dobrar uma receita, a panela e a forma também precisam crescer.</p>}
                    </div>}
                    {groups.map(group => <div key={group.name ?? 'principal'} className="mt-4">
                        {group.name && <h3 className="mb-1 text-sm font-bold uppercase tracking-wider text-terracota-escura">{group.name}</h3>}
                        <ul className="divide-y divide-linha">{group.items.map(item => <li key={item.id}><label className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><input type="checkbox" checked={checked.includes(item.id)} onChange={() => toggle(item.id)} className="mt-1 size-5 shrink-0 accent-mate print:hidden" /><span className={checked.includes(item.id) ? 'text-stone-500 line-through' : ''}>{ingredientText(item, factor)}</span></label></li>)}</ul>
                    </div>)}
                </section>

                <section aria-labelledby="steps-title">
                    <h2 id="steps-title" className="font-serif text-2xl font-bold text-mate">Modo de preparo</h2>
                    <ol className="mt-4 space-y-5">{r.steps.map((text, index) => <li key={index} className="flex gap-4"><span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mate font-serif font-bold text-creme print:border print:border-grafite print:bg-transparent print:text-grafite">{index + 1}</span><p className="pt-1.5 leading-7"><span className="sr-only">Passo {index + 1}: </span>{text}</p></li>)}</ol>
                    {r.tips && r.tips.length > 0 && <section aria-labelledby="tips-title" className="mt-8 rounded-2xl bg-areia p-5 print:bg-transparent print:p-0"><h2 id="tips-title" className="font-serif text-xl font-bold text-mate">Dicas</h2><ul className="mt-2 list-disc space-y-2 pl-5 leading-7">{r.tips.map(tip => <li key={tip}>{tip}</li>)}</ul></section>}
                    {r.variations && r.variations.length > 0 && <section aria-labelledby="variations-title" className="mt-6"><h2 id="variations-title" className="font-serif text-xl font-bold text-mate">Variações</h2><ul className="mt-2 list-disc space-y-2 pl-5 leading-7">{r.variations.map(item => <li key={item}>{item}</li>)}</ul></section>}
                    <AdSlot placement="recipe-after-content" />
                </section>
            </div>

            {r.body && <section aria-labelledby="context-title" className="mt-12 border-t border-linha pt-8"><h2 id="context-title" className="font-serif text-2xl font-bold text-mate">À mesa, no Sul</h2><div className="editorial-body mt-4" dangerouslySetInnerHTML={{ __html: r.body }} /></section>}
            {r.source_references && r.source_references.length > 0 && <section aria-labelledby="sources-title" className="mt-8 rounded-2xl bg-areia p-5"><h2 id="sources-title" className="font-serif text-xl font-bold text-mate">Fontes</h2><ul className="mt-2 space-y-1">{r.source_references.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-mate underline">{source.name}</a>{source.note && <p className="text-sm text-stone-600">{source.note}</p>}</li>)}</ul></section>}
            <p className="mt-8 text-sm text-stone-600">{r.credit ? `Crédito: ${r.credit}` : 'Receita da redação'}{r.author ? ` · publicada por ${r.author}` : ''}.{r.rights_type === 'public_domain' && r.rights_author ? ` Texto em domínio público · ${r.rights_author}.` : ''}</p>
            <SeeAlso links={seeAlso} />
        </article>
        {related.length > 0 && <section aria-labelledby="related-title" className="bg-areia px-4 py-12 sm:px-5 print:hidden"><div className="mx-auto max-w-5xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-terracota-escura">Mais da cozinha</p><h2 id="related-title" className="mt-2 font-serif text-2xl font-bold text-mate">Outras receitas para a mesma mesa</h2><ul className="mt-5 grid gap-4 sm:grid-cols-3">{related.map(item => <li key={item.id}><RecipeCard item={item} /></li>)}</ul><Link href={FLAVORS} className="mt-6 inline-flex min-h-11 items-center font-semibold text-mate underline">Todas as receitas</Link></div></section>}
    </>;
}
