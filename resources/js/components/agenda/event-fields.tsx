import { useEffect, useState } from 'react';

export type EventData = {
    name: string; municipality_code: string; municipality: string; state: string; category: string; starts_on: string; starts_at_time: string; ends_on: string; ends_at_time: string;
    venue: string; address: string; organizer: string; description: string; admission: string; additional_url: string;
};
export type StateOption = { code: string; name: string };

export const emptyEvent: EventData = { name: '', municipality_code: '', municipality: '', state: 'RS', category: '', starts_on: '', starts_at_time: '', ends_on: '', ends_at_time: '', venue: '', address: '', organizer: '', description: '', admission: '', additional_url: '' };
export const eventFieldLabels: Record<string, string> = { name: 'Nome', municipality: 'Município', municipality_code: 'Código IBGE', state: 'UF', category: 'Categoria', starts_on: 'Data de início', starts_at_time: 'Horário de início', ends_on: 'Data de fim', ends_at_time: 'Horário de fim', venue: 'Local', address: 'Endereço', organizer: 'Organização', description: 'Descrição', admission: 'Entrada', additional_url: 'Link oficial', event_status: 'Situação' };

export const toEventData = (values: Record<string, unknown>): EventData => Object.fromEntries(Object.keys(emptyEvent).map(key => [key, values[key] === null || values[key] === undefined ? '' : String(values[key])])) as EventData;
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

/** One value as a person reads it, for previews and comparisons. */
export function eventFieldText(field: string, value: unknown): string {
    if (value === null || value === undefined || value === '') return field === 'admission' ? 'Não informada' : 'Não informado';
    if (field === 'starts_on' || field === 'ends_on') return new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR');
    if (field === 'admission') return value === 'free' ? 'Gratuita' : 'Paga';
    if (field === 'event_status') return ({ scheduled: 'Confirmado', rescheduled: 'Remarcado', postponed: 'Adiado', cancelled: 'Cancelado' } as Record<string, string>)[String(value)] ?? String(value);
    return String(value);
}

type Props = {
    data: EventData; onChange: (values: Partial<EventData>) => void; errors: Record<string, string | undefined>; categories: string[]; states: StateOption[];
    inputClass: string; labelClass: string; errorClass: string; hintClass: string; minDate?: string; venueRequired?: boolean;
};

/** The public fields of an event: the same for who sends it and for the editor who checks it. */
export default function EventFields({ data, onChange, errors, categories, states, inputClass, labelClass, errorClass, hintClass, minDate, venueRequired = true }: Props) {
    const [cities, setCities] = useState<{ code: string; name: string }[]>([]);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const abort = new AbortController();
        setFailed(false);
        fetch(`/localidades/municipios?state=${encodeURIComponent(data.state)}`, { headers: { Accept: 'application/json' }, signal: abort.signal })
            .then(response => (response.ok ? response.json() : Promise.reject(new Error('municipios'))))
            .then((catalog: { municipalities: { code: string; name: string }[] }) => setCities(catalog.municipalities))
            .catch(() => { if (!abort.signal.aborted) setFailed(true); });
        return () => abort.abort();
    }, [data.state, attempt]);

    const describe = (key: string, hint = false) => [errors[key] ? `event-${key}-error` : '', hint ? `event-${key}-hint` : ''].filter(Boolean).join(' ') || undefined;
    const attributes = (key: string, hint = false) => ({ id: `event-${key}`, 'aria-invalid': Boolean(errors[key]), 'aria-describedby': describe(key, hint), className: inputClass });
    const error = (key: string) => errors[key] && <small id={`event-${key}-error`} className={errorClass}>{errors[key]}</small>;
    const required = <span aria-hidden="true"> *</span>;
    const text = (key: keyof EventData, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => <label className={labelClass}>{label}{extra.required && required}<input {...attributes(key, Boolean(hint))} value={data[key]} onChange={event => onChange({ [key]: event.target.value })} {...extra} />{hint && <small id={`event-${key}-hint`} className={hintClass}>{hint}</small>}{error(key)}</label>;
    const listed = cities.some(city => city.code === data.municipality_code);

    return <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">{text('name', 'Nome do evento', { required: true, minLength: 4, maxLength: 180 })}</div>
        <label className={labelClass}>Estado{required}<select id="event-state" required className={inputClass} value={data.state} onChange={event => { setCities([]); onChange({ state: event.target.value, municipality_code: '', municipality: '' }); }}>{states.map(state => <option key={state.code} value={state.code}>{state.name}</option>)}</select></label>
        <label className={labelClass}>Município{required}<select required {...attributes('municipality_code')} value={data.municipality_code} onChange={event => onChange({ municipality_code: event.target.value, municipality: cities.find(city => city.code === event.target.value)?.name ?? '' })}>
            <option value="">{cities.length === 0 && !failed ? 'Carregando…' : 'Escolha o município'}</option>
            {data.municipality_code && !listed && <option value={data.municipality_code}>{data.municipality}</option>}
            {cities.map(city => <option key={city.code} value={city.code}>{city.name}</option>)}
        </select>{failed && <small role="alert" className={errorClass}>Não deu para carregar os municípios. <button type="button" className="underline" onClick={() => setAttempt(value => value + 1)}>Tentar de novo</button></small>}{error('municipality_code')}</label>
        <label className={labelClass}>Categoria{required}<select required {...attributes('category')} value={data.category} onChange={event => onChange({ category: event.target.value })}><option value="">Escolha a categoria</option>{categories.map(item => <option key={item}>{item}</option>)}</select>{error('category')}</label>
        {text('venue', 'Local', { required: venueRequired, maxLength: 255, placeholder: 'Parque, CTG, praça…' })}
        <div className="sm:col-span-2">{text('address', 'Endereço', { maxLength: 255, placeholder: 'Rua, número, bairro' }, 'Opcional. Endereço público do local do evento.')}</div>
        {text('starts_on', 'Data de início', { type: 'date', required: true, min: minDate })}
        {text('starts_at_time', 'Horário de início', { type: 'time' }, 'Opcional. Deixe em branco se não souber.')}
        {text('ends_on', 'Data de fim', { type: 'date', min: data.starts_on || minDate }, 'Opcional. Em branco, o evento dura um dia.')}
        {text('ends_at_time', 'Horário de fim', { type: 'time' }, 'Opcional.')}
        {text('organizer', 'Organização', { maxLength: 180 }, 'Opcional. Aparece na agenda.')}
        <label className={labelClass}>Entrada<select {...attributes('admission')} value={data.admission} onChange={event => onChange({ admission: event.target.value })}><option value="">Não informar</option><option value="free">Gratuita</option><option value="paid">Paga</option></select>{error('admission')}</label>
        <div className="sm:col-span-2">{text('additional_url', 'Link oficial', { type: 'url', maxLength: 2048, placeholder: 'https://' }, 'Opcional. Site ou página do evento.')}</div>
        <label className={`${labelClass} sm:col-span-2`}>Descrição curta<textarea {...attributes('description', true)} rows={4} maxLength={1000} value={data.description} onChange={event => onChange({ description: event.target.value })} /><small id="event-description-hint" className={hintClass}>Opcional, só texto, até 1.000 caracteres. Não inclua telefone ou e-mail de pessoas: este campo é público.</small>{error('description')}</label>
    </div>;
}
