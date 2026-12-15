import { Link, router, usePage } from '@inertiajs/react';
import { Armchair, Bot, LoaderCircle, MailPlus, Search, Users } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { LobbyTable } from '#games-core/transports/protocol.ts';
import { ChoiceGroup } from '@/components/features/games/game-ui';
import AdultCheck from '@/components/games/adult-check';
import { OpenTables, OtherTables, TablesSkeleton } from '@/components/games/hall-tables';
import type { ReportReason } from '@/components/games/report-dialog';
import TableShell, { Notice, primaryButton, secondaryButton } from '@/components/games/table-shell';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useLobby } from '@/hooks/use-lobby';

type Props = {
    status: 'available' | 'disabled' | 'offline';
    access: 'allowed' | 'guest' | 'unverified' | 'not_player';
    adultDeclared: boolean;
    /** Public table where this player already sits. */
    myTable: string | null;
    /** Public matches are worth points now. */
    ranking: boolean;
    reportReasons: ReportReason[];
    errors: Record<string, string>;
    flash?: { error?: string | null; success?: string | null };
};
type Target = 'any' | '12' | '24';
type Flor = 'any' | 'on' | 'off';
type Format = 'any' | 'individual' | 'duplas';
/** Where to sit: a table of the list, or the first compatible one. */
type Wish = { path: string; data: { format?: Format; target?: number; flor?: boolean }; room: string | null };

const CREATE = '/jogos/mesas/nova?tipo=publica';
const CREATE_PRIVATE = '/jogos/mesas/nova?tipo=privada';
const COMPUTER = '/jogos/truco-gaucho';

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

/** The hall of Truco: anyone looks, player accounts sit. The list arrives by itself. */
export default function Lobby() {
    const { status, access, adultDeclared, myTable, ranking, reportReasons, errors, flash } = usePage<Props>().props;
    const { feed, state } = useLobby(status !== 'disabled');
    const { hall, connection, attempts, offset } = state;
    const [target, setTarget] = useState<Target>('any');
    const [format, setFormat] = useState<Format>('any');
    const [flor, setFlor] = useState<Flor>('any');
    const [asking, setAsking] = useState<Wish | null>(null);
    const [confirming, setConfirming] = useState<Wish | null>(null);
    const [now, setNow] = useState(0);
    useEffect(() => {
        const update = () => setNow(Date.now());
        update();
        const id = setInterval(update, 20_000);
        return () => clearInterval(id);
    }, [hall]);

    const closed = status === 'disabled' || connection === 'closed' || hall?.open === false;
    const unreachable = !hall && attempts > 2;
    const allowed = access === 'allowed';
    const open = hall?.tables.filter(table => table.room !== myTable && (table.status === 'waiting' || table.status === 'starting') && (format === 'any' || table.format === format)) ?? [];
    const free = open.filter(table => table.status === 'waiting').length;
    const others = hall?.tables.filter(table => table.status === 'playing' || table.status === 'ended') ?? [];
    const problems = Object.entries(errors).filter(([field]) => field !== 'adult').map(([, message]) => message);

    function sit(wish: Wish, adult = false) {
        if (!adultDeclared && !adult) return setConfirming(wish);
        setAsking(wish);
        router.post(wish.path, { ...wish.data, ...(adult ? { adult: true } : {}) }, { preserveScroll: true, onFinish: () => setAsking(null), onSuccess: () => setConfirming(null), onError: () => setConfirming(null) });
    }
    const quick = () => sit({ path: '/jogos/salao/entrada-rapida', room: null, data: { ...(format === 'any' ? {} : { format }), ...(target === 'any' ? {} : { target: Number(target) }), ...(flor === 'any' ? {} : { flor: flor === 'on' }) } });
    const choose = (table: LobbyTable) => sit({ path: `/jogos/salao/mesas/${table.room}`, room: table.room, data: {} });

    if (closed) return <Shell>
        {flash?.success && <Notice>{flash.success}</Notice>}
        <Empty title="O salão está fechado agora" text="Enquanto isso, você pode treinar contra o computador ou convidar um amigo para uma mesa privada."><ComputerLink primary /><Button asChild variant="outline" className={secondaryButton}><Link href={CREATE_PRIVATE}><MailPlus aria-hidden="true" />Criar mesa privada</Link></Button></Empty>
    </Shell>;

    return <Shell>
        {flash?.success && <Notice>{flash.success}</Notice>}
        {(flash?.error || problems.length > 0) && <Notice tone="warning">{[flash?.error, ...problems].filter(Boolean).join(' ')}</Notice>}

        {myTable ? <section aria-labelledby="mine-title" className="flex flex-col gap-3 rounded-2xl border-2 border-[#31453b] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 id="mine-title" className="font-serif text-xl font-bold text-[#31453b]">Você tem uma mesa no salão</h2><p className="text-sm text-[#5c5a50]">Se ficar fora dela por 2 minutos, o lugar é liberado.</p></div>
            <Button asChild className={primaryButton}><Link href={`/jogos/mesas/${myTable}`}>Voltar à mesa</Link></Button>
        </section> : allowed ? <section aria-labelledby="quick-title" className="rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-4 sm:p-5">
            <h2 id="quick-title" className="font-serif text-xl font-bold text-[#31453b]">Como você quer jogar?</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2"><FormatChoice value={format} onChange={setFormat} /></div>
                <div className={filter}><p className={filterLabel}>Tentos</p><ChoiceGroup<Target> label="Tentos" value={target} onChange={setTarget} options={[{ value: 'any', label: 'Tanto faz' }, { value: '12', label: '12' }, { value: '24', label: '24' }]} /></div>
                <div className={filter}><p className={filterLabel}>Flor</p><ChoiceGroup<Flor> label="Flor" value={flor} onChange={setFlor} options={[{ value: 'any', label: 'Tanto faz' }, { value: 'on', label: 'Com' }, { value: 'off', label: 'Sem' }]} /></div>
            </div>
            <Button type="button" onClick={quick} disabled={asking !== null || !hall} className={`mt-4 w-full ${primaryButton}`}>{asking?.room === null ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Search aria-hidden="true" />}{asking?.room === null ? 'Procurando mesa…' : 'Encontrar uma mesa'}</Button>
            <OtherWays format={format} />
        </section> : <div><SignIn access={access} /><OtherWays format={format} /></div>}

        <section aria-labelledby="tables-title">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="tables-title" className="font-serif text-2xl font-bold text-[#31453b]">Mesas livres{format === 'duplas' ? ' em duplas' : format === 'individual' ? ' individuais' : ''}</h2>
                {hall && <p className="flex flex-wrap items-center gap-x-3 text-sm text-[#5c5a50]">
                    <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className={`size-2 rounded-full ${connection === 'online' && !hall.stale ? 'bg-[#4f7a3a]' : 'bg-[#b9ad97]'}`} />{count(hall.players, 'pessoa no salão', 'pessoas no salão')}</span>
                    <span>{count(hall.playing, 'partida em andamento', 'partidas em andamento')}</span>
                </p>}
            </div>
            {(!allowed || myTable) && <div className="mb-3 max-w-md"><FormatChoice value={format} onChange={setFormat} /></div>}
            {/* Only the number of tables is announced: the whole list would be read at each change. */}
            <p role="status" className="sr-only">{hall ? count(free, 'mesa livre', 'mesas livres') : ''}</p>
            {hall && (connection !== 'online' || hall.stale) && <p role="status" className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#7e402b]"><LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />Reconectando ao salão. A lista pode estar desatualizada.</p>}
            {unreachable ? <Empty alert title="Não foi possível chegar ao salão" text="O servidor de jogos não respondeu. Continuamos tentando, e a lista aparece aqui assim que ele voltar."><Button type="button" onClick={feed.connect} className={primaryButton}>Tentar agora</Button><ComputerLink /></Empty>
                : !hall ? <TablesSkeleton />
                    : open.length === 0 ? <Empty title="Ninguém esperando agora" text={myTable ? 'Assim que alguém abrir outra mesa, ela aparece aqui.' : 'Crie uma mesa pública, e quem chegar ao salão já vê que você está esperando. Ou treine contra o computador enquanto isso.'} />
                        : <OpenTables tables={open} now={now + offset} onSit={allowed ? choose : null} asking={asking?.room ?? null} disabled={asking !== null || connection !== 'online' || myTable !== null} reasons={reportReasons} />}
        </section>

        {ranking && <p className="rounded-xl bg-[#f3ede1] px-4 py-3 text-sm leading-6 text-[#31453b]"><strong>As partidas do salão valem pontos.</strong> <Link href="/jogos/classificacao" className="font-semibold underline underline-offset-4">Ver a classificação</Link></p>}

        {others.length > 0 && <section aria-labelledby="others-title"><h2 id="others-title" className="mb-3 font-serif text-xl font-bold text-[#31453b]">Movimento do salão</h2><OtherTables tables={others} now={now + offset} /></section>}

        <p className="text-sm leading-6 text-[#5c5a50]">O salão é para maiores de 18 anos. Aqui se joga por gosto: não há apostas, fichas nem prêmios. Viu um apelido ofensivo? Use a bandeirinha ao lado dele.</p>

        <AdultDialog wish={confirming} sending={asking !== null} onClose={() => setConfirming(null)} onConfirm={wish => sit(wish, true)} />
    </Shell>;
}

function Shell({ children }: { children: ReactNode }) {
    return <TableShell title="Salão do Truco" eyebrow="Truco Gaúcho" crumb="Salão" path="/jogos/salao" indexable description="Salão do Truco Gaúcho no Desgarrados: mesas individuais e em duplas abertas, com 12 ou 24 tentos, com ou sem flor. Sem apostas." intro="Chegue, escolha uma mesa e puxe um banco.">
        <div className="space-y-6">{children}</div>
    </TableShell>;
}

function FormatChoice({ value, onChange }: { value: Format; onChange: (value: Format) => void }) {
    return <ChoiceGroup<Format> label="Modalidade" value={value} onChange={onChange} options={[{ value: 'any', label: 'Todas' }, { value: 'individual', label: 'Individual' }, { value: 'duplas', label: 'Em duplas' }]} />;
}

const filter = 'max-sm:min-[350px]:flex max-sm:min-[350px]:items-center max-sm:min-[350px]:gap-3';
const filterLabel = 'mb-1.5 text-sm font-semibold text-[#5c5a50] max-sm:min-[350px]:mb-0 max-sm:min-[350px]:w-12';

/** The three ways that do not depend on finding someone now. Side by side even on a phone, so the tables stay near. */
function OtherWays({ format }: { format: Format }) {
    const ways = [
        { href: format === 'duplas' ? `${CREATE}&modo=duplas` : CREATE, icon: Armchair, title: 'Criar mesa pública', text: 'Quem chegar ao salão pode sentar' },
        { href: CREATE_PRIVATE, icon: MailPlus, title: 'Criar mesa privada', text: 'Só para quem receber o convite' },
        { href: COMPUTER, icon: Bot, title: 'Contra o computador', text: 'Na hora e sem cadastro' },
    ];
    return <nav aria-label="Outras formas de jogar" className="mt-2">
        <ul className="grid grid-cols-3 gap-2">
            {ways.map(({ href, icon: Icon, title, text }) => <li key={href}><Link href={href} className="flex h-full min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-[#cfc4b2] bg-white px-1.5 py-2 text-center text-[#31453b] hover:border-[#31453b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bb623e] sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left">
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0" /><span className="min-w-0"><span className="block text-sm leading-5 font-semibold sm:text-base">{title}</span><span className="hidden text-sm text-[#5c5a50] md:block">{text}</span></span>
            </Link></li>)}
        </ul>
    </nav>;
}

function ComputerLink({ primary = false }: { primary?: boolean }) {
    return <Button asChild variant={primary ? undefined : 'outline'} className={primary ? primaryButton : secondaryButton}><Link href={COMPUTER}><Bot aria-hidden="true" />Jogar contra o computador</Link></Button>;
}

function Empty({ title, text, alert = false, children }: { title: string; text: string; alert?: boolean; children?: ReactNode }) {
    return <div role={alert ? 'alert' : undefined} className="rounded-2xl border-2 border-dashed border-[#cfc4b2] bg-[#fbf8f1] px-5 py-8 text-center">
        {!alert && <Mate />}
        <h3 className="font-serif text-xl font-bold text-[#31453b]">{title}</h3>
        <p className="mx-auto mt-2 max-w-md leading-7 text-[#5c5a50]">{text}</p>
        {children && <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">{children}</div>}
    </div>;
}

/** A gourd of mate waiting on the table: own drawing. */
function Mate() {
    return <svg viewBox="0 0 120 76" aria-hidden="true" className="mx-auto mb-3 h-16 w-auto">
        <path d="M74 6 62 34" stroke="#b9ad97" strokeWidth="4" strokeLinecap="round" /><path d="m74 6 9-3" stroke="#d4a476" strokeWidth="4" strokeLinecap="round" />
        <path d="M40 28c-6 5-9 12-8 20 1 11 12 18 26 18s25-7 26-18c1-8-2-15-8-20Z" fill="#7e402b" /><path d="M38 40c-2 4-2 9 0 13" stroke="#a4684e" strokeWidth="3" strokeLinecap="round" fill="none" />
        <ellipse cx="58" cy="28" rx="19" ry="6" fill="#d4a476" /><ellipse cx="58" cy="27" rx="15" ry="4.5" fill="#5d7a3f" /><path d="M47 26c4-6 10-7 14-3" fill="#78975a" />
        <path d="M6 70h108" stroke="#cfc4b2" strokeWidth="5" strokeLinecap="round" />
    </svg>;
}

function SignIn({ access }: { access: Props['access'] }) {
    const [title, text] = access === 'unverified' ? ['Confirme o seu e-mail', 'Falta só isso para sentar às mesas. Use o link que enviamos ou peça outro.']
        : access === 'guest' ? ['Entre para jogar', 'Olhar é livre. Para sentar ou abrir uma mesa, use a sua conta gratuita do clube.']
            : ['Conta da equipe do portal', 'Para jogar, use uma conta do Clube Desgarrados.'];
    return <section aria-labelledby="signin-title" className="flex flex-col gap-4 rounded-2xl border border-[#ded5c5] bg-[#fbf8f1] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3"><Users aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-[#31453b]" /><div><h2 id="signin-title" className="font-serif text-xl font-bold text-[#31453b]">{title}</h2><p className="text-sm leading-6 text-[#5c5a50]">{text}</p></div></div>
        {access === 'guest' && <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex"><Button asChild className={primaryButton}><Link href="/login">Entrar</Link></Button><Button asChild variant="outline" className={secondaryButton}><Link href="/clube/cadastro">Criar conta</Link></Button></div>}
        {access === 'unverified' && <Button asChild className={primaryButton}><Link href="/email/verify">Confirmar e-mail</Link></Button>}
    </section>;
}

/** Asked only once per account, when the person is about to sit for the first time. */
function AdultDialog({ wish, sending, onClose, onConfirm }: { wish: Wish | null; sending: boolean; onClose: () => void; onConfirm: (wish: Wish) => void }) {
    const [checked, setChecked] = useState(false);
    useEffect(() => { if (wish) setChecked(false); }, [wish]);
    return <Dialog open={wish !== null} onOpenChange={open => { if (!open) onClose(); }}>
        <DialogContent className="border-[#ded5c5] bg-[#fbf8f1] text-[#3c3a31]">
            <DialogHeader><DialogTitle className="font-serif text-xl text-[#31453b]">Antes de sentar</DialogTitle><DialogDescription className="leading-6 text-[#5c5a50]">Só perguntamos uma vez. A data da sua resposta fica guardada na sua conta.</DialogDescription></DialogHeader>
            <AdultCheck checked={checked} onChange={setChecked} />
            <DialogFooter>
                <DialogClose asChild><Button type="button" variant="outline" className={secondaryButton}>Voltar ao salão</Button></DialogClose>
                <Button type="button" disabled={!checked || sending} onClick={() => wish && onConfirm(wish)} className={primaryButton}>{sending ? 'Sentando…' : 'Sentar à mesa'}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
