import { Head, Link, router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import AdminPagination from '@/components/admin-pagination';
import RightsFields, { rightsFrom, type RightsData, type RightsOptions } from '@/components/rights-fields';

type MediaItem = Partial<Record<keyof RightsData, string | null>> & { id: number; path: string; preview_url: string; original_name: string; alt_text: string | null; credit: string | null; ai_generated?: boolean; mime_type: string; size: number; width: number | null; height: number | null; used_in_count: number; is_public: boolean; source_submission: { id: number; title: string } | null };
type PaginationLink = { url: string | null; label: string; active: boolean };
type Props = { media: { data: MediaItem[]; links: PaginationLink[]; total: number }; filters: { q?: string; type?: string; rights?: string }; rightsOptions: RightsOptions };
const sizeLabel = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const field = 'mt-1 w-full rounded-lg border border-input bg-card px-3 py-2';

/** Pictures made by artificial intelligence are published only as illustrations, and the reader is told so. */
function aiCheckbox(checked: boolean, onChange: (value: boolean) => void) {
    return <label className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm md:col-span-2"><input type="checkbox" className="mt-1" checked={checked} onChange={event => onChange(event.target.checked)} /><span><span className="block font-semibold">Ilustração gerada por inteligência artificial</span><span className="block text-muted-foreground">O portal mostra “Ilustração gerada por IA, meramente ilustrativa” junto da imagem. Nunca use para retratar pessoas, lugares ou fatos reais.</span></span></label>;
}

function RightsEditor({ item, options, onClose }: { item: MediaItem; options: RightsOptions; onClose: () => void }) {
    const form = useForm({ ...rightsFrom(item), ai_generated: Boolean(item.ai_generated) });
    function submit(event: FormEvent) {
        event.preventDefault();
        form.put(`/admin/media/${item.id}`, { preserveScroll: true, onSuccess: onClose });
    }

    return <form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="font-serif text-xl font-bold">Registro autoral de “{item.original_name}”</h2>
        <RightsFields data={form.data} onChange={values => form.setData(data => ({ ...data, ...values }))} errors={form.errors} options={options} field={field} />
        {aiCheckbox(form.data.ai_generated, value => form.setData('ai_generated', value))}
        <div className="flex gap-3"><button disabled={form.processing} className="admin-button">Salvar registro</button><button type="button" onClick={onClose} className="admin-button-secondary">Cancelar</button></div>
    </form>;
}

export default function MediaPage({ media, filters, rightsOptions }: Props) {
    const form = useForm<{ file: File | null; alt_text: string; credit: string; ai_generated: boolean } & RightsData>({ file: null, alt_text: '', credit: '', ai_generated: false, ...rightsFrom(null) });
    const [editing, setEditing] = useState<MediaItem | null>(null);
    function submit(event: FormEvent) {
        event.preventDefault();
        form.post('/admin/media', { forceFormData: true, onSuccess: () => form.reset() });
    }

    return <>
        <Head title="Biblioteca de mídia" />
        <div className="space-y-6">
            <div><p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Acervo editorial</p><h1 className="mt-1 font-serif text-3xl font-bold">Imagens e arquivos</h1><p className="mt-2 text-muted-foreground">Envie imagens e PDFs; arquivos usados em publicações ficam protegidos contra exclusão.</p></div>
            <form onSubmit={submit} className="grid gap-4 rounded-xl border bg-card p-5 md:grid-cols-2">
                <label className="text-sm font-semibold">Arquivo (JPG, PNG, WebP, GIF ou PDF · até 5 MB)<input className="mt-2 block w-full text-sm" type="file" accept=".jpg,.jpeg,.png,.webp,.gif,.pdf" onChange={event => form.setData('file', event.target.files?.[0] ?? null)} required />{form.errors.file && <span className="mt-1 block text-destructive">{form.errors.file}</span>}</label>
                <label className="text-sm font-semibold">Texto alternativo<input className="mt-2 w-full rounded-lg border-input" value={form.data.alt_text} onChange={event => form.setData('alt_text', event.target.value)} maxLength={180} placeholder="Descreva a imagem para leitores de tela" />{form.errors.alt_text && <span className="mt-1 block text-destructive">{form.errors.alt_text}</span>}</label>
                <label className="text-sm font-semibold">Crédito<input className="mt-2 w-full rounded-lg border-input" value={form.data.credit} onChange={event => form.setData('credit', event.target.value)} maxLength={180} placeholder="Autoria ou origem do arquivo" />{form.errors.credit && <span className="mt-1 block text-destructive">{form.errors.credit}</span>}</label>
                <RightsFields data={form.data} onChange={values => form.setData(data => ({ ...data, ...values }))} errors={form.errors} options={rightsOptions} field={field} />
                {aiCheckbox(form.data.ai_generated, value => form.setData('ai_generated', value))}
                <div className="flex items-end"><button disabled={form.processing} className="admin-button">{form.processing ? 'Enviando…' : 'Enviar arquivo'}</button></div>
            </form>
            <form method="get" action="/admin/media" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_12rem_12rem_auto_auto]">
                <label className="sr-only" htmlFor="media-search">Buscar arquivo, texto alternativo ou crédito</label><input id="media-search" name="q" defaultValue={filters.q} placeholder="Nome, descrição ou crédito" className="rounded-lg border px-3 py-2" />
                <label className="sr-only" htmlFor="media-type">Filtrar por tipo</label><select id="media-type" name="type" defaultValue={filters.type ?? ''} className="rounded-lg border px-3 py-2"><option value="">Todos os tipos</option><option value="image">Imagens</option><option value="document">Documentos</option></select>
                <label className="sr-only" htmlFor="media-rights">Filtrar por situação autoral</label><select id="media-rights" name="rights" defaultValue={filters.rights ?? ''} className="rounded-lg border px-3 py-2"><option value="">Toda situação autoral</option><option value="unreviewed">Ainda não revisada</option>{Object.entries(rightsOptions.statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                <button className="admin-button">Buscar</button><Link href="/admin/media" className="admin-button-secondary">Limpar</Link>
            </form>
            <p className="text-sm text-muted-foreground">{media.total} arquivo(s)</p>
            {editing && <RightsEditor key={editing.id} item={editing} options={rightsOptions} onClose={() => setEditing(null)} />}
            {media.data.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{media.data.map(item => {
                const isImage = item.mime_type.startsWith('image/');
                return <article key={item.id} className="overflow-hidden rounded-xl border bg-card">
                    {isImage ? <img src={item.preview_url} alt={item.alt_text || item.original_name} className="aspect-[4/3] w-full bg-muted object-cover" /> : <a href={item.preview_url} target="_blank" rel="noreferrer" className="flex aspect-[4/3] items-center justify-center bg-muted p-6 text-center font-semibold text-primary underline">Abrir documento PDF ↗</a>}
                    <div className="space-y-1 p-4"><p className="truncate text-sm font-semibold" title={item.original_name}>{item.original_name}</p><p className="text-xs text-muted-foreground">{item.mime_type} · {sizeLabel(item.size)}{item.width && item.height ? ` · ${item.width} × ${item.height} px` : ''}</p>{!item.is_public && <p className="text-xs font-semibold text-secondary-foreground">Arquivo preservado no acervo privado · não acessível ao público</p>}<p className="text-xs text-muted-foreground">Alternativo: {item.alt_text || 'não informado'}</p><p className="text-xs text-muted-foreground">Crédito: {item.credit || 'não informado'}</p>{item.ai_generated && <p className="text-xs font-semibold">Ilustração gerada por IA · o portal avisa o leitor</p>}<p className="text-xs text-muted-foreground">Direitos: {item.rights_type ? rightsOptions.types[item.rights_type] : 'tipo não informado'} · {item.rights_status ? rightsOptions.statuses[item.rights_status] : 'ainda não revisada'} <button type="button" onClick={() => { setEditing(item); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="font-semibold underline">Editar registro</button></p>{item.source_submission && <p className="text-xs text-muted-foreground">Contribuição: <Link className="font-semibold underline" href={`/admin/submissions/${item.source_submission.id}`}>{item.source_submission.title} · ver autorizações</Link></p>}<p className="text-xs font-medium text-muted-foreground">{item.used_in_count ? `Usado em ${item.used_in_count} conteúdo(s)` : 'Ainda não utilizado'}</p><button type="button" disabled={item.used_in_count > 0} onClick={() => { if (confirm(`Excluir “${item.original_name}”?`)) router.delete(`/admin/media/${item.id}`); }} className="mt-2 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive disabled:cursor-not-allowed disabled:opacity-40" title={item.used_in_count ? 'Remova as referências antes de excluir' : undefined}>{item.used_in_count ? 'Arquivo em uso' : 'Excluir arquivo'}</button></div>
                </article>;
            })}</div> : <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">Nenhum arquivo corresponde a essa busca.</div>}
            <AdminPagination links={media.links} label="Paginação da biblioteca" />
        </div>
    </>;
}
