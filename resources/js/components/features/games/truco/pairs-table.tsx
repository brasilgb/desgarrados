import { WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { cardName } from '#games-core/games/truco-gaucho/cards.ts';
import { teamOf } from '#games-core/games/truco-gaucho/engine.ts';
import type { PlayerView, Seat, Team } from '#games-core/games/truco-gaucho/types.ts';
import { nameOf, type Rival } from '@/lib/truco/text';
import { CardBack, CardFace, CardSlot } from './truco-card';

/*
 * The middle of the table in pairs: the partner in front, the other pair at the sides and the trick being
 * played between them. Play goes to the right, so the next to play is always the one at the right hand.
 */

export type SeatNote = { offline?: boolean; note?: ReactNode };
type Place = 'front' | 'left' | 'right';

/** Each pair has a shape besides the colour: a circle for "nós", a diamond for "eles". */
export function TeamMark({ ours, className = '' }: { ours: boolean; className?: string }) {
    return <svg viewBox="0 0 12 12" aria-hidden="true" className={`size-3 shrink-0 ${className}`}>{ours ? <circle cx="6" cy="6" r="4.6" fill="#b9e0a5" stroke="#1f2f27" /> : <rect x="2.4" y="2.4" width="7.2" height="7.2" transform="rotate(45 6 6)" fill="#f0b49a" stroke="#3a2216" />}</svg>;
}

export const placeOf = (seat: number, me: number) => (['mine', 'right', 'front', 'left'] as const)[(seat - me + 4) % 4];

function Plate({ view, seat, place, rival, active, info }: { view: PlayerView; seat: Seat; place: Place; rival: Rival; active: boolean; info?: SeatNote }) {
    const ours = place === 'front';
    const name = nameOf(seat, rival);
    const folded = view.folded[seat];
    const cards = view.cardCounts[seat];
    const label = [`${name}, ${ours ? 'seu parceiro' : 'da outra dupla'}`, view.mao === seat && 'é o mão', folded ? 'foi ao baralho' : `${cards} ${cards === 1 ? 'carta' : 'cartas'} na mão`, active && 'está na vez', info?.offline && 'sem conexão'].filter(Boolean).join(', ');
    return <div role="group" aria-label={label} className={`flex min-w-0 items-center gap-1.5 rounded-xl border-2 p-1.5 text-center tiny:p-1 ${ours ? 'mx-auto w-full max-w-[17rem] justify-center' : 'flex-col justify-center gap-1'} ${active ? 'border-[#d4a476] bg-black/20' : folded ? 'border-transparent bg-black/10' : 'border-transparent bg-white/5'}`}>
        <div className={`min-w-0 ${ours ? 'flex-1 text-left' : 'w-full'}`}>
            <p title={name} className={`flex min-w-0 items-center gap-1 text-xs font-semibold leading-4 sm:text-sm ${folded ? 'text-[#d4dccf]' : 'text-white'} ${ours ? '' : 'justify-center'}`}><TeamMark ours={ours} className={folded ? 'opacity-60' : ''} /><span className="truncate">{name}</span></p>
            <p aria-hidden="true" className={`flex min-h-4 flex-wrap items-center gap-x-1 text-[.6875rem] leading-4 text-[#d4dccf] ${ours ? '' : 'justify-center'}`}>{ours && <span>parceiro</span>}{view.mao === seat && <span className="rounded-full bg-white/20 px-1.5 font-semibold text-white">mão</span>}{info?.offline && <span className="inline-flex items-center gap-0.5 font-semibold text-[#f6c8b2]"><WifiOff className="h-3 w-3" />caiu</span>}</p>
            {info?.note && <div className={`mt-0.5 flex ${ours ? '' : 'justify-center'}`}>{info.note}</div>}
        </div>
        {folded ? <span aria-hidden="true" className="shrink-0 text-[.6875rem] font-semibold leading-4 text-[#f6c8b2]">no baralho</span>
            : <span aria-hidden="true" key={view.handNumber} className={`flex shrink-0 ${ours ? 'min-h-[2.625rem] tiny:min-h-9 sm:min-h-[3.375rem]' : 'min-h-8 sm:min-h-[3.375rem] [&_svg]:max-sm:w-5'}`}>{Array.from({ length: cards }, (_, index) => <span key={index} className="card-deal -ml-3 first:ml-0" style={{ animationDelay: `${index * 90}ms` }}><CardBack size="mini" /></span>)}</span>}
    </div>;
}

/** The trick on the table. The one that ended stays until someone leads the next, so the last card is always seen. */
export function shownTrick(view: PlayerView): number {
    const last = view.tricks.length - 1;
    return last > 0 && view.tricks[last].every(card => card === null) ? last - 1 : last;
}

const SPOTS = {
    front: 'col-start-2 row-start-1', left: 'col-start-1 row-start-2 -mt-10 sm:-mt-14 tiny:-mt-8', right: 'col-start-3 row-start-2 -mt-10 sm:-mt-14 tiny:-mt-8', mine: 'col-start-2 row-start-2 -mt-3 sm:-mt-4 tiny:-mt-2',
} as const;
const LANDS = { front: 'card-land-rival', left: 'card-land-rival', right: 'card-land-rival', mine: 'card-land-mine' } as const;
const resultText = (result: Team | 'parda' | undefined, ours: Team) => (result === undefined ? '' : result === 'parda' ? 'Parda' : result === ours ? 'Nossa' : 'Deles');

export default function PairsTable({ view, rival, turns, seats = {}, children }: { view: PlayerView; rival: Rival; /** Seats expected to act. */ turns: readonly number[]; seats?: Readonly<Record<number, SeatNote>>; /** Over the cards: the call that waits and what is said. */ children?: ReactNode }) {
    const me = view.seat;
    const team = teamOf(me);
    const [right, front, left] = [1, 2, 3].map(step => ((me + step) % 4) as Seat);
    const index = shownTrick(view);
    const trick = view.tricks[index];
    const result = view.results[index];
    const plate = (seat: Seat, place: Place) => <Plate view={view} seat={seat} place={place} rival={rival} active={turns.includes(seat)} info={seats[seat]} />;
    const described = [left, front, right, me].map(seat => `${seat === me ? 'você' : nameOf(seat, rival)} ${trick[seat] ? cardName(trick[seat]!) : view.folded[seat] ? 'no baralho' : 'ainda não jogou'}`).join('; ');

    return <div className="relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-1.5 gap-y-1.5 sm:gap-x-4 sm:gap-y-3">
        <div className="col-span-3">{plate(front, 'front')}</div>
        {plate(left, 'left')}
        <div className="flex flex-col items-center">
            <div role="img" aria-label={`${index + 1}ª vaza: ${described}${result === undefined ? '' : `; resultado: ${resultText(result, team).toLowerCase()}`}.`} className={`grid grid-cols-3 justify-items-center gap-x-0.5 rounded-xl px-1 py-1.5 sm:gap-x-2 sm:px-3 ${result === undefined ? 'bg-white/10 ring-1 ring-[#d4a476]/60' : 'bg-black/10'}`}>
                {([front, left, right, me] as Seat[]).map(seat => {
                    const place = placeOf(seat, me);
                    const card = trick[seat];
                    // Once decided, only the cards of the winning pair stay bright.
                    const tone = result === undefined || result === 'parda' || result === teamOf(seat) ? '' : 'brightness-[.72]';
                    return <div key={seat} className={`${SPOTS[place]} ${tone}`}>{card ? <div key={`${view.handNumber}-${card}`} className={LANDS[place]}><CardFace id={card} size="table" /></div> : <CardSlot size="table" />}</div>;
                })}
            </div>
        </div>
        {plate(right, 'right')}
        <ol aria-label="Vazas da mão" className="col-span-3 flex justify-center gap-1.5">
            {[0, 1, 2].map(number => {
                const outcome = view.results[number];
                const style = outcome === undefined ? 'border border-white/30 text-[#d4dccf]' : outcome === 'parda' ? 'bg-[#f5f0e6] text-[#1f2f27]' : outcome === team ? 'bg-[#b9e0a5] text-[#1f2f27]' : 'bg-[#f0b49a] text-[#3a2216]';
                return <li key={number} className={`inline-flex min-h-5 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-bold leading-5 ${style}`}>{number + 1}ª{outcome !== undefined && <>{outcome !== 'parda' && <TeamMark ours={outcome === team} />}{resultText(outcome, team)}</>}<span className="sr-only">{outcome === undefined ? ' vaza: em aberto' : ' vaza'}</span></li>;
            })}
        </ol>
        {children}
    </div>;
}
