import { Head, Link, router, usePage } from '@inertiajs/react';
import { Play, Plus, Power, TestTube } from 'lucide-react';

type Source = { id: number; name: string; slug: string; adapter: string; url: string; homepage_url: string | null; active: boolean; official: boolean; auto_publish: boolean; frequency_minutes: number; last_run_at: string | null; last_success_at: string | null; next_run_at: string | null; consecutive_failures: number; last_error: string | null; events_count: number; review_count: number; terms_note: string | null; coverage_ends_on: string | null; coverage_state: 'ok' | 'ending' | 'expired' | null; last_read_complete: boolean | null };
type Props = { sources: Source[]; adapters: Record<string, string>; autoPublishEnabled: boolean };

const when = (value: string | null) => (value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const every = (minutes: number) => (minutes % 1440 === 0 ? `${minutes / 1440} dia(s)` : minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`);

export default function AgendaSources({ sources, adapters, autoPublishEnabled }: Props) {
    const { flash } = usePage<{ flash?: { success?: string | null; error?: string | null } }>().props;
    const post = (url: string) => router.post(url, {}, { preserveScroll: true });

    return <><Head title="Fontes da agenda" />
        <div className="w-full min-w-0 space-y-5">
            <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Agenda regional</p><h1 className="mt-2 font-serif text-3xl font-bold">Fontes de eventos</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Cada fonte é lida na frequência indicada. O que chega vai para a fila de revisão. Publicação automática: {autoPublishEnabled ? 'ligada no servidor, só para fontes oficiais marcadas' : 'desligada no servidor (AGENDA_AUTO_PUBLISH)'}.</p></div><div className="flex gap-2"><Link href="/admin/agenda/importacoes" className="admin-button-secondary">Histórico de importações</Link><Link href="/admin/agenda/fontes/nova" className="admin-button inline-flex items-center gap-2"><Plus className="size-4" />Nova fonte</Link></div></header>
            {flash?.success && <p role="status" className="rounded-lg border bg-muted p-3 text-sm">{flash.success}</p>}
            {flash?.error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{flash.error}</p>}
            <ul className="grid gap-4">{sources.map(source => <li key={source.id} className="rounded-xl border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="font-serif text-xl font-bold"><Link href={`/admin/agenda/fontes/${source.id}/editar`} className="hover:underline">{source.name}</Link></h2>
                        <p className="mt-1 text-xs text-muted-foreground">{adapters[source.adapter] ?? source.adapter} · a cada {every(source.frequency_minutes)}{source.official ? ' · oficial' : ''}{source.auto_publish ? ' · publica sem revisão' : ''}</p>
                        <p className="mt-1 break-all text-xs text-muted-foreground">{source.url}</p></div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${source.active ? 'bg-emerald-100 text-emerald-900' : 'bg-muted'}`}>{source.active ? 'Ativa' : 'Inativa'}</span>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div><dt className="text-xs text-muted-foreground">Última leitura</dt><dd>{when(source.last_run_at)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Última leitura com sucesso</dt><dd>{when(source.last_success_at)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Próxima leitura</dt><dd>{source.active ? when(source.next_run_at) : 'quando ativada'}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Eventos (em revisão)</dt><dd>{source.events_count} ({source.review_count})</dd></div>
                </dl>
                {source.coverage_ends_on && <p className={`mt-2 rounded-lg p-2 text-sm ${source.coverage_state === 'expired' ? 'bg-destructive/5 text-destructive' : source.coverage_state === 'ending' ? 'bg-amber-50 dark:bg-amber-950/30' : 'text-muted-foreground'}`}>{source.coverage_state === 'expired' ? 'Cobertura vencida em' : source.coverage_state === 'ending' ? 'Cobertura perto do fim: vai até' : 'Cobertura até'} {new Date(`${source.coverage_ends_on.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR')}.{source.coverage_state !== 'ok' && ' Cadastre a fonte oficial da nova temporada; nada é trocado automaticamente.'}</p>}
                {source.last_read_complete === false && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm dark:bg-amber-950/30">Não dá para saber se a última leitura trouxe o calendário inteiro. Revise a fonte: ausências não são apontadas.</p>}
                {source.last_error && <p className="mt-2 rounded-lg bg-destructive/5 p-2 text-sm text-destructive">Falha{source.consecutive_failures > 1 ? ` (${source.consecutive_failures} seguidas)` : ''}: {source.last_error}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="admin-button-secondary inline-flex items-center gap-1" onClick={() => post(`/admin/agenda/fontes/${source.id}/simular`)}><TestTube className="size-4" />Simular agora</button>
                    <button type="button" className="admin-button-secondary inline-flex items-center gap-1" onClick={() => post(`/admin/agenda/fontes/${source.id}/ler`)}><Play className="size-4" />Ler agora</button>
                    <button type="button" className="admin-button-secondary inline-flex items-center gap-1" onClick={() => post(`/admin/agenda/fontes/${source.id}/ativar`)}><Power className="size-4" />{source.active ? 'Desativar' : 'Ativar'}</button>
                    <Link href={`/admin/agenda/importacoes?fonte=${source.id}`} className="admin-button-secondary">Importações</Link>
                    {source.homepage_url && <a href={source.homepage_url} target="_blank" rel="noreferrer" className="admin-button-secondary">Página da fonte ↗</a>}
                </div>
            </li>)}{sources.length === 0 && <li className="rounded-xl border bg-card p-8 text-center text-muted-foreground">Nenhuma fonte cadastrada. Rode <code>php artisan agenda:fontes</code> para cadastrar as verificadas.</li>}</ul>
        </div>
    </>;
}
