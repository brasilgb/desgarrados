import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Look of the icon buttons of the header (search, region, the porteira): 44 × 44 px, visible focus,
 * and a tooltip drawn by CSS only. The accessible name comes from `aria-label` on the element itself;
 * the tooltip repeats it for sighted people and is hidden from screen readers.
 */
export const headerIconClass = 'group/tip relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-mate transition-colors hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota';

export function HeaderTooltip({ children, align = 'center' }: { children: ReactNode; align?: 'center' | 'end' }) {
    return <span aria-hidden="true" className={cn('pointer-events-none absolute top-full z-50 mt-1.5 hidden whitespace-nowrap rounded-md bg-grafite px-2 py-1 text-xs font-semibold text-creme shadow-lg group-hover/tip:block group-focus-visible/tip:block', align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2')}>{children}</span>;
}
