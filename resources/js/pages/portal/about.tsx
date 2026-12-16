import { Link } from '@inertiajs/react';
import { ArrowRight, BookOpen, CalendarRange, Calculator, Compass, HandHeart, Spade, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';
import { cn } from '@/lib/utils';

type Props = { page: { title: string; slug: string; summary: string | null; body: string }; indexable: boolean; areas: { culture: boolean; flavors: boolean; agenda: boolean } };

type Area = { title: string; text: string; href: string; icon: LucideIcon; ready: boolean; tone: string };

/**
 * The About page: the portal frames the text the team keeps in the panel (title, summary and body are
 * never replaced here). Areas that are not open yet say so instead of linking to an empty page.
 */
export default function AboutPage({ page, indexable, areas }: Props) {
    const offer: Area[] = [
        { title: 'Cultura e memória', text: 'Causos, lendas, mistérios, costumes e histórias de quem partiu e de quem ficou.', href: '/cultura-regional', icon: BookOpen, ready: areas.culture, tone: 'bg-mate text-creme' },
        { title: 'Sabores da Terra', text: 'Receitas de família e os costumes à mesa, do churrasco ao chimarrão.', href: '/sabores-da-terra', icon: UtensilsCrossed, ready: areas.flavors, tone: 'bg-[#efe1c8] text-terracota-escura' },
        { title: 'Agenda regional', text: 'Festas, rodeios, feiras e feriados, com data, lugar e fonte conferidos.', href: '/agenda-regional', icon: CalendarRange, ready: areas.agenda, tone: 'bg-papel text-mate border border-linha' },
        { title: 'Jogos', text: 'Truco Gaúcho contra o computador e com amigos, e passatempos para uma pausa.', href: '/jogos', icon: Spade, ready: true, tone: 'bg-terracota-escura text-creme' },
        { title: 'Ferramentas gratuitas', text: 'Calculadoras e utilidades para o dia a dia e para a lida no campo.', href: '/ferramentas', icon: Calculator, ready: true, tone: 'bg-ouro text-mate-escuro' },
        { title: 'Feito por quem lê', text: 'Relatos, lembranças e receitas enviados pela comunidade, lidos pela equipe antes de publicar.', href: '/contribua', icon: HandHeart, ready: true, tone: 'bg-[#dfe8d6] text-mate' },
    ];

    return <>
        <PortalSeo title={page.title} description={page.summary ?? 'A distância muda o endereço, mas não muda as raízes.'} path="/sobre" noindex={!indexable} />
        <PortalPageHero image="sobre" eyebrow="Cultura · memória · pertencimento" title={page.title} intro={page.summary} />
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: page.title }]} />

        <section aria-label="Quem somos" className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-5 md:grid-cols-[.9fr_1.1fr] md:py-14">
            <figure className="self-start md:sticky md:top-28">
                <blockquote className="font-serif text-3xl font-bold leading-tight text-mate md:text-4xl">“A distância muda o endereço, mas não muda as raízes.”</blockquote>
                <div aria-hidden="true" className="mt-6 h-2 w-40 rounded-full bg-[repeating-linear-gradient(90deg,var(--color-terracota)_0_18px,var(--color-ouro)_18px_22px,var(--color-mate)_22px_40px)]" />
            </figure>
            {/* Text kept in the panel (Páginas institucionais). */}
            <article className="editorial-body" dangerouslySetInnerHTML={{ __html: page.body }} />
        </section>

        <section aria-labelledby="about-offer-title" className="bg-areia py-12 md:py-16">
            <div className="mx-auto max-w-6xl px-4 sm:px-5">
                <p className="text-xs font-bold uppercase tracking-[.2em] text-terracota-escura">O que a porteira abre</p>
                <h2 id="about-offer-title" className="mt-2 font-serif text-3xl font-bold text-mate">Um lugar para voltar sempre que bater saudade</h2>
                <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">
                    {offer.map(area => {
                        const inner = <><area.icon aria-hidden="true" className="card-art size-7" strokeWidth={1.6} /><span className="mt-4 block font-serif text-xl font-bold">{area.title}</span><span className="mt-1 block text-sm leading-6">{area.text}</span>
                            <span className="mt-auto flex items-center gap-2 pt-4 text-sm font-semibold">{area.ready ? <>Conhecer<ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" /></> : <span className="rounded-full border border-current px-2 py-0.5 text-xs">Em breve</span>}</span></>;
                        const box = cn('flex h-full min-h-48 flex-col rounded-2xl p-5', area.tone);

                        return <li key={area.title}>{area.ready ? <Link href={area.href} className={cn('portal-card group', box)}>{inner}</Link> : <div className={box}>{inner}</div>}</li>;
                    })}
                </ul>
            </div>
        </section>

        <section aria-label="Desgarrados" className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-5 md:py-20">
            <Compass aria-hidden="true" className="mx-auto size-8 text-terracota-escura" />
            <p className="mt-4 font-serif text-2xl font-bold leading-snug text-mate text-balance md:text-4xl">Desgarrados — para quem foi, para quem ficou e para quem nunca deixou de pertencer.</p>
            <p className="mt-8 text-lg text-[#5c5a50]">Seja bem-vindo. <strong className="text-terracota-escura">A porteira está sempre aberta!</strong></p>
            <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/contribua" className="portal-button rounded-full">Deixe sua história</Link><Link href="/proposta-cultural" className="inline-flex min-h-11 items-center rounded-full border border-linha-forte px-5 font-semibold text-mate hover:bg-areia">Nossa proposta cultural</Link></div>
        </section>
    </>;
}
