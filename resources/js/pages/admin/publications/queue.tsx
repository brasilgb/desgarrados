import { Head, Link, useForm } from '@inertiajs/react';
import { TriangleAlert } from 'lucide-react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';

type Item = { id: number; title: string; excerpt: string | null; category: string | null; minutes: number | null; batch: number | null; note: string; also: string[]; changed: boolean };
type Props = { auditedOn: string; current: string; tabs: { value: string; label: string; count: number }[]; batches: Record<string, string>; canApprove: boolean; items: Item[] };

export default function EditorialQueue({ auditedOn, current, tabs, batches, canApprove, items }: Props) {
    const form = useForm<{ ids: number[]; read: boolean }>({ ids: [], read: false });
    const groups = canApprove ? Object.entries(batches).map(([key, title]) => ({ key, title: `Lote ${key} · ${title}`, items: items.filter(item => String(item.batch) === key) })).filter(group => group.items.length > 0) : [{ key: 'todos', title: '', items }];
    const toggle = (ids: number[], on: boolean) => form.setData({ ids: on ? [...new Set([...form.data.ids, ...ids])] : form.data.ids.filter(id => !ids.includes(id)), read: false });

    function approve(event: FormEvent) {
        event.preventDefault();
        form.post('/admin/fila-editorial', { preserveScroll: true, onSuccess: () => form.reset() });
    }

    return <>
        <Head title="Fila editorial" />
        <form onSubmit={approve} className="space-y-6">
            <div><h1 className="font-serif text-3xl font-bold">Fila editorial</h1><p className="mt-2 max-w-3xl text-muted-foreground">Rascunhos lidos na auditoria de {new Date(`${auditedOn}T12:00:00`).toLocaleDateString('pt-BR')}. Nada é publicado sozinho: escolha os textos, leia e aprove.</p></div>
            <nav aria-label="Situação" className="flex flex-wrap gap-2">{tabs.map(tab => <Link key={tab.value} href={`/admin/fila-editorial?situacao=${tab.value}`} aria-current={tab.value === current ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-lg border px-4 text-sm ${tab.value === current ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-border bg-card hover:bg-accent'}`}>{tab.label} ({tab.count})</Link>)}</nav>
            {items.length === 0 && <p className="rounded-xl border border-border bg-card p-6">Nenhum rascunho nesta situação.</p>}
            {groups.map(group => {
                const open = group.items.filter(item => !item.changed).map(item => item.id);

                return <section key={group.key} aria-label={group.title || 'Rascunhos'} className="rounded-xl border border-border bg-card p-4">
                    {group.title && <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-xl font-bold">{group.title}</h2>{open.length > 0 && <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={open.every(id => form.data.ids.includes(id))} onChange={event => toggle(open, event.target.checked)} />Escolher o lote</label>}</div>}
                    <ul className="divide-y divide-border">{group.items.map(item => <li key={item.id} className="flex gap-3 py-3">
                        {canApprove && <input type="checkbox" aria-label={`Escolher ${item.title}`} className="mt-1 size-5 shrink-0" disabled={item.changed} checked={form.data.ids.includes(item.id)} onChange={event => toggle([item.id], event.target.checked)} />}
                        <div className="min-w-0"><Link href={`/admin/publications/${item.id}/edit`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{item.title}</Link>
                            <p className="text-xs text-muted-foreground">{[item.category, item.minutes && `${item.minutes} min de leitura`].filter(Boolean).join(' · ')}</p>
                            {item.excerpt && <p className="mt-1 text-sm">{item.excerpt}</p>}
                            {item.note && <p className="mt-1 text-sm text-muted-foreground"><strong>Auditoria:</strong> {item.note}</p>}
                            {item.also.length > 0 && <p className="mt-1 text-sm text-muted-foreground"><strong>Também:</strong> {item.also.join('; ')}</p>}
                            {item.changed && <p className="mt-1 flex items-center gap-2 text-sm font-semibold"><TriangleAlert aria-hidden="true" className="size-4" />Mudou depois da auditoria: releia e publique pelo editor.</p>}
                        </div>
                    </li>)}</ul>
                </section>;
            })}
            {canApprove && items.length > 0 && <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5" checked={form.data.read} onChange={event => form.setData('read', event.target.checked)} />Li os textos escolhidos e aprovo a publicação.</label>
                {(form.errors.ids || form.errors.read) && <p role="alert" className="text-sm font-semibold text-destructive">{form.errors.ids ?? form.errors.read}</p>}
                <Button type="submit" className="min-h-11" disabled={form.processing || form.data.ids.length === 0 || !form.data.read}>Publicar {form.data.ids.length} {form.data.ids.length === 1 ? 'texto' : 'textos'}</Button>
            </div>}
        </form>
    </>;
}
