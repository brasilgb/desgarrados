import { Link, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle, Medal, Trophy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import AdultCheck from '@/components/games/adult-check';
import TableShell, { Notice, primaryButton, secondaryButton } from '@/components/games/table-shell';
import InputError from '@/components/input-error';
import Bracket from '@/components/tournaments/bracket';
import MySituation, { useFresh } from '@/components/tournaments/my-situation';
import { textField } from '@/components/tournaments/partner-form';
import RulesCheck from '@/components/tournaments/rules-check';
import { Button } from '@/components/ui/button';
import { day, moment, phaseLabel, seriesLabel, titleOf, type Entry, type Participation, type TournamentPage } from '@/lib/games/tournaments';
import type { Auth } from '@/types';

type Props = {
    tournament: TournamentPage; now: string; access: 'allowed' | 'guest' | 'unverified' | 'not_player'; adultDeclared: boolean; mine: Participation | null;
    auth: Auth; errors: Record<string, string>; flash?: { success?: string | null; error?: string | null };
};

/** One championship: what it is, how to enter and how it is going. */
export default function TournamentShow() {
    const { tournament, now, access, adultDeclared, mine, auth, errors, flash } = usePage<Props>().props;
    const path = `/jogos/campeonatos/${tournament.slug}`;
    useFresh(tournament.phase === 'running' || (mine !== null && !['finished', 'cancelled'].includes(tournament.phase)), ['tournament', 'mine', 'now']);
    const title = titleOf(tournament);
    const free = tournament.capacity - tournament.confirmed;
    // Over and without this person, there is nothing left to join.
    const joining = mine !== null || !['finished', 'cancelled'].includes(tournament.phase);
    const facts: [string, ReactNode][] = [
        ['Modalidade', `${tournament.game}, ${tournament.formatLabel.toLowerCase()}`],
        ['Partidas', `${tournament.config} ${seriesLabel(tournament.bestOf).replace(/^./, letter => letter.toUpperCase())}.`],
        ['Inscrições', `De ${moment(tournament.registrationOpensAt)} a ${moment(tournament.registrationClosesAt)}`],
        ['Início', moment(tournament.startsAt)],
        ...(tournament.finishedAt ? [['Encerrado em', day(tournament.finishedAt)] as [string, ReactNode]] : []),
        [tournament.pairs ? 'Duplas' : 'Vagas', `${tournament.confirmed} de ${tournament.capacity}${tournament.phase === 'open' ? (free > 0 ? ` (${free} ${free === 1 ? 'livre' : 'livres'})` : ' (lotado)') : ''}`],
    ];

    return <TableShell title={title} eyebrow="Campeonato de Truco" crumb={title} path={path} indexable description={tournament.description?.slice(0, 160) || `${title}: campeonato gratuito de Truco Gaúcho no Clube Desgarrados.`}>
        <div className="space-y-8">
            <p><Link href="/jogos/campeonatos" className="inline-flex min-h-11 items-center font-semibold text-[#31453b] underline underline-offset-4">← Todos os campeonatos</Link></p>
            <div className="space-y-3 empty:hidden">
                {flash?.success && <Notice>{flash.success}</Notice>}
                {(flash?.error || errors.tournament) && <Notice tone="warning">{flash?.error ?? errors.tournament}</Notice>}
                {tournament.suspended && <Notice tone="warning">O campeonato está suspenso pela organização. Os prazos estão parados até a retomada.</Notice>}
                {tournament.phase === 'cancelled' && <Notice tone="warning">Campeonato cancelado. {tournament.closingReason}</Notice>}
            </div>

            {tournament.phase === 'finished' && <Podium champion={tournament.champion} runnerUp={tournament.runnerUp} pairs={tournament.pairs} />}

            <div className={`grid items-start gap-6 ${joining ? 'lg:grid-cols-[1fr_22rem]' : ''}`}>
                <section aria-labelledby="about-title" className="min-w-0 rounded-3xl border border-[#ded5c5] bg-white p-5 sm:p-7">
                    <p><span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${tournament.phase === 'open' && !tournament.suspended ? 'bg-[#31453b] text-white' : 'bg-[#e8dfcf] text-[#31453b]'}`}>{phaseLabel(tournament)}</span></p>
                    <h2 id="about-title" className="mt-3 font-serif text-xl font-bold text-[#31453b]">Sobre o campeonato</h2>
                    {tournament.description && <p className="mt-2 whitespace-pre-line break-words leading-7 text-[#3c3a31]">{tournament.description}</p>}
                    <dl className="mt-4 grid gap-3 sm:grid-cols-2">{facts.map(([term, value]) => <div key={term}><dt className="text-sm text-[#5c5a50]">{term}</dt><dd className="font-semibold text-[#31453b]">{value}</dd></div>)}</dl>
                    <p className="mt-4 text-sm text-[#5c5a50]">Horários de Brasília. Inscrição gratuita, sem prêmio e sem aposta.</p>
                </section>
                {joining && <section aria-labelledby="mine-title" className="rounded-3xl border-2 border-[#31453b] bg-[#fbf8f1] p-5">
                    <h2 id="mine-title" className="font-serif text-xl font-bold text-[#31453b]">{mine ? 'A sua participação' : 'Participar'}</h2>
                    <div className="mt-3">{mine && mine.status !== 'withdrawn' ? <MySituation tournament={tournament} mine={mine} now={now} /> : mine ? <p>Você saiu deste campeonato.</p> : <Enter tournament={tournament} access={access} adultDeclared={adultDeclared} full={free <= 0} />}</div>
                </section>}
            </div>

            {tournament.rounds.length > 0 && <section aria-labelledby="bracket-title">
                <h2 id="bracket-title" className="font-serif text-2xl font-bold text-[#31453b]">Chaves e resultados</h2>
                <div className="mt-3"><Bracket rounds={tournament.rounds} mine={auth.player?.nickname ?? null} /></div>
            </section>}

            <section aria-labelledby="entries-title">
                <h2 id="entries-title" className="font-serif text-2xl font-bold text-[#31453b]">{tournament.pairs ? 'Duplas confirmadas' : 'Participantes confirmados'} <span className="text-lg font-normal text-[#5c5a50]">({tournament.entries.length})</span></h2>
                {tournament.entries.length === 0 ? <p className="mt-2 text-[#5c5a50]">Ninguém ainda. {tournament.phase === 'open' && 'A primeira vaga pode ser sua.'}</p>
                    : <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{tournament.entries.map(entry => <li key={entry.id} className="flex min-h-12 items-center gap-2 rounded-xl border border-[#ded5c5] bg-white px-4 py-2">
                        {entry.number !== null && <span className="shrink-0 text-sm tabular-nums text-[#5c5a50]">{entry.number}.</span>}
                        <span className="min-w-0 break-words font-semibold text-[#31453b]"><Names entry={entry} />{entry.status && <span className="block text-sm font-normal text-[#7e402b]">{entry.status}</span>}</span>
                    </li>)}</ol>}
            </section>

            <section id="regulamento" aria-labelledby="rules-title" className="scroll-mt-24 rounded-3xl border border-[#ded5c5] bg-white p-5 sm:p-7">
                <h2 id="rules-title" className="font-serif text-2xl font-bold text-[#31453b]">Regulamento</h2>
                <p className="text-sm text-[#5c5a50]">Versão {tournament.rules.version}.{tournament.rules.version > 1 && <> Anteriores: {Array.from({ length: tournament.rules.version - 1 }, (_, index) => <a key={index} href={`${path}/regulamento/${index + 1}`} className="mr-2 inline-flex min-h-6 min-w-6 items-center justify-center underline underline-offset-4">{index + 1}</a>)}</>}</p>
                <Rules body={tournament.rules.body} />
            </section>

            {tournament.draw && <details className="rounded-3xl border border-[#ded5c5] bg-[#fbf8f1] p-5 sm:px-7">
                <summary className="min-h-8 cursor-pointer font-serif text-xl font-bold text-[#31453b]">Como conferir o sorteio</summary>
                <div className="mt-3 space-y-3 text-sm leading-6 text-[#3c3a31]">
                    <p>O código do sorteio foi escolhido na publicação, antes de qualquer inscrição. O resumo dele está aqui desde então, e o código {tournament.draw.seed ? 'foi' : 'será'} revelado junto com as chaves. Ninguém consegue trocar um sem mudar o outro.</p>
                    <dl className="space-y-2"><div><dt className="font-semibold">Resumo (SHA-256 do código)</dt><dd className="break-all font-mono text-xs">{tournament.draw.commitment}</dd></div>
                        {tournament.draw.seed && <div><dt className="font-semibold">Código revelado{tournament.draw.drawnAt && ` em ${moment(tournament.draw.drawnAt)}`}</dt><dd className="break-all font-mono text-xs">{tournament.draw.seed}</dd></div>}</dl>
                    <p>As inscrições são numeradas na ordem em que foram confirmadas e postas em fila, com as posições contadas a partir de zero. Da última posição até a 1, o número da posição <em>i</em> troca de lugar com o da posição dada por HMAC-SHA256 (mensagem <em>i</em>, chave igual ao código): os 13 primeiros dígitos hexadecimais, e o resto da divisão por <em>i</em> + 1.</p>
                    <p>A fila preenche os confrontos na ordem. Quando faltam inscritos, as folgas vão para os confrontos 0, metade, um quarto, três quartos e assim por diante (o número da folga com os bits ao contrário).</p>
                </div>
            </details>}
        </div>
    </TableShell>;
}

function Names({ entry }: { entry: Entry }) {
    return <>{entry.players.map((player, index) => <span key={index}>{index > 0 && ' e '}{player.profile ? <Link href={`/clube/jogadores/${encodeURIComponent(player.nickname)}`} className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">{player.nickname}</Link> : player.nickname}</span>)}</>;
}

function Podium({ champion, runnerUp, pairs }: { champion: Entry | null; runnerUp: Entry | null; pairs: boolean }) {
    if (!champion) return <Notice>O campeonato terminou sem campeão.</Notice>;
    return <section aria-label="Resultado final" className="rounded-3xl bg-[#31453b] p-6 text-center text-[#f5f0e6] sm:p-8">
        <Trophy aria-hidden="true" className="mx-auto h-12 w-12 text-[#e6b887]" />
        <p className="mt-2 text-sm font-bold uppercase tracking-[.2em] text-[#e6b887]">{pairs ? 'Campeões' : 'Campeão'}</p>
        <p className="break-words font-serif text-3xl font-bold"><Names entry={champion} /></p>
        {runnerUp && <p className="mt-4 flex flex-wrap items-center justify-center gap-2"><Medal aria-hidden="true" className="h-5 w-5" />{pairs ? 'Vice-campeões' : 'Vice-campeão'}: <strong className="break-words"><Names entry={runnerUp} /></strong></p>}
    </section>;
}

/** "1. Title" begins a section; the rest is plain text. */
function Rules({ body }: { body: string }) {
    return <div className="mt-4 space-y-4">{body.split('\n\n').map((part, index) => {
        const [first, ...rest] = part.split('\n');
        const heading = /^\d+\. /.test(first);
        return <div key={index}>{heading && <h3 className="font-semibold text-[#31453b]">{first}</h3>}<p className="whitespace-pre-line break-words leading-7 text-[#3c3a31]">{(heading ? rest : [first, ...rest]).join('\n')}</p></div>;
    })}</div>;
}

function Enter({ tournament, access, adultDeclared, full }: { tournament: TournamentPage; access: Props['access']; adultDeclared: boolean; full: boolean }) {
    const form = useForm({ partner: '', adult: false, rules_accepted: false, rules_version: tournament.rules.version });
    const [shown] = useState(tournament.rules.version);
    const changed = shown !== tournament.rules.version;
    const problem = (form.errors as Record<string, string>).tournament;
    if (tournament.phase === 'scheduled') return <p className="leading-7">As inscrições abrem em <strong>{moment(tournament.registrationOpensAt)}</strong>.</p>;
    if (tournament.phase !== 'open' || tournament.suspended) return <p className="leading-7">As inscrições não estão abertas.</p>;
    if (access === 'guest') return <div className="grid gap-3"><p className="leading-7">Para se inscrever, entre com a sua conta do Clube Desgarrados. É grátis.</p><Button asChild className={primaryButton}><Link href="/login">Entrar</Link></Button><Button asChild variant="outline" className={secondaryButton}><Link href="/clube/cadastro">Criar conta</Link></Button></div>;
    if (access === 'unverified') return <div className="grid gap-3"><p className="leading-7">Confirme o seu e-mail para se inscrever.</p><Button asChild className={primaryButton}><Link href="/email/verify">Confirmar o e-mail</Link></Button></div>;
    if (access === 'not_player') return <p className="leading-7">Só contas de jogador do Clube Desgarrados podem se inscrever.</p>;
    if (full) return <p className="leading-7">As vagas acabaram. Se alguém sair antes do fim das inscrições, a vaga volta a aparecer aqui.</p>;

    return <form noValidate className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        form.transform(({ partner, adult, rules_accepted }) => ({ rules_accepted, rules_version: tournament.rules.version, ...(tournament.pairs ? { partner } : {}), ...(adultDeclared ? {} : { adult }) }));
        form.post(`/jogos/campeonatos/${tournament.slug}/inscricao`, { preserveScroll: true });
    }}>
        {tournament.pairs && <div className="grid gap-1"><label htmlFor="partner" className="text-sm font-semibold">Apelido do parceiro</label>
            <input id="partner" value={form.data.partner} onChange={event => form.setData('partner', event.target.value)} maxLength={20} autoCapitalize="none" spellCheck={false} autoComplete="off" aria-describedby="partner-help" aria-invalid={form.errors.partner ? true : undefined} className={textField} />
            <p id="partner-help" className="text-sm leading-5 text-[#5c5a50]">A outra pessoa recebe o convite em “Meus campeonatos”. A vaga é da dupla depois que ela aceitar.</p><InputError message={form.errors.partner} /></div>}
        {changed && <Notice tone="warning">O regulamento acabou de mudar. Confira a versão nova.</Notice>}
        <RulesCheck checked={form.data.rules_accepted} onChange={checked => form.setData('rules_accepted', checked)} version={tournament.rules.version} href="#regulamento" error={form.errors.rules_accepted} />
        {!adultDeclared && <AdultCheck checked={form.data.adult} onChange={checked => form.setData('adult', checked)} error={form.errors.adult} />}
        {problem && <p role="alert" className="text-sm font-semibold text-[#8f2f1c]">{problem}</p>}
        <Button disabled={form.processing} className={primaryButton}>{form.processing && <LoaderCircle aria-hidden="true" className="animate-spin" />}{tournament.pairs ? 'Convidar o parceiro' : 'Inscrever-me'}</Button>
    </form>;
}
