import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { AreaIllustration, type AreaId } from '@/components/portal/game-illustration';

/** Mosaic of cards with different sizes: two columns on phones and tablets, twelve on computers. The reading order is the one of the code. */
export function BentoGrid({ children, className = '' }: PropsWithChildren<{ className?: string }>) {
    return <div className={`grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-12 ${className}`}>{children}</div>;
}

const tones = {
    terracota: { card: 'bg-terracota-escura border-terracota-escura', title: 'text-white', text: 'text-[#fbeee6]' },
    ouro: { card: 'bg-ouro border-ouro', title: 'text-mate-escuro', text: 'text-grafite' },
    campo: { card: 'bg-[#dfe8d6] border-[#cfdcc3]', title: 'text-mate-escuro', text: 'text-grafite' },
    papel: { card: 'bg-papel border-linha', title: 'text-mate', text: 'text-[#5c5a50]' },
    mate: { card: 'bg-mate border-mate', title: 'text-creme', text: 'text-[#dbe5d6]' },
} as const;

type Props = { href: string; title: string; description: string; area: AreaId; tone: keyof typeof tones; wide?: boolean; className?: string };

/**
 * One area of the portal. The whole card is the link. `wide` puts the drawing beside the text; the small
 * cards show theirs from 640 px on, so the mosaic stays short on a phone (DESG-21.1).
 */
export function FeatureCard({ href, title, description, area, tone, wide = false, className = '' }: Props) {
    const color = tones[tone];
    return <Link href={href} viewTransition className={`portal-card group relative flex min-w-0 overflow-hidden rounded-3xl border ${wide ? 'items-center gap-3' : 'flex-col-reverse justify-end lg:flex-row lg:items-center lg:justify-between'} ${color.card} ${className}`}>
        <span className={`min-w-0 flex-1 p-4 md:p-5 ${wide ? '' : 'sm:pt-0 md:pt-0 lg:pt-5'}`}>
            <span className={`flex items-center gap-2 font-serif text-lg font-bold leading-tight md:text-2xl ${color.title}`}>{title}<ArrowRight aria-hidden="true" className="hidden size-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1 sm:block" /></span>
            <span className={`mt-1.5 block text-sm leading-5 ${color.text}`}>{description}</span>
        </span>
        <AreaIllustration area={area} className={wide ? 'w-32 shrink-0 self-end sm:w-40 lg:w-48' : 'mx-auto hidden h-24 w-auto shrink-0 p-2 sm:block md:h-32 lg:mx-0 lg:h-auto lg:w-40'} />
    </Link>;
}
