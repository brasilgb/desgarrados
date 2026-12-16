import { Head, Link, router } from '@inertiajs/react';
import AdminPagination from '@/components/admin-pagination';

type Import = { id: number; trigger: string; dry_run: boolean; status: string; started_at: string; finished_at: string | null; http_status: number | null; bytes: number | null; found: number; created: number; updated: number; unchanged: number; cancelled: number; rescheduled: number; duplicates: number; invalid: number; error: string | null; complete: boolean | null; payload_sha256: string | null; issues: { title: string; problem: string }[] | null; source: { id: number; name: string; slug: string } | null };
type Props = { imports: { data: Import[]; links: { url: string | null; label: string; active: boolean }[] }; sources: { id: number; name: string }[]; filters: { fonte: number | null } };

const statusText: Record<string, string> = { success: 'Concluída', failed: 'Falhou', skipped: 'Pulada', running: 'Em andamento' };
const triggerText: Record<string, string> = { manual: 'pelo painel', schedule: 'agendada', cli: 'pelo terminal', replay: 'releitura de cópia' };

export default function AgendaImports({ imports, sources, filters }: Props) {
    return <><Head title="Importações da agenda" />
        <div className="w-full min-w-0 space-y-5">
            <header><Link href="/admin/agenda/fontes" className="text-sm underline">← Fontes de eventos</Link><h1 className="mt-4 font-serif text-3xl font-bold">Histórico de importações</h1><p className="mt-2 text-sm text-muted-foreground">Cada leitura de cada fonte, com o que foi encontrado. Falhas nunca apagam eventos já importados.</p></header>
            <label className="block max-w-sm text-sm font-semibold">Fonte<select className="mt-1 w-full rounded-lg border-input" value={filters.fonte ?? ''} onChange={e => router.get('/admin/agenda/importacoes', e.target.value ? { fonte: e.target.value } : {})}><option value="">Todas</option>{sources.map(source => <option key={source.id} value={source.id}>{source.name}</option>)}</select></label>
            <div className="max-w-full overflow-x-auto rounded-xl border bg-card"><table className="w-full min-w-[56rem] text-left text-sm"><thead className="bg-muted text-muted-foreground"><tr><th className="px-4 py-3">Quando</th><th className="px-4 py-3">Fonte</th><th className="px-4 py-3">Resultado</th><th className="px-4 py-3">Lidos</th><th className="px-4 py-3">Novos</th><th className="px-4 py-3">Alterados</th><th className="px-4 py-3">Duplicidades</th><th className="px-4 py-3">Ignorados</th></tr></thead><tbody>
                {imports.data.map(item => <tr key={item.id} className="border-t align-top">
                    <td className="px-4 py-3">{new Date(item.started_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}<span className="block text-xs text-muted-foreground">{triggerText[item.trigger] ?? item.trigger}{item.dry_run ? ' · simulação' : ''}</span></td>
                    <td className="px-4 py-3">{item.source?.name ?? '—'}</td>
                    <td className="px-4 py-3"><span className={item.status === 'failed' ? 'font-semibold text-destructive' : 'font-semibold'}>{statusText[item.status] ?? item.status}</span>{item.http_status && <span className="block text-xs text-muted-foreground">HTTP {item.http_status}{item.bytes !== null ? ` · ${Math.round(item.bytes / 1024)} KB` : ''}</span>}{item.error && <span className="block text-xs text-destructive">{item.error}</span>}
                        {item.status === 'success' && item.complete === false && <span className="block text-xs">Leitura incompleta: revise a fonte</span>}{item.payload_sha256 && <span className="block text-xs text-muted-foreground" title={item.payload_sha256}>SHA-256 {item.payload_sha256.slice(0, 12)}…</span>}
                        {item.issues && item.issues.length > 0 && <details className="mt-1 text-xs"><summary className="cursor-pointer">Avisos ({item.issues.length})</summary><ul className="mt-1 list-disc pl-4">{item.issues.map((issue, index) => <li key={index}>{issue.title && <strong>{issue.title}: </strong>}{issue.problem}</li>)}</ul></details>}</td>
                    <td className="px-4 py-3">{item.found}</td><td className="px-4 py-3">{item.created}</td><td className="px-4 py-3">{item.updated + item.rescheduled + item.cancelled}{item.cancelled > 0 && <span className="block text-xs">{item.cancelled} cancelado(s)</span>}{item.rescheduled > 0 && <span className="block text-xs">{item.rescheduled} remarcado(s)</span>}</td><td className="px-4 py-3">{item.duplicates}</td><td className="px-4 py-3">{item.invalid}</td>
                </tr>)}
                {imports.data.length === 0 && <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Nenhuma importação ainda.</td></tr>}
            </tbody></table></div>
            <AdminPagination links={imports.links} label="Paginação de importações" />
        </div>
    </>;
}
