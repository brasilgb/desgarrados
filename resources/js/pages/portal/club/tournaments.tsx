import { Link, router, useForm, usePage } from '@inertiajs/react';
import ClubShell, { ClubSection } from '@/components/club/club-shell';
import AdultCheck from '@/components/games/adult-check';
import { Notice, primaryButton, secondaryButton } from '@/components/games/table-shell';
import Achievements from '@/components/tournaments/achievements';
import MySituation, { useFresh } from '@/components/tournaments/my-situation';
import RulesCheck from '@/components/tournaments/rules-check';
import { Button } from '@/components/ui/button';
import { moment, phaseLabel, titleOf, type Achievement, type Participation, type TournamentCard } from '@/lib/games/tournaments';

type Invitation = { id: number; from: string; tournament: TournamentCard; rulesVersion: number };
type NoticeRow = { id: string; title: string; text: string; url: string | null; read: boolean; at: string | null };
type Props = {
    nickname: string; now: string; adultDeclared: boolean; invitations: Invitation[]; tournaments: (TournamentCard & { mine: Participation })[]; achievements: Achievement[]; notices: NoticeRow[];
    errors: Record<string, string>; flash?: { success?: string | null; error?: string | null };
};

/** "Meus campeonatos": invitations first, then what is going on, the titles and the notices. */
export default function ClubTournaments() {
    const { nickname, now, adultDeclared, invitations, tournaments, achievements, notices, errors, flash } = usePage<Props>().props;
    const going = tournaments.filter(item => !['finished', 'cancelled'].includes(item.phase) && !['out', 'withdrawn', 'disqualified'].includes(item.mine.status));
    const past = tournaments.filter(item => !going.includes(item));
    const unread = notices.filter(notice => !notice.read).length;
    useFresh(going.length > 0, ['tournaments', 'notices', 'invitations', 'now', 'auth']);

    return <ClubShell title="Meus campeonatos" nickname={nickname}>
        <div className="mt-6 space-y-3 empty:hidden">
            {flash?.success && <Notice>{flash.success}</Notice>}
            {(flash?.error || errors.tournament) && <Notice tone="warning">{flash?.error ?? errors.tournament}</Notice>}
        </div>
        {invitations.length > 0 && <ClubSection id="invitations" title="Convites para dupla"><ul className="grid gap-4">{invitations.map(item => <InvitationCard key={item.id} item={item} adultDeclared={adultDeclared} />)}</ul></ClubSection>}

        <ClubSection id="going" title="Em disputa">
            {going.length === 0 ? <div className="grid justify-items-start gap-3"><p className="text-[#5c5a50]">Você não está em nenhum campeonato agora.</p><Button asChild className={primaryButton}><Link href="/jogos/campeonatos">Ver os campeonatos</Link></Button></div>
                : <ul className="grid gap-6">{going.map(item => <li key={item.slug} className="border-b border-[#ded5c5] pb-6 last:border-0 last:pb-0">
                    <h3 className="break-words font-serif text-xl font-bold"><Link href={`/jogos/campeonatos/${item.slug}`} className="text-[#31453b] underline underline-offset-4">{titleOf(item)}</Link></h3>
                    <p className="mb-3 text-sm text-[#5c5a50]">{item.formatLabel} · {phaseLabel(item)} · início em {moment(item.startsAt)}</p>
                    <MySituation tournament={item} mine={item.mine} now={now} />
                </li>)}</ul>}
        </ClubSection>

        {achievements.length > 0 && <ClubSection id="titles" title="Conquistas" description="Símbolos do Clube. Aparecem também no seu perfil público."><Achievements items={achievements} /></ClubSection>}

        <ClubSection id="notices" title="Avisos">
            {notices.length === 0 ? <p className="text-[#5c5a50]">Nenhum aviso ainda. Convites, horários e resultados aparecem aqui.</p> : <>
                {unread > 0 && <Button type="button" variant="outline" onClick={() => router.post('/clube/campeonatos/avisos', {}, { preserveScroll: true })} className={`mb-3 ${secondaryButton}`}>Marcar {unread === 1 ? 'o aviso como lido' : `os ${unread} avisos como lidos`}</Button>}
                <ul className="divide-y divide-[#ded5c5]">{notices.map(notice => <li key={notice.id} className="py-3 text-sm">
                    <p className={notice.read ? 'text-[#3c3a31]' : 'font-semibold text-[#31453b]'}>{!notice.read && <span className="mr-2 inline-block size-2 rounded-full bg-[#bb623e]"><span className="sr-only">Não lido: </span></span>}{notice.text}</p>
                    <p className="text-[#5c5a50]">{notice.url ? <Link href={notice.url} className="inline-flex min-h-6 items-center underline underline-offset-4">{notice.title}</Link> : notice.title} · {moment(notice.at)}</p>
                </li>)}</ul>
            </>}
        </ClubSection>

        {past.length > 0 && <ClubSection id="past" title="Anteriores"><ul className="divide-y divide-[#ded5c5]">{past.map(item => <li key={item.slug} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3 text-sm"><Link href={`/jogos/campeonatos/${item.slug}`} className="inline-flex min-h-6 items-center font-semibold text-[#31453b] underline underline-offset-4">{titleOf(item)}</Link><span className="text-[#5c5a50]">{{ champion: 'Campeão', runner_up: 'Vice-campeão', withdrawn: 'Você saiu', disqualified: 'Desclassificado', cancelled: 'Cancelado', out: 'Eliminado', pending: 'Não confirmado', confirmed: 'Encerrado' }[item.mine.status]}</span></li>)}</ul></ClubSection>}
    </ClubShell>;
}

function InvitationCard({ item, adultDeclared }: { item: Invitation; adultDeclared: boolean }) {
    const form = useForm({ rules_accepted: false, adult: false });
    const path = `/jogos/campeonatos/convites/${item.id}`;
    return <li className="rounded-2xl border border-[#ded5c5] bg-white p-4"><form noValidate className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        form.transform(({ rules_accepted, adult }) => ({ rules_accepted, rules_version: item.rulesVersion, ...(adultDeclared ? {} : { adult }) }));
        form.post(`${path}/aceitar`, { preserveScroll: true });
    }}>
        <p className="leading-7"><strong className="break-words text-[#31453b]">{item.from}</strong> convidou você para jogar em dupla em <Link href={`/jogos/campeonatos/${item.tournament.slug}`} className="font-semibold text-[#31453b] underline underline-offset-4">{titleOf(item.tournament)}</Link>, com início em {moment(item.tournament.startsAt)}. Responda até {moment(item.tournament.registrationClosesAt)}.</p>
        <RulesCheck checked={form.data.rules_accepted} onChange={checked => form.setData('rules_accepted', checked)} version={item.rulesVersion} href={`/jogos/campeonatos/${item.tournament.slug}#regulamento`} error={form.errors.rules_accepted} />
        {!adultDeclared && <AdultCheck checked={form.data.adult} onChange={checked => form.setData('adult', checked)} error={form.errors.adult} />}
        <div className="flex flex-wrap gap-3"><Button disabled={form.processing} className={primaryButton}>Aceitar e confirmar a dupla</Button><Button type="button" variant="outline" disabled={form.processing} onClick={() => router.post(`${path}/recusar`, {}, { preserveScroll: true })} className={secondaryButton}>Recusar</Button></div>
    </form></li>;
}
