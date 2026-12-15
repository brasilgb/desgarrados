export type Phase = 'draft' | 'scheduled' | 'open' | 'closed' | 'running' | 'finished' | 'cancelled';

export type TournamentCard = {
    slug: string; name: string; edition: string | null; game: string; format: string; formatLabel: string; pairs: boolean; config: string; bestOf: number;
    capacity: number; confirmed: number; phase: Phase; suspended: boolean;
    registrationOpensAt: string; registrationClosesAt: string; startsAt: string; finishedAt: string | null;
};
export type Entry = { id: number; number: number | null; label: string; players: { nickname: string; /** Has a public page. */ profile: boolean }[]; /** Out of the championship, and why. */ status: string | null };
export type Pairing = {
    id: number; position: number; status: 'pending' | 'scheduled' | 'live' | 'finished' | 'cancelled'; outcome: string | null; winner: 0 | 1 | null; wins: [number, number]; scheduledAt: string | null;
    games: { number: number; winner: 0 | 1 | null; score: [number, number] | null; note: string | null }[]; home: Entry | null; away: Entry | null;
};
export type Round = { round: number; name: string; startsAt: string; pairings: Pairing[] };
export type TournamentPage = TournamentCard & {
    description: string | null; closingReason: string | null; tolerance: number; checkinMinutes: number; rules: { version: number; body: string };
    entries: Entry[]; rounds: Round[]; champion: Entry | null; runnerUp: Entry | null; draw: { commitment: string; seed: string | null; drawnAt: string | null } | null;
};
export type Participation = {
    status: 'pending' | 'confirmed' | 'withdrawn' | 'disqualified' | 'champion' | 'runner_up' | 'out' | 'cancelled';
    number: number | null; partner: string | null; invited: string | null; canLeave: boolean; drawn: boolean;
    pairing: {
        id: number; status: 'pending' | 'scheduled' | 'live'; round: string; opponent: string | null; wins: [number, number]; scheduledAt: string | null; opensAt: string | null; deadline: string | null;
        present: boolean; opponentPresent: boolean; partnerPresent: boolean | null; room: string | null;
    } | null;
};
export type Achievement = { kind: 'champion' | 'runner_up'; label: string; tournament: string; slug: string; format: string; at: string };

/** Always the time of Brasília, also when the page is drawn by the server. */
const format = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...options });
    return (value: string | null) => value === null ? '' : formatter.format(new Date(value)).replace(/ /g, ' ');
};
export const moment = format({ weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const day = format({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const hour = format({ hour: '2-digit', minute: '2-digit' });

export const titleOf = (tournament: { name: string; edition: string | null }) => [tournament.name, tournament.edition].filter(Boolean).join(' ');

export function phaseLabel({ phase, suspended }: { phase: Phase; suspended: boolean }): string {
    if (suspended) return 'Suspenso';
    return { draft: 'Rascunho', scheduled: 'Em breve', open: 'Inscrições abertas', closed: 'Inscrições encerradas', running: 'Em andamento', finished: 'Encerrado', cancelled: 'Cancelado' }[phase];
}

export const seriesLabel = (bestOf: number) => (bestOf === 1 ? 'uma partida por confronto' : `melhor de ${bestOf}`);
