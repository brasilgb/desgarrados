export type PlayerStatus = 'active' | 'unverified' | 'suspended';

const LABELS: Record<PlayerStatus, string> = { active: 'Ativa', unverified: 'E-mail não confirmado', suspended: 'Suspensa' };
const STYLES: Record<PlayerStatus, string> = {
    active: 'bg-primary/10 text-primary',
    unverified: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200',
    suspended: 'bg-red-100 text-red-900 dark:bg-red-900/30 dark:text-red-200',
};

/** Account situation of a player in the admin panel. */
export function PlayerStatusBadge({ status }: { status: PlayerStatus }) {
    return <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STYLES[status]}`}>{LABELS[status]}</span>;
}

/** Always the time of Brasília: the server, which draws the page first, runs in UTC. */
const timeZone = 'America/Sao_Paulo';
export const formatDate = (value: string | null) => value ? new Date(value).toLocaleDateString('pt-BR', { timeZone }) : '—';
export const formatDateTime = (value: string | null) => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone }) : 'Sem registro';
