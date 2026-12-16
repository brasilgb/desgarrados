import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import AdSlot from '@/components/features/ad-slot';
import JsonLd from '@/components/json-ld';
import PortalBreadcrumb from '@/components/portal-breadcrumb';
import PortalPageHero from '@/components/portal-page-hero';
import PortalSeo from '@/components/portal-seo';
import RegionalToolCalculator from '@/components/regional-tool-calculator';
import { regionalToolResultKind } from '@/lib/regional-calculations.js';
import { toolPath, type ToolId } from '@/lib/regional-tools-catalog';
import { regionalTools } from '@/lib/regional-tools';

type Props = { toolId: ToolId; enabledTools: ToolId[]; toolTitles: Partial<Record<ToolId, string>> };

export default function RegionalToolPage({ toolId, enabledTools, toolTitles }: Props) {
    const { appUrl } = usePage<{ appUrl?: string }>().props;
    const base = regionalTools.find(item => item.id === toolId)!;
    const customTitle = toolTitles[toolId]?.trim();
    const tool = { ...base, title: customTitle || base.title };
    // A title renamed in the admin wins; otherwise the catalog's descriptive search title is used.
    const seoTitle = customTitle ? `${customTitle} · Calculadora da Central Campeira` : base.seoTitle;
    const related = regionalTools.filter(item => item.id !== toolId && item.category === tool.category && enabledTools.includes(item.id)).map(item => ({ ...item, title: toolTitles[item.id] || item.title }));
    const conversion = regionalToolResultKind(toolId) === 'conversion';
    const url = `${appUrl ?? ''}${toolPath(toolId)}`;

    return <>
        <PortalSeo title={seoTitle} description={`${tool.description} Calculadora gratuita, sem cadastro e sem guardar seus dados.`} />
        <JsonLd id="tool" schema={{ '@type': 'WebApplication', name: tool.title, url, description: `${tool.description} ${tool.about[0]}`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Qualquer navegador', inLanguage: 'pt-BR', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' } }} />
        <PortalPageHero image="nossa-terra" icon={tool.icon} eyebrow={`Central Campeira · ${tool.category}`} title={tool.title} intro={tool.description} width="medium" />
        <PortalBreadcrumb items={[{ label: 'Portal', href: '/' }, { label: 'Nossa Terra', href: '/nossa-terra' }, { label: tool.title }]} />
        <section aria-labelledby="tool-calculator-title" className="mx-auto max-w-5xl px-5 pb-10 pt-4">
            <div className="rounded-3xl border border-linha bg-papel p-5 sm:p-7">
                <h2 id="tool-calculator-title" className="font-serif text-2xl font-bold text-mate">Faça a conta</h2>
                <p className="mb-6 mt-1 text-sm leading-6 text-[#625f55]">O resultado aparece na hora. Seus valores ficam só neste aparelho; nada é salvo nem enviado.</p>
                <RegionalToolCalculator tool={tool} />
            </div>
        </section>
        <section className="mx-auto grid max-w-5xl gap-10 px-5 pb-12 md:grid-cols-[1.4fr_1fr] md:pb-16">
            <div>
                <h2 className="font-serif text-2xl font-bold text-mate">Para que serve</h2>
                {tool.about.map(paragraph => <p key={paragraph} className="mt-3 leading-7 text-[#3c3a31]">{paragraph}</p>)}
                <h2 className="mt-9 font-serif text-2xl font-bold text-mate">Como usar</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 leading-7 text-[#3c3a31]">
                    <li>Preencha os campos: {tool.fields.map(field => `${field.label.toLocaleLowerCase('pt-BR')}${field.unit ? ` (${field.unit})` : ''}`).join(', ')}.</li>
                    <li>Confira o resultado no quadro verde, que se atualiza a cada valor alterado.</li>
                    <li>Use “Copiar resultado” para guardar ou enviar a conta, ou “Limpar valores” para recomeçar.</li>
                </ol>
                <h2 className="mt-9 font-serif text-2xl font-bold text-mate">Como a conta é feita</h2>
                <ul className="mt-3 space-y-2 leading-7 text-[#3c3a31]">
                    {tool.method.map(formula => <li key={formula} className="rounded-xl bg-[#f3ede1] px-4 py-2 font-mono text-sm">{formula}</li>)}
                </ul>
                <h2 className="mt-9 font-serif text-2xl font-bold text-mate">Sobre o resultado</h2>
                <p className="mt-3 leading-7 text-[#3c3a31]">{conversion
                    ? 'É uma conversão matemática entre unidades, com valores arredondados para facilitar a leitura.'
                    : 'É uma estimativa feita só com os números que você informou. A calculadora não consulta cotações nem dados de mercado e não substitui a orientação de um técnico.'}</p>
                <AdSlot placement="tool-after-content" />
            </div>
            <aside className="space-y-4">
                {related.length > 0 && <nav aria-labelledby="related-tools-title" className="rounded-2xl bg-areia p-5">
                    <h2 id="related-tools-title" className="text-xs font-bold uppercase tracking-widest text-terracota-escura">Outras ferramentas de {tool.category.toLocaleLowerCase('pt-BR')}</h2>
                    <ul className="mt-3 space-y-1">{related.map(item => <li key={item.id}><Link href={toolPath(item.id)} className="group flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-papel"><item.icon aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-mate" /><span><span className="block font-semibold text-mate group-hover:text-terracota-escura">{item.title}</span><span className="block text-xs leading-5 text-[#625f55]">{item.description}</span></span></Link></li>)}</ul>
                </nav>}
                <Link href="/nossa-terra#ferramentas" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-mate underline"><ArrowLeft aria-hidden="true" className="h-4 w-4" />Todas as ferramentas da Central Campeira</Link>
                <Link href="/calendario-rural" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-mate underline">Calendário rural <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
            </aside>
        </section>
    </>;
}
