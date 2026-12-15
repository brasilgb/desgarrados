import { useId } from 'react';
import { parseCard } from '#games-core/games/truco-gaucho/cards.ts';
import type { CardId, Suit } from '#games-core/games/truco-gaucho/types.ts';

/* Spanish-deck cards drawn in SVG: own artwork, no external images. */

const SUIT_COLORS: Record<Suit, string> = { espadas: '#2c5677', paus: '#4f6b2a', copas: '#a3362b', ouros: '#a8761a' };
const FIGURES: Record<number, string> = { 10: 'SOTA', 11: 'CAVALO', 12: 'REI' };

/** Suit symbol centered at (0, 0), about 24 units tall. */
function SuitShape({ suit }: { suit: Suit }) {
    const color = SUIT_COLORS[suit];
    switch (suit) {
        case 'ouros':
            return <g><circle r="10" fill={color} /><circle r="6.5" fill="none" stroke="#f7e7b4" strokeWidth="1.6" /><circle r="2.2" fill="#f7e7b4" /></g>;
        case 'copas':
            return <g fill={color}><path d="M-9 -10 H9 C9 -1 5 3 1.6 4 V8 H5 V11 H-5 V8 H-1.6 V4 C-5 3 -9 -1 -9 -10 Z" /><rect x="-9" y="-12" width="18" height="2.4" rx="1" /></g>;
        case 'espadas':
            return <g fill={color}><path d="M0 -13 L2.4 -9 V5 H-2.4 V-9 Z" /><rect x="-7" y="5" width="14" height="2.6" rx="1.2" /><rect x="-1.6" y="7.6" width="3.2" height="4.4" /><circle cy="13" r="1.9" /></g>;
        case 'paus':
            return <g fill={color}><path d="M-2.6 12 L-4.4 -8 C-4.6 -11.5 -2.5 -13 0 -13 C2.5 -13 4.6 -11.5 4.4 -8 L2.6 12 Z" /><circle cx="-4.6" cy="-3" r="1.8" /><circle cx="4.4" cy="1.5" r="1.8" /><circle cx="-3.8" cy="6" r="1.6" /></g>;
    }
}

const SIZES = {
    mini: 'w-7 sm:w-9 tiny:w-6 landscape-short:w-7',
    sm: 'w-11 tiny:w-8 landscape-short:w-8',
    table: 'w-12 sm:w-16 short:w-11 tiny:w-9 landscape-short:w-10',
    md: 'w-[4.25rem] sm:w-[5.25rem]',
    lg: 'w-[4.75rem] sm:w-24 short:w-[4.25rem] short:sm:w-[4.5rem] tiny:w-[3.25rem] landscape-short:w-14',
} as const;
export type CardSize = keyof typeof SIZES;

export function CardFace({ id, size = 'md' }: { id: CardId; size?: CardSize }) {
    const { rank, suit } = parseCard(id);
    const color = SUIT_COLORS[suit];
    const figure = FIGURES[rank];
    // The number in the lower corner repeats the drawing of the first one: as text it would be read twice.
    const corner = `truco-rank-${useId().replace(/[^\w-]/g, '')}`;
    const center = rank >= 10 ? 17 : 12.2;
    return <svg viewBox="0 0 60 90" aria-hidden="true" className={`${SIZES[size]} block h-auto drop-shadow-sm`}>
        <rect x="1" y="1" width="58" height="88" rx="6" fill="#fffdf7" stroke="#cfc4b2" strokeWidth="1.5" />
        <rect x="5" y="5" width="50" height="80" rx="3.5" fill="none" stroke={color} strokeOpacity=".35" strokeWidth="1" />
        <text id={corner} x={center} y="20" fontSize="17" fontWeight="800" fill={color} fontFamily="Georgia, serif" textAnchor="middle">{rank}</text>
        <use href={`#${corner}`} x={60 - 2 * center} y="63" />
        <g transform={figure ? 'translate(30 40) scale(1.05)' : 'translate(30 46) scale(1.3)'}><SuitShape suit={suit} /></g>
        {figure && <text x="30" y="66" fontSize="7.5" fontWeight="700" letterSpacing=".6" fill={color} textAnchor="middle" fontFamily="system-ui, sans-serif">{` ${figure}`}</text>}
    </svg>;
}

export function CardBack({ size = 'sm' }: { size?: CardSize }) {
    // useId may contain characters that break url(#…); keep only safe ones.
    const pattern = `truco-back-${useId().replace(/[^\w-]/g, '')}`;
    return <svg viewBox="0 0 60 90" aria-hidden="true" className={`${SIZES[size]} block h-auto drop-shadow-sm`}>
        <defs><pattern id={pattern} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#7e402b" /><rect width="4" height="8" fill="#8f4a31" /></pattern></defs>
        <rect x="1" y="1" width="58" height="88" rx="6" fill={`url(#${pattern})`} stroke="#f3ede1" strokeWidth="2" />
        <rect x="8" y="8" width="44" height="74" rx="3" fill="none" stroke="#d4a476" strokeWidth="1.2" />
        <circle cx="30" cy="45" r="8" fill="none" stroke="#d4a476" strokeWidth="1.2" />
    </svg>;
}

/** Empty place on the table where a card will land. */
export function CardSlot({ size = 'sm' }: { size?: CardSize }) {
    return <svg viewBox="0 0 60 90" aria-hidden="true" className={`${SIZES[size]} block h-auto`}><rect x="2" y="2" width="56" height="86" rx="6" fill="none" stroke="#f3ede1" strokeOpacity=".3" strokeWidth="1.5" strokeDasharray="4 4" /></svg>;
}
