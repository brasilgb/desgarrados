import { Head, Link, router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

type Source = { id: number; name: string; adapter: string; url: string; homepage_url: string | null; state: string; default_category: string | null; default_municipality: string | null; official: boolean; auto_publish: boolean; frequency_minutes: number; timeout_seconds: number; settings: Record<string, unknown> | null; terms_note: string | null; notes: string | null; coverage_ends_on: string | null };
type Import = { id: number; status: string; dry_run: boolean; started_at: string; found: number; created: number; invalid: number; error: string | null };
type Props = { source: Source | null; lastImports?: Import[]; adapters: Record<string, string>; categories: string[]; autoPublishEnabled: boolean };

export default function AgendaSourceForm({ source, lastImports = [], adapters, categories, autoPublishEnabled }: Props) {
    const form = useForm({
        name: source?.name ?? '', adapter: source?.adapter ?? 'ics', url: source?.url ?? '', homepage_url: source?.homepage_url ?? '', state: source?.state ?? 'RS',
        default_category: source?.default_category ?? '', default_municipality: source?.default_municipality ?? '', official: source?.official ?? false, auto_publish: source?.auto_publish ?? false,
        frequency_minutes: source?.frequency_minutes ?? 1440, timeout_seconds: source?.timeout_seconds ?? 20, settings: source?.settings ? JSON.stringify(source.settings, null, 2) : '',
        terms_note: source?.terms_note ?? '', notes: source?.notes ?? '', coverage_ends_on: source?.coverage_ends_on?.slice(0, 10) ?? '',
    });
    const field = 'mt-1 w-full rounded-lg border-input';
    const error = (key: keyof typeof form.data) => form.errors[key] && <small className="block text-destructive">{form.errors[key]}</small>;
    function submit(event: FormEvent) { event.preventDefault(); source ? form.put(`/admin/agenda/fontes/${source.id}`) : form.post('/admin/agenda/fontes'); }

    return <><Head title={source ? `Fonte: ${source.name}` : 'Nova fonte de eventos'} />
        <div className="w-full min-w-0 space-y-5">
            <div><Link href="/admin/agenda/fontes" className="text-sm underline">← Fontes de eventos</Link><h1 className="mt-4 font-serif text-3xl font-bold">{source ? source.name : 'Nova fonte de eventos'}</h1><p className="mt-2 max-w-3xl text-sm text-muted-foreground">Cadastre só fontes públicas, oficiais ou autorizadas, que permitam a leitura automática (confira o robots.txt e os termos). O servidor recusa endereços internos. A fonte nasce inativa: faça uma simulação antes de ativar.</p></div>
            <form onSubmit={submit} className="grid gap-5 rounded-2xl border bg-card p-5 md:grid-cols-2 md:p-8">
                <label className="text-sm font-semibold md:col-span-2">Nome<input required maxLength={180} className={field} value={form.data.name} onChange={e => form.setData('name', e.target.value)} />{error('name')}</label>
                <label className="text-sm font-semibold">Formato<select className={field} value={form.data.adapter} onChange={e => form.setData('adapter', e.target.value)}>{Object.entries(adapters).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>{error('adapter')}</label>
                <label className="text-sm font-semibold">UF<input required maxLength={2} className={field} value={form.data.state} onChange={e => form.setData('state', e.target.value.toUpperCase())} />{error('state')}</label>
                <label className="text-sm font-semibold md:col-span-2">Endereço lido pelo servidor<input required type="url" className={field} value={form.data.url} onChange={e => form.setData('url', e.target.value)} placeholder="https://" />{error('url')}</label>
                <label className="text-sm font-semibold md:col-span-2">Página oficial (para o leitor conferir)<input type="url" className={field} value={form.data.homepage_url} onChange={e => form.setData('homepage_url', e.target.value)} placeholder="https://" />{error('homepage_url')}</label>
                <label className="text-sm font-semibold">Categoria padrão<select className={field} value={form.data.default_category} onChange={e => form.setData('default_category', e.target.value)}><option value="">Definir na revisão</option>{categories.map(item => <option key={item}>{item}</option>)}</select>{error('default_category')}</label>
                <label className="text-sm font-semibold">Município padrão (se a fonte for de uma cidade)<input maxLength={120} className={field} value={form.data.default_municipality} onChange={e => form.setData('default_municipality', e.target.value)} />{error('default_municipality')}</label>
                <label className="text-sm font-semibold">Ler a cada (minutos)<input type="number" min={60} max={43200} className={field} value={form.data.frequency_minutes} onChange={e => form.setData('frequency_minutes', Number(e.target.value))} />{error('frequency_minutes')}</label>
                <label className="text-sm font-semibold">Tempo máximo de espera (segundos)<input type="number" min={5} max={60} className={field} value={form.data.timeout_seconds} onChange={e => form.setData('timeout_seconds', Number(e.target.value))} />{error('timeout_seconds')}</label>
                <label className="text-sm font-semibold md:col-span-2">Fim da cobertura (para calendários anuais)<input type="date" className={field} value={form.data.coverage_ends_on} onChange={e => form.setData('coverage_ends_on', e.target.value)} /><small className="block font-normal text-muted-foreground">O painel avisa a partir de 30 dias antes. Deixe em branco se a fonte não tem prazo.</small>{error('coverage_ends_on')}</label>
                <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={form.data.official} onChange={e => form.setData('official', e.target.checked)} /><span><span className="block font-semibold">Fonte oficial aprovada</span><span className="text-muted-foreground">Órgão público ou entidade responsável pelo evento.</span></span></label>
                <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={form.data.auto_publish} onChange={e => form.setData('auto_publish', e.target.checked)} /><span><span className="block font-semibold">Publicar sem revisão</span><span className="text-muted-foreground">Só vale para fonte oficial, com dados completos e sem suspeita de duplicidade, e só se o servidor permitir ({autoPublishEnabled ? 'permitido agora' : 'desligado agora'}).</span>{error('auto_publish')}</span></label>
                <label className="text-sm font-semibold md:col-span-2">Configurações (JSON, para planilhas CSV)<textarea rows={5} className={`${field} font-mono text-xs`} value={form.data.settings} onChange={e => form.setData('settings', e.target.value)} placeholder={'{"columns": {"title": "EVENTO", "date": "DATA", "municipality": "MUNICÍPIO"}, "year": 2026}'} />{error('settings')}</label>
                <label className="text-sm font-semibold md:col-span-2">Termos de uso e restrições verificados<textarea rows={3} className={field} value={form.data.terms_note} onChange={e => form.setData('terms_note', e.target.value)} />{error('terms_note')}</label>
                <label className="text-sm font-semibold md:col-span-2">Observações<textarea rows={2} className={field} value={form.data.notes} onChange={e => form.setData('notes', e.target.value)} />{error('notes')}</label>
                <div className="flex flex-wrap gap-3 md:col-span-2"><button disabled={form.processing} className="admin-button">{form.processing ? 'Salvando…' : 'Salvar fonte'}</button>{source && <button type="button" className="admin-button-secondary" onClick={() => router.post(`/admin/agenda/fontes/${source.id}/simular`, {}, { preserveScroll: true })}>Simular leitura</button>}</div>
            </form>
            {lastImports.length > 0 && <section className="rounded-xl border bg-card p-5"><h2 className="font-serif text-xl font-bold">Últimas importações</h2><ul className="mt-2 space-y-1 text-sm">{lastImports.map(item => <li key={item.id}>{new Date(item.started_at).toLocaleString('pt-BR')} · {item.status}{item.dry_run ? ' (simulação)' : ''} · {item.found} lidos, {item.created} novos, {item.invalid} ignorados{item.error && ` · ${item.error}`}</li>)}</ul></section>}
        </div>
    </>;
}
