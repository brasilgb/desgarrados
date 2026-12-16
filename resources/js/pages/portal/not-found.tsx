import { Link } from '@inertiajs/react';
import PortalSeo from '@/components/portal-seo';
import { useCultureLinks } from '@/hooks/use-culture-links';

export default function PortalNotFound({ gone = false }: { gone?: boolean }) {
    const [notebook] = useCultureLinks();
    const next = notebook ?? { href: '/jogos', label: 'Jogos' };

    return <><PortalSeo title={gone ? 'Conteúdo retirado' : 'Página não encontrada'} noindex /><section className="mx-auto max-w-4xl px-5 py-20 text-center md:py-28"><p className="text-xs font-bold uppercase tracking-[.24em] text-terracota-escura">{gone ? '410 · Conteúdo retirado' : '404 · Caminho interrompido'}</p><h1 className="mt-4 font-serif text-4xl font-bold text-mate md:text-6xl">{gone ? 'Este conteúdo saiu do portal.' : 'Esta lembrança ainda não encontrou morada.'}</h1><p className="mx-auto mt-5 max-w-xl leading-7 text-stone-600">{gone ? <>Ele foi retirado na revisão de direitos autorais e não volta a este endereço. <Link href="/direitos-autorais" className="font-semibold text-mate underline">Saiba como cuidamos disso</Link>.</> : 'O endereço pode ter mudado. Volte ao começo ou escolha outro caminho para continuar a viagem.'}</p><div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/" className="rounded-full bg-mate px-5 py-3 font-semibold text-white">Ir para o início</Link><Link href={next.href} className="rounded-full border border-mate px-5 py-3 font-semibold text-mate">Explorar {next.label.toLocaleLowerCase('pt-BR')}</Link></div></section></>;
}
