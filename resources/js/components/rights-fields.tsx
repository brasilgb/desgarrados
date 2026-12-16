export type RightsOptions = { types: Record<string, string>; statuses: Record<string, string>; required: Record<string, string[]> };
export type RightsData = { rights_type: string; rights_status: string; rights_author: string; rights_source: string; rights_source_url: string; rights_license: string; rights_evidence: string; rights_checked_at: string };

const fields: { name: keyof RightsData; label: string; type?: string; placeholder?: string; types: string[]; wide?: boolean }[] = [
    { name: 'rights_author', label: 'Nome do autor', types: ['contribution', 'public_domain', 'licensed', 'authorized'], placeholder: 'Com datas de nascimento e morte, se for domínio público' },
    { name: 'rights_source', label: 'Fonte original', types: ['public_domain', 'licensed', 'authorized'], placeholder: 'Livro, acervo, jornal ou site' },
    { name: 'rights_source_url', label: 'Endereço da fonte', type: 'url', types: ['public_domain', 'licensed', 'authorized'], placeholder: 'https://…' },
    { name: 'rights_license', label: 'Licença', types: ['licensed'], placeholder: 'CC0, CC BY 4.0 ou CC BY-SA 4.0' },
    { name: 'rights_evidence', label: 'Comprovação', types: ['contribution', 'public_domain', 'licensed', 'authorized'], wide: true, placeholder: 'Por que podemos publicar: data da morte do autor, e-mail de autorização, número da contribuição…' },
    { name: 'rights_checked_at', label: 'Data da verificação', type: 'date', types: ['contribution', 'public_domain', 'licensed', 'authorized'] },
];

export function rightsFrom(item: Partial<Record<keyof RightsData, string | null>> | null): RightsData {
    return Object.fromEntries((['rights_type', 'rights_status', 'rights_author', 'rights_source', 'rights_source_url', 'rights_license', 'rights_evidence', 'rights_checked_at'] as const).map(name => [name, item ? item[name] ?? '' : name === 'rights_type' ? 'own' : name === 'rights_status' ? 'approved' : ''])) as RightsData;
}

/** Copyright record. Own work asks for nothing beyond the choice itself. */
export default function RightsFields({ data, onChange, errors, options, field }: { data: RightsData; onChange: (values: Partial<RightsData>) => void; errors: Partial<Record<string, string>>; options: RightsOptions; field: string }) {
    const required = options.required[data.rights_type] ?? [];
    const own = data.rights_type === 'own';

    return <fieldset className="space-y-3 rounded-xl border border-border p-4 md:col-span-2">
        <legend className="px-1 text-sm font-semibold">Direitos autorais</legend>
        <p className="text-xs text-muted-foreground">Obra de terceiro só vai ao ar com origem e autorização comprovadas. Estar na internet, ou citar o autor, não basta.</p>
        <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Tipo de autoria
                <select className={field} value={data.rights_type} onChange={event => onChange({ rights_type: event.target.value, rights_status: event.target.value === 'own' ? 'approved' : 'pending' })}>
                    {!data.rights_type && <option value="">Ainda não revisada</option>}
                    {Object.entries(options.types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {errors.rights_type && <small className="block text-destructive">{errors.rights_type}</small>}
            </label>
            {(!own || data.rights_status !== 'approved') && <label className="text-sm font-semibold">Situação da revisão
                <select className={field} value={data.rights_status} onChange={event => onChange({ rights_status: event.target.value })}>
                    {!data.rights_status && <option value="">Ainda não revisada</option>}
                    {Object.entries(options.statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {errors.rights_status && <small className="block text-destructive">{errors.rights_status}</small>}
            </label>}
            {fields.filter(item => item.types.includes(data.rights_type) || (data.rights_status === 'withdrawn' && item.name === 'rights_evidence')).map(item => <label key={item.name} className={`text-sm font-semibold ${item.wide ? 'sm:col-span-2' : ''}`}>
                {item.label}{required.includes(item.name) && <span className="font-normal text-muted-foreground"> (necessário para publicar)</span>}
                {item.wide
                    ? <textarea className={field} rows={2} maxLength={2000} value={data[item.name]} placeholder={item.placeholder} onChange={event => onChange({ [item.name]: event.target.value })} />
                    : <input className={field} type={item.type ?? 'text'} value={data[item.name]} placeholder={item.placeholder} onChange={event => onChange({ [item.name]: event.target.value })} />}
                {errors[item.name] && <small className="block text-destructive">{errors[item.name]}</small>}
            </label>)}
        </div>
    </fieldset>;
}
