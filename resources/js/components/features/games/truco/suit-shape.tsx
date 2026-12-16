import type { Suit } from '#games-core/games/truco-gaucho/types.ts';

/* Suits of the Spanish deck in SVG: own artwork, shared by the card table and by the illustrations. */

export const SUIT_COLORS: Record<Suit, string> = { espadas: '#2c5677', paus: '#4f6b2a', copas: '#a3362b', ouros: '#a8761a' };

/** Suit symbol centered at (0, 0), about 24 units tall. */
export function SuitShape({ suit }: { suit: Suit }) {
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
