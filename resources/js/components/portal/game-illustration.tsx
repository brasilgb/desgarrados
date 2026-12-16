import type { ReactNode } from 'react';
import { SUIT_COLORS, SuitShape } from '@/components/features/games/truco/suit-shape';
import type { Suit } from '#games-core/games/truco-gaucho/types.ts';

/*
 * Own artwork in SVG, drawn with the palette of the portal: nothing is downloaded and the space is
 * always reserved. Decorative (the title next to it says the same), so hidden from screen readers.
 */

const letters = { fontFamily: 'Georgia, serif', fontWeight: 700, textAnchor: 'middle' } as const;

function Card({ rank, suit, transform }: { rank: number; suit: Suit; transform: string }) {
    return <g transform={transform}>
        <rect x="-30" y="-45" width="60" height="90" rx="6" fill="#fffdf7" stroke="#cfc4b2" strokeWidth="1.5" />
        <rect x="-25" y="-40" width="50" height="80" rx="3.5" fill="none" stroke={SUIT_COLORS[suit]} strokeOpacity=".35" />
        <text {...letters} x="-17" y="-24" fontSize="17" fill={SUIT_COLORS[suit]}>{rank}</text>
        <text {...letters} x="17" y="36" fontSize="17" fill={SUIT_COLORS[suit]}>{rank}</text>
        <g transform="scale(1.45)"><SuitShape suit={suit} /></g>
    </g>;
}

/** Three cards open like a hand, over the table. Used by the main highlight of Truco. */
export function TrucoIllustration({ className = '' }: { className?: string }) {
    return <svg viewBox="0 0 320 220" aria-hidden="true" className={className}>
        <ellipse cx="160" cy="122" rx="152" ry="92" className="fill-mate-escuro" />
        <ellipse cx="160" cy="122" rx="140" ry="82" fill="none" className="stroke-ouro" strokeOpacity=".35" strokeDasharray="2 7" strokeWidth="2" strokeLinecap="round" />
        <g className="truco-hand">
            <Card rank={1} suit="paus" transform="translate(96 122) rotate(-17) scale(1.28)" />
            <Card rank={7} suit="ouros" transform="translate(224 122) rotate(17) scale(1.28)" />
            <Card rank={1} suit="espadas" transform="translate(160 104) scale(1.42)" />
        </g>
        {[[38, 168], [54, 178], [284, 170]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="7" ry="5" className="fill-ouro" transform={`rotate(-20 ${x} ${y})`} />)}
    </svg>;
}

const Cuia = ({ transform }: { transform: string }) => <g transform={transform}>
    <path d="M-3 -6 L8 -22" strokeWidth="2.4" strokeLinecap="round" className="stroke-linha-forte" />
    <path d="M-10 -6 C-9 2 -13 4 -12 11 C-11 18 11 18 12 11 C13 4 9 2 10 -6 Z" className="fill-terracota-escura" />
    <ellipse cy="-6" rx="10" ry="3" fill="#6f8f45" />
</g>;

const drawings: Record<string, { background: string; art: ReactNode }> = {
    'truco-gaucho': { background: 'bg-mate', art: <>
        <Card rank={1} suit="paus" transform="translate(54 56) rotate(-16) scale(.8)" />
        <Card rank={7} suit="ouros" transform="translate(106 56) rotate(16) scale(.8)" />
        <Card rank={1} suit="espadas" transform="translate(80 52) scale(.88)" />
    </> },
    'jogo-da-memoria': { background: 'bg-ouro', art: <>
        {[0, 1, 2, 3].flatMap(column => [0, 1].map(row => {
            const open = (column === 1 && row === 0) || (column === 2 && row === 1);
            const x = 20 + column * 31;
            const y = 10 + row * 42;
            return <g key={`${column}-${row}`}>
                <rect x={x} y={y} width="27" height="37" rx="5" className={open ? 'fill-papel' : 'fill-mate'} />
                {open ? <Cuia transform={`translate(${x + 13} ${y + 21}) scale(.72)`} /> : <path d={`M${x + 13.5} ${y + 11} l6 7.5 l-6 7.5 l-6 -7.5 Z`} className="fill-ouro" fillOpacity=".55" />}
            </g>;
        }))}
    </> },
    'jogo-da-velha': { background: 'bg-areia', art: <g fill="none" strokeLinecap="round">
        <path d="M67 14 V86 M93 14 V86 M44 38 H116 M44 62 H116" strokeWidth="3.5" className="stroke-mate" />
        <path d="M49 20 l12 12 m0 -12 l-12 12 M74 44 l12 12 m0 -12 l-12 12 M99 68 l12 12 m0 -12 l-12 12" strokeWidth="5" className="stroke-terracota" />
        <circle cx="105" cy="26" r="7" strokeWidth="5" className="stroke-mate" /><circle cx="55" cy="74" r="7" strokeWidth="5" className="stroke-mate" />
    </g> },
    'desafios-matematicos': { background: 'bg-terracota', art: <>
        <rect x="18" y="20" width="36" height="36" rx="8" className="fill-papel" /><text {...letters} x="36" y="47" fontSize="25" className="fill-mate">7</text>
        <text {...letters} x="70" y="47" fontSize="25" className="fill-papel">×</text>
        <rect x="86" y="20" width="36" height="36" rx="8" className="fill-ouro" /><text {...letters} x="104" y="47" fontSize="25" className="fill-mate">8</text>
        <text {...letters} x="136" y="47" fontSize="25" className="fill-papel">=</text>
        <rect x="52" y="64" width="56" height="26" rx="8" fill="none" strokeWidth="2.5" strokeDasharray="5 4" className="stroke-papel" /><text {...letters} x="80" y="84" fontSize="20" className="fill-papel">?</text>
    </> },
    'jogo-da-forca': { background: 'bg-mate', art: <>
        <path d="M22 86 H62 M34 86 V14 H72 V24 M34 30 L50 14" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="stroke-ouro" />
        <g fill="none" strokeWidth="3.5" strokeLinecap="round" className="stroke-papel"><circle cx="72" cy="32" r="8" /><path d="M72 40 V60 M72 46 l-9 8 M72 46 l9 8" /></g>
        {['T', 'C', 'H', ''].map((letter, index) => <g key={index}><path d={`M${92 + index * 16} 76 h11`} strokeWidth="3" strokeLinecap="round" className="stroke-ouro" /><text {...letters} x={97.5 + index * 16} y="71" fontSize="15" className="fill-papel">{letter}</text></g>)}
    </> },
    'caca-palavras': { background: 'bg-papel', art: <>
        <rect x="25" y="37.5" width="73" height="19" rx="9.5" className="fill-ouro" />
        <rect x="115.5" y="17" width="19" height="80" rx="9.5" className="fill-mate" fillOpacity=".2" />
        <g {...letters} fontSize="14" className="fill-mate">
            <text x="35 53 71 89 107 125" y="32">RSLIPB</text><text x="35 53 71 89" y="52" className="fill-terracota-escura">CUIA</text><text x="107 125" y="52">VO</text>
            <text x="35 53 71 89 107 125" y="72">TGHNDI</text><text x="35 53 71 89 107 125" y="92">APEQZS</text>
        </g>
    </> },
    'quiz-cultura-gaucha': { background: 'bg-ouro', art: <>
        <path d="M0 78 Q40 60 84 74 T160 68 V100 H0 Z" className="fill-mate" />
        <path d="M33 78 V40" strokeWidth="4" strokeLinecap="round" className="stroke-terracota-escura" />
        <path d="M13 34 Q33 46 53 34 M16 25 Q33 37 50 25 M21 17 Q33 27 45 17" fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-mate" />
        <path d="M74 14 H140 a8 8 0 0 1 8 8 V50 a8 8 0 0 1 -8 8 H98 l-13 12 V58 H74 a8 8 0 0 1 -8 -8 V22 a8 8 0 0 1 8 -8 Z" className="fill-papel" />
        <text {...letters} x="107" y="48" fontSize="34" className="fill-terracota-escura">?</text>
    </> },
    'quiz-conhecimentos-gerais': { background: 'bg-areia', art: <>
        <g fill="none" strokeWidth="3" className="stroke-mate"><circle cx="62" cy="50" r="33" className="fill-papel" /><ellipse cx="62" cy="50" rx="14" ry="33" /><path d="M29 50 H95 M34 33 H90 M34 67 H90" /></g>
        <circle cx="106" cy="34" r="20" className="fill-terracota" /><text {...letters} x="106" y="44" fontSize="28" className="fill-papel">?</text>
        <path d="M102 82 h34 M102 72 h24" strokeWidth="5" strokeLinecap="round" className="stroke-linha-forte" />
    </> },
};

/** Drawing that says which game it is before the title is read. */
export default function GameIllustration({ slug, className = '' }: { slug: string; className?: string }) {
    const { background, art } = drawings[slug];
    return <span className={`block overflow-hidden ${background} ${className}`}><svg viewBox="0 0 160 100" aria-hidden="true" className="card-art mx-auto h-full w-full">{art}</svg></span>;
}

export type AreaId = 'games' | 'tools' | 'land' | 'agenda' | 'flavors';

const areas: Record<AreaId, ReactNode> = {
    games: <>
        <rect x="18" y="30" width="46" height="46" rx="9" className="fill-papel" transform="rotate(-9 41 53)" />
        {[[30, 44], [52, 41], [41, 53], [33, 65], [54, 62]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" className="fill-terracota" />)}
        <Card rank={12} suit="copas" transform="translate(94 48) rotate(6) scale(.82)" />
        <g strokeWidth="4.5" strokeLinecap="round" fill="none"><path d="M128 24 l12 12 m0 -12 l-12 12" className="stroke-ouro" /><circle cx="138" cy="66" r="8" className="stroke-papel" /></g>
    </>,
    tools: <>
        <rect x="34" y="12" width="52" height="76" rx="8" className="fill-mate" /><rect x="41" y="20" width="38" height="16" rx="3" className="fill-creme" />
        {[0, 1, 2].flatMap(x => [0, 1, 2].map(y => <rect key={`${x}${y}`} x={41 + x * 13.5} y={43 + y * 13} width="10.5" height="9" rx="2.5" className={x === 2 ? 'fill-ouro' : 'fill-papel'} />))}
        <g transform="rotate(14 116 52)"><rect x="104" y="10" width="20" height="82" rx="4" className="fill-terracota" /><path d="M104 20 h8 M104 30 h5 M104 40 h8 M104 50 h5 M104 60 h8 M104 70 h5 M104 80 h8" strokeWidth="2" className="stroke-papel" /></g>
    </>,
    land: <>
        <circle cx="118" cy="34" r="17" className="fill-ouro" />
        <path d="M0 62 Q36 42 78 58 T160 50 V100 H0 Z" fill="#5f7f52" /><path d="M0 78 Q50 60 98 76 T160 70 V100 H0 Z" className="fill-mate-escuro" />
        <path d="M36 66 V32" strokeWidth="4" strokeLinecap="round" className="stroke-terracota-escura" /><path d="M17 27 Q36 39 55 27 M20 18 Q36 30 52 18 M25 10 Q36 20 47 10" fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-mate-escuro" />
        <path d="M78 94 V74 M98 94 V74 M118 92 V72 M138 91 V71 M158 90 V70 M70 80 L160 76 M70 88 L160 84" strokeWidth="2" className="stroke-ouro" />
    </>,
    flavors: <>
        <ellipse cx="80" cy="93" rx="74" ry="6" className="fill-mate-escuro" opacity=".35" />
        <path d="M18 54 h46 q-2 34 -23 36 q-21 -2 -23 -36 Z" className="fill-terracota" /><ellipse cx="41" cy="54" rx="23" ry="7" className="fill-mate-escuro" /><ellipse cx="41" cy="54" rx="17" ry="4.5" fill="#6f8f3a" />
        <path d="M48 52 L66 12" strokeWidth="4" strokeLinecap="round" className="stroke-ouro" /><path d="M63 12 h7" strokeWidth="4" strokeLinecap="round" className="stroke-ouro" />
        <path d="M84 50 q0 -14 24 -14 q24 0 24 14 v26 q0 12 -24 12 q-24 0 -24 -12 Z" className="fill-papel" /><path d="M132 52 q16 -2 16 -18" fill="none" strokeWidth="4.5" strokeLinecap="round" className="stroke-papel" /><rect x="100" y="28" width="16" height="9" rx="3" className="fill-ouro" />
        <path d="M84 62 h48" strokeWidth="3" className="stroke-terracota" opacity=".6" />
        <path d="M118 94 l26 -22 l12 16 Z" className="fill-ouro" /><path d="M121 91 l22 -18" strokeWidth="2.5" strokeDasharray="2 4" className="stroke-terracota-escura" />
    </>,
    agenda: <>
        <path d="M0 8 Q40 24 80 12 T160 10" fill="none" strokeWidth="1.5" className="stroke-mate" />
        {[14, 38, 62, 98, 122, 146].map((x, index) => <path key={x} d={`M${x - 8} ${index % 5 === 0 ? 12 : 15} h16 v15 l-8 -5 l-8 5 Z`} className={['fill-terracota', 'fill-ouro', 'fill-mate'][index % 3]} />)}
        <rect x="50" y="38" width="60" height="54" rx="7" className="fill-papel" /><path d="M50 52 V45 a7 7 0 0 1 7 -7 H103 a7 7 0 0 1 7 7 V52 Z" className="fill-terracota" />
        {[0, 1, 2, 3].flatMap(x => [0, 1, 2].map(y => <rect key={`${x}${y}`} x={57 + x * 12.5} y={58 + y * 10.5} width="8" height="6.5" rx="1.5" className={x === 2 && y === 1 ? 'fill-mate' : 'fill-linha'} />))}
    </>,
};

/** Drawing of one of the main areas of the portal. */
export function AreaIllustration({ area, className = '' }: { area: AreaId; className?: string }) {
    return <svg viewBox="0 0 160 100" aria-hidden="true" className={`card-art ${className}`}>{areas[area]}</svg>;
}
