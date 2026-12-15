import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';

type Saved = {
    slug: string; name: string; edition: string | null; description: string | null; game: string; format: string; config: { target: number; flor: boolean }; best_of: number; capacity: number;
    round_minutes: number; tolerance_minutes: number; interval_minutes: number; extra_rules: string | null; registration_opens_at: string; registration_closes_at: string; starts_at: string;
};
type Props = {
    tournament: Saved | null; /** What can still change; null is everything. */ editable: string[] | null;
    defaults: { round_minutes: number; tolerance_minutes: number; interval_minutes: number; max_capacity: number };
    games: { value: string; label: string; formats: { value: string; label: string }[] }[];
};

export default function TournamentForm() {
    const { tournament, editable, defaults, games } = usePage<Props>().props;
    const form = useForm({
        name: tournament?.name ?? '', edition: tournament?.edition ?? '', description: tournament?.description ?? '', game: tournament?.game ?? games[0].value, format: tournament?.format ?? games[0].formats[0].value,
        target: String(tournament?.config.target ?? 24), flor: tournament?.config.flor ?? true, best_of: String(tournament?.best_of ?? 1), capacity: String(tournament?.capacity ?? 16),
        registration_opens_at: tournament?.registration_opens_at ?? '', registration_closes_at: tournament?.registration_closes_at ?? '', starts_at: tournament?.starts_at ?? '',
        round_minutes: String(tournament?.round_minutes ?? defaults.round_minutes), tolerance_minutes: String(tournament?.tolerance_minutes ?? defaults.tolerance_minutes), interval_minutes: String(tournament?.interval_minutes ?? defaults.interval_minutes),
        extra_rules: tournament?.extra_rules ?? '',
    });
    const { data, setData, errors } = form;
    const locked = (name: string) => editable !== null && !editable.includes(name);
    const back = tournament ? `/admin/campeonatos/${tournament.slug}` : '/admin/campeonatos';
    const formats = games.find(game => game.value === data.game)?.formats ?? [];
    const pairs = data.format !== 'individual';
    function submit(event: FormEvent) {
        event.preventDefault();
        if (tournament) form.put(`/admin/campeonatos/${tournament.slug}`, { preserveScroll: 'errors' });
        else form.post('/admin/campeonatos', { preserveScroll: 'errors' });
    }
    const common = (name: keyof typeof data, lock: string = name) => ({ id: name, disabled: locked(lock), 'aria-invalid': Boolean(errors[name]), 'aria-describedby': `${name}-hint`, className: 'min-h-10 w-full rounded-lg border-input disabled:opacity-60' });
    const field = (name: keyof typeof data, label: string, control: ReactNode, hint = '') => <div className="grid content-start gap-1">
        <label htmlFor={name} className="text-sm font-medium">{label}</label>{control}
        <p id={`${name}-hint`} className={`text-xs ${errors[name] ? 'text-destructive' : 'text-muted-foreground'}`}>{errors[name] ?? hint}</p>
    </div>;
    const text = (name: 'name' | 'edition', label: string, max: number, hint = '', required = false) => field(name, label, <input {...common(name)} value={data[name]} maxLength={max} required={required} onChange={event => setData(name, event.target.value)} />, hint);
    const time = (name: 'registration_opens_at' | 'registration_closes_at' | 'starts_at', label: string, hint = '') => field(name, label, <input {...common(name)} type="datetime-local" required value={data[name]} onChange={event => setData(name, event.target.value)} />, hint);
    const number = (name: 'capacity' | 'round_minutes' | 'tolerance_minutes' | 'interval_minutes', label: string, min: number, max: number, hint: string) => field(name, label, <input {...common(name)} type="number" inputMode="numeric" required min={min} max={max} value={data[name]} onChange={event => setData(name, event.target.value)} />, hint);
    const group = 'grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2';

    return <>
        <Head title={tournament ? 'Editar campeonato' : 'Novo campeonato'} />
        <Link href={back} className="text-sm underline underline-offset-4">← Voltar</Link>
        <h1 className="mt-3 text-3xl font-semibold">{tournament ? 'Editar campeonato' : 'Novo campeonato'}</h1>
        <p className="mt-1 text-muted-foreground">{editable === null ? 'O regulamento é escrito a partir destas escolhas. Você confere o texto antes de publicar.' : 'Depois das inscrições, só muda o que não altera o jogo. Cada mudança nas regras cria uma versão nova do regulamento e avisa os inscritos.'}</p>
        {(errors as Record<string, string>).tournament && <p role="alert" className="mt-3 rounded-lg border border-destructive p-3 text-sm text-destructive">{(errors as Record<string, string>).tournament}</p>}
        <form onSubmit={submit} noValidate className="mt-5 grid max-w-4xl gap-4">
            <fieldset className={group}><legend className="sr-only">Identificação</legend>
                {text('name', 'Nome', 80, 'Exemplo: Copa do Galpão', true)}{text('edition', 'Edição', 40, 'Aparece nas conquistas. Exemplo: 1ª edição')}
                <div className="sm:col-span-2">{field('description', 'Descrição', <textarea {...common('description')} rows={4} maxLength={3000} value={data.description} onChange={event => setData('description', event.target.value)} />)}</div>
            </fieldset>
            <fieldset className={group}><legend className="sr-only">Jogo</legend>
                {field('game', 'Jogo', <select {...common('game')} value={data.game} onChange={event => setData('game', event.target.value)}>{games.map(game => <option key={game.value} value={game.value}>{game.label}</option>)}</select>)}
                {field('format', 'Modalidade', <select {...common('format')} value={data.format} onChange={event => setData('format', event.target.value)}>{formats.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>)}
                {field('target', 'Tentos da partida', <select {...common('target', 'config')} value={data.target} onChange={event => setData('target', event.target.value)}><option value="12">12</option><option value="24">24</option></select>)}
                {field('flor', 'Flor', <select {...common('flor', 'config')} value={data.flor ? '1' : '0'} onChange={event => setData('flor', event.target.value === '1')}><option value="1">Com flor</option><option value="0">Sem flor</option></select>)}
                {field('best_of', 'Cada confronto', <select {...common('best_of')} value={data.best_of} onChange={event => setData('best_of', event.target.value)}><option value="1">Uma partida</option><option value="3">Melhor de 3</option></select>)}
                {number('capacity', pairs ? 'Vagas (duplas)' : 'Vagas (jogadores)', 2, defaults.max_capacity, `De 2 a ${defaults.max_capacity}. Não precisa ser potência de 2.`)}
            </fieldset>
            <fieldset className={group}><legend className="sr-only">Datas</legend>
                {time('registration_opens_at', 'Abertura das inscrições', 'Horário de Brasília, como todos os outros')}{time('registration_closes_at', 'Fim das inscrições')}
                {time('starts_at', 'Início da primeira rodada')}{number('round_minutes', 'Tempo entre rodadas (minutos)', 5, 20160, '1440 é um dia. Cada rodada pode ser remarcada depois.')}
                {number('tolerance_minutes', 'Tolerância de atraso (minutos)', 2, 120, 'Depois disso, W.O.')}{number('interval_minutes', 'Descanso mínimo entre confrontos (minutos)', 0, 1440, 'Se a rodada anterior atrasar')}
            </fieldset>
            <div className="rounded-xl border border-border bg-card p-4">{field('extra_rules', 'Disposições próprias', <textarea {...common('extra_rules')} rows={4} maxLength={5000} value={data.extra_rules} onChange={event => setData('extra_rules', event.target.value)} />, 'Opcional. Entra no fim do regulamento.')}</div>
            <div className="flex flex-wrap gap-3"><button disabled={form.processing} className="admin-button">{form.processing && <LoaderCircle aria-hidden="true" className="mr-2 inline size-4 animate-spin" />}{tournament ? 'Salvar' : 'Salvar rascunho'}</button><Link href={back} className="admin-button-secondary">Cancelar</Link></div>
        </form>
    </>;
}
