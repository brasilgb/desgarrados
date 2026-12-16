import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import PortalHeroImage from '@/components/portal-hero-image';
import { cn } from '@/lib/utils';

/*
 * One official picture for every area, framed differently. The three older pictures left the portal
 * in the copyright review because nothing proved where they came from (docs/auditoria-autoral).
 */
const official = { webpSrc: '/images/brand/hero-oficial.webp', fallbackSrc: '/images/brand/hero-oficial.png', width: 1672, height: 941 };
const heroImages = {
    'nossa-terra': { ...official, position: '50% 88%' },
    cultura: { ...official, position: '20% 30%' },
    sobre: { ...official, position: '100% 55%' },
    sabores: { ...official, position: '65% 70%' },
} as const;

const widths = { wide: 'max-w-7xl', medium: 'max-w-5xl', narrow: 'max-w-4xl', text: 'max-w-3xl' } as const;

type Props = {
    image: keyof typeof heroImages;
    eyebrow: ReactNode;
    title: ReactNode;
    intro?: ReactNode;
    icon?: LucideIcon;
    width?: keyof typeof widths;
    aside?: ReactNode;
    titleClassName?: string;
};

export default function PortalPageHero({ image, eyebrow, title, intro, icon: Icon, width = 'wide', aside, titleClassName }: Props) {
    return (
        <section className="portal-section-hero px-5 text-creme">
            <PortalHeroImage {...heroImages[image]} />
            <div className={cn('portal-section-hero__content mx-auto grid w-full gap-10', widths[width], aside && 'md:grid-cols-[1.3fr_.7fr] md:items-end')}>
                <div>
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-ouro">
                        {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                        {eyebrow}
                    </p>
                    <h1 className={cn('mt-3 max-w-4xl font-serif text-4xl font-bold leading-tight text-balance md:text-5xl', titleClassName)}>{title}</h1>
                    {intro && <p className="mt-4 max-w-3xl text-base leading-7 text-[#dbe0d8] sm:text-lg sm:leading-8">{intro}</p>}
                </div>
                {aside}
            </div>
        </section>
    );
}
