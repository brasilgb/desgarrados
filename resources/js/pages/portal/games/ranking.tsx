import { Link, router, usePage } from '@inertiajs/react';
import { Armchair, Search, Trophy } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import AdminPagination from '@/components/admin-pagination';
import PlayerAvatar from '@/components/club/player-avatar';
import { ChoiceGroup } from '@/components/features/games/game-ui';
import TableShell, { primaryButton, secondaryButton } from '@/components/games/table-shell';
import { Button } from '@/components/ui/button';
import { place, plural } from '@/lib/games/ranking';

type Format = 'individual' | 'duplas';
type Numbers = { rating: number; played: number; won: number; lost: number; rate: number };
type Row = Numbers & { position: number; nickname: string };
type Me = Partial<Numbers> & { nickname: string; played: number; position: number | null; missing: number; hidden: boolean };
type Props = {
    open: boolean;
    filters: { format: Format; q: string };
    standings?: { data: Row[]; total: number; links: { url: string | null; label: string; active: boolean }[] };
    me?: Me | null;
    rules?: { initial: number; minimum: number; limit: number | null };
};

const PATH = '/jogos/classificacao';
/** Gold, silver and bronze, in the colours of the portal. */
const MEDALS = ['bg-[#d9a441] text-[#3a2a08]', 'bg-[#c9c6bd] text-[#33322d]', 'bg-[#c98d63] text-[#33190a]'];

/** Public classification: one list per format, with the points of each person. */
export default function Ranking() {
    const { open, filters, standings, me, rules } = usePage<Props>().props;
    const [search, setSearch] = useState(filters.q);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const last = useRef({ format: filters.format, q: filters.q });
    useEffect(() => setSearch(filters.q), [filters.q]);

    // Also the pages of the list: any visit to this address shows that it is loading, or that it failed.
    useEffect(() => {
        const here = (url: URL) => url.pathname === PATH;
        const stops = [
            router.on('start', event => { if (!event.detail.visit.prefetch && here(event.detail.visit.url)) { setLoading(true); setFailed(false); } }),
            router.on('finish', () => setLoading(false)),
        ];
        return () => stops.forEach(stop => stop());
    }, []);

    function load(format: Format, q: string) {
        last.current = { format, q };
        const fail = () => { setFailed(true); return false; };
        router.get(PATH, { ...(format === 'duplas' ? { modalidade: format } : {}), ...(q ? { q } : {}) }, { preserveScroll: true, preserveState: true, onHttpException: fail, onNetworkError: fail });
    }
    const submit = (event: FormEvent) => { event.preventDefault(); load(filters.format, search.trim()); };

    if (!open || !standings || !rules) return <Shell><Box title="A classificação ainda não está aberta" text="Quando abrir, as partidas públicas do salão passam a valer pontos, e a lista aparece aqui."><Button asChild className={primaryButton}><Link href="/jogos/truco-gaucho">Treinar contra o computador</Link></Button></Box></Shell>;

    return <Shell>
        {me && <Mine me={me} />}
        <section aria-labelledby="list-title">
            <h2 id="list-title" className="sr-only">Lista de jogadores</h2>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <ChoiceGroup<Format> label="Modalidade" value={filters.format} onChange={format => load(format, search.trim())} options={[{ value: 'individual', label: 'Individual' }, { value: 'duplas', label: 'Em duplas' }]} />
                <form role="search" onSubmit={submit} className="flex gap-2">
                    <label htmlFor="ranking-search" className="sr-only">Buscar por apelido</label>
                    <input id="ranking-search" type="search" value={search} onChange={event => setSearch(event.target.value)} maxLength={20} placeholder="Buscar apelido" autoCapitalize="none" spellCheck={false} className="min-h-11 min-w-0 flex-1 rounded-full border border-[#cfc4b2] bg-white px-4 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#bb623e] sm:w-56" />
                    <button className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[#31453b] text-white hover:bg-[#26382f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e]"><Search aria-hidden="true" className="h-5 w-5" /><span className="sr-only">Buscar</span></button>
                </form>
            </div>
            <p role="status" className="mt-3 text-sm text-[#5c5a50]">{loading ? 'Carregando a classificação…' : filters.q ? `${plural(standings.total, 'jogador encontrado', 'jogadores encontrados')} para “${filters.q}”.` : standings.total > 0 ? `${plural(standings.total, 'jogador', 'jogadores')} na classificação ${filters.format === 'duplas' ? 'em duplas' : 'individual'}.` : ''}</p>
            <div className="mt-3" aria-busy={loading}>
                {failed ? <Box alert title="Não foi possível carregar a classificação" text="Confira a sua conexão e tente de novo."><Button type="button" onClick={() => load(last.current.format, last.current.q)} className={primaryButton}>Tentar de novo</Button></Box>
                    : loading ? <Skeleton />
                        : standings.data.length > 0 ? <List rows={standings.data} mine={me?.nickname ?? null} />
                            : filters.q ? <Box title="Nenhum apelido encontrado" text={`Só aparece quem já jogou ${rules.minimum} partidas valendo pontos nesta modalidade e deixa o perfil visível.`}><Button type="button" variant="outline" onClick={() => load(filters.format, '')} className={secondaryButton}>Ver a lista inteira</Button></Box>
                                : <Box title="Ninguém na lista ainda" text={`São precisas ${rules.minimum} partidas valendo pontos para entrar. Os primeiros lugares estão livres.`}><Button asChild className={primaryButton}><Link href="/jogos/salao"><Armchair aria-hidden="true" />Ir para o salão</Link></Button></Box>}
            </div>
            {!failed && !loading && standings.links.length > 3 && <AdminPagination links={standings.links} label="Páginas da classificação" />}
        </section>
        <Rules rules={rules} />
    </Shell>;
}

function Shell({ children }: { children: ReactNode }) {
    return <TableShell title="Classificação do Truco" eyebrow="Truco Gaúcho" crumb="Classificação" path={PATH} description="Classificação do Truco Gaúcho no Clube Desgarrados, individual e em duplas." intro="Pontos de cada jogador nas mesas públicas do salão."><div className="space-y-6">{children}</div></TableShell>;
}

/** Own place, always at hand: who looks for it should not have to search. */
function Mine({ me }: { me: Me }) {
    const text = me.hidden ? 'O seu perfil está oculto, então você não aparece na lista. Dá para mudar isso no seu perfil.'
        : me.missing > 0 ? `${me.missing === 1 ? 'Falta 1 partida' : `Faltam ${me.missing} partidas`} valendo pontos para entrar na lista.` : null;
    return <section aria-labelledby="mine-title" className="rounded-2xl border-2 border-[#31453b] bg-white p-4 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div className="flex items-center gap-3">
            {me.position !== null ? <p className="shrink-0 font-serif text-3xl font-bold tabular-nums text-[#31453b]"><span className="sr-only">Sua posição: </span>{place(me.position)}</p> : <PlayerAvatar nickname={me.nickname} size="sm" />}
            <div className="min-w-0"><h2 id="mine-title" className="truncate font-serif text-xl font-bold text-[#31453b]">{me.position !== null ? me.nickname : 'Você'}</h2>
                {me.rating !== undefined && <p className="text-sm text-[#5c5a50]"><strong className="text-[#31453b]">{me.rating} pontos</strong> · {plural(me.won ?? 0, 'vitória', 'vitórias')}, {plural(me.lost ?? 0, 'derrota', 'derrotas')}</p>}
                {text && <p className="text-sm leading-6 text-[#5c5a50]">{text}</p>}
            </div>
        </div>
        <Link href={me.hidden ? '/clube/perfil' : '/clube/partidas'} className="mt-2 inline-flex min-h-11 shrink-0 items-center font-semibold text-[#31453b] underline underline-offset-4 sm:mt-0">{me.hidden ? 'Abrir o meu perfil' : 'Ver as minhas partidas'}</Link>
    </section>;
}

/** A real table on every screen; on phones, the numbers that matter less go under the nickname. */
function List({ rows, mine }: { rows: Row[]; mine: string | null }) {
    const head = 'px-2 py-3 text-right font-semibold sm:px-4';
    const cell = 'px-2 py-3 text-right tabular-nums sm:px-4';
    return <div className="overflow-hidden rounded-2xl border border-[#ded5c5] bg-white">
        <table className="w-full table-fixed text-sm sm:table-auto">
            <caption className="sr-only">Classificação, da maior para a menor pontuação</caption>
            <thead className="border-b border-[#ded5c5] bg-[#f3ede1] text-[#5c5a50]"><tr>
                <th scope="col" className="w-14 px-2 py-3 text-center font-semibold sm:w-20"><span aria-hidden="true">Pos.</span><span className="sr-only">Posição</span></th>
                <th scope="col" className="px-2 py-3 text-left font-semibold sm:px-4">Jogador</th>
                <th scope="col" className={`${head} w-20 sm:w-auto`}>Pontos</th>
                <th scope="col" className={`${head} hidden sm:table-cell`}>Partidas</th>
                <th scope="col" className={`${head} hidden sm:table-cell`}>Vitórias</th>
                <th scope="col" className={`${head} hidden sm:table-cell`}>Derrotas</th>
                <th scope="col" className={`${head} hidden sm:table-cell`}>Aproveitamento</th>
            </tr></thead>
            <tbody>{rows.map(row => {
                const own = row.nickname === mine;
                return <tr key={row.nickname} className={`border-b border-[#ece4d6] last:border-0 ${own ? 'bg-[#eef2ea]' : ''}`}>
                    <td className="px-2 py-3 text-center"><span className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 font-semibold tabular-nums ${MEDALS[row.position - 1] ?? 'text-[#5c5a50]'}`}>{place(row.position)}</span></td>
                    <th scope="row" className="px-2 py-3 text-left font-semibold text-[#31453b] sm:px-4">
                        <Link href={`/clube/jogadores/${encodeURIComponent(row.nickname)}`} className="block truncate underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bb623e]">{row.nickname}{own && <span className="font-normal text-[#5c5a50]"> (você)</span>}</Link>
                        <span className="block text-xs font-normal text-[#5c5a50] sm:hidden">{plural(row.played, 'partida', 'partidas')} · {row.won} V · {row.lost} D · {row.rate}%</span>
                    </th>
                    <td className={`${cell} text-base font-bold text-[#31453b]`}>{row.rating}</td>
                    <td className={`${cell} hidden sm:table-cell`}>{row.played}</td>
                    <td className={`${cell} hidden sm:table-cell`}>{row.won}</td>
                    <td className={`${cell} hidden sm:table-cell`}>{row.lost}</td>
                    <td className={`${cell} hidden sm:table-cell`}>{row.rate}%</td>
                </tr>;
            })}</tbody>
        </table>
    </div>;
}

function Skeleton() {
    return <div aria-hidden="true" className="divide-y divide-[#ece4d6] rounded-2xl border border-[#ded5c5] bg-white motion-safe:animate-pulse">{[0, 1, 2, 3, 4, 5].map(index => <div key={index} className="flex h-[3.75rem] items-center gap-4 px-4"><span className="size-8 rounded-full bg-[#e8dfcf]" /><span className="h-4 w-2/5 rounded bg-[#efe8da]" /><span className="ml-auto h-4 w-12 rounded bg-[#e8dfcf]" /></div>)}</div>;
}

function Box({ title, text, alert = false, children }: { title: string; text: string; alert?: boolean; children: ReactNode }) {
    return <div role={alert ? 'alert' : undefined} className="rounded-2xl border-2 border-dashed border-[#cfc4b2] bg-[#fbf8f1] px-5 py-8 text-center">
        {!alert && <Trophy aria-hidden="true" className="mx-auto mb-3 h-10 w-10 text-[#b98a3c]" strokeWidth={1.5} />}
        <h3 className="font-serif text-xl font-bold text-[#31453b]">{title}</h3>
        <p className="mx-auto mt-2 max-w-md leading-7 text-[#5c5a50]">{text}</p>
        <div className="mt-5 flex justify-center">{children}</div>
    </div>;
}

function Rules({ rules }: { rules: NonNullable<Props['rules']> }) {
    const items = [
        `Todo mundo começa com ${rules.initial} pontos em cada modalidade. Individual e em duplas não se misturam.`,
        'Valem as partidas públicas do salão. Mesa privada e jogo contra o computador não valem.',
        'Ganhar de quem tem mais pontos vale mais. O que um lado ganha, o outro perde.',
        'Em duplas, conta a média da dupla, e cada um leva os próprios pontos. Dá para trocar de parceiro à vontade.',
        'Abandonar, cair e não voltar ou deixar o tempo acabar conta como derrota, também para o parceiro.',
        `Aparece na lista quem tem ${rules.minimum} partidas ou mais e deixa o perfil visível.`,
        ...(rules.limit === null ? [] : [`Contra o mesmo adversário, ${rules.limit === 1 ? 'vale 1 partida' : `valem até ${rules.limit} partidas`} a cada 24 horas.`]),
    ];
    return <details className="rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] px-4 sm:px-5"><summary className="flex min-h-12 cursor-pointer items-center font-semibold text-[#31453b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bb623e]">Como os pontos são contados</summary><ul className="list-disc space-y-2 pb-4 pl-5 text-sm leading-6 text-[#3c3a31]">{items.map(item => <li key={item}>{item}</li>)}</ul></details>;
}
