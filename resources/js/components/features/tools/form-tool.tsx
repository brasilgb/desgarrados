import { Check, Copy, RotateCcw } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { formDefaults, formTools } from '@/lib/features/form-tools';
import { IncompleteInputError } from '@/lib/tools/numbers';
import type { WidgetProps } from '@/lib/features/widgets';

const fieldClass = 'mt-1 block h-11 w-full rounded-md border border-[#cfc4b2] bg-white px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bb623e]';

/** Generic form + live result for the calculators and converters. */
export default function FormTool({ slug }: WidgetProps) {
    const tool = formTools[slug];
    const id = useId();
    const [values, setValues] = useState(() => formDefaults(tool));
    const [copied, setCopied] = useState(false);
    const [copyError, setCopyError] = useState('');
    const result = useMemo(() => {
        const missing = tool.fields.some(field => !field.optional && field.type !== 'select' && !values[field.key]?.trim());
        if (missing) return { value: null, error: '', pending: 'Preencha os campos para ver o resultado.' };
        try { return { value: tool.compute(values, todayUtc()), error: '', pending: '' }; }
        catch (error) {
            if (error instanceof IncompleteInputError) return { value: null, error: '', pending: error.message };
            return { value: null, error: error instanceof Error ? error.message : 'Revise os valores informados.', pending: '' };
        }
    }, [tool, values]);

    const update = (key: string, value: string) => { setCopied(false); setValues(current => ({ ...current, [key]: value })); };

    async function copy() {
        if (!result.value) return;
        try {
            await navigator.clipboard.writeText([result.value.title, ...result.value.lines, result.value.note ?? ''].filter(Boolean).join('\n'));
            setCopied(true); setCopyError('');
        } catch { setCopyError('Não foi possível copiar neste navegador.'); }
    }

    return <div className="grid gap-6 md:grid-cols-[1fr_.95fr]">
        <form className="space-y-4" onSubmit={event => event.preventDefault()}>
            {tool.fields.map(field => <div key={field.key}>
                <label htmlFor={`${id}-${field.key}`} className="block text-sm font-semibold text-[#3c3a31]">{field.label}{field.unit && <span className="font-normal text-[#625f55]"> ({field.unit})</span>}</label>
                {field.type === 'select'
                    ? <select id={`${id}-${field.key}`} value={values[field.key]} onChange={event => update(field.key, event.target.value)} className={fieldClass}>{field.choices!.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select>
                    : <input id={`${id}-${field.key}`} type={field.type === 'number' ? 'text' : field.type} inputMode={field.type === 'number' ? 'decimal' : undefined} autoComplete="off" enterKeyHint="done" value={values[field.key]} onChange={event => update(field.key, event.target.value)} aria-describedby={field.hint ? `${id}-${field.key}-hint` : undefined} className={fieldClass} />}
                {field.hint && <p id={`${id}-${field.key}-hint`} className="mt-1 text-xs text-[#625f55]">{field.hint}</p>}
            </div>)}
            <button type="button" onClick={() => { setValues(formDefaults(tool)); setCopied(false); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#cfc4b2] bg-white px-4 text-sm font-semibold text-[#31453b] hover:border-[#31453b]"><RotateCcw aria-hidden="true" className="h-4 w-4" />Limpar valores</button>
        </form>
        <div aria-live="polite" aria-atomic="true" className="rounded-2xl bg-[#31453b] p-5 text-[#f5f0e6]">
            <p className="text-xs font-bold uppercase tracking-widest text-[#d4a476]">{tool.kind === 'conversion' ? 'Conversão' : 'Resultado'}</p>
            {result.pending ? <p className="mt-4 text-sm text-[#dbe0d8]">{result.pending}</p>
                : result.error ? <p role="alert" className="mt-4 rounded-lg bg-white/10 p-3 text-sm">{result.error}</p>
                : result.value && <>
                    <h3 className="mt-2 font-serif text-xl font-bold">{result.value.title}</h3>
                    <ul className="mt-4 space-y-2">{result.value.lines.map((line, index) => <li key={index} className={`break-words rounded-lg px-3 py-2 ${index === 0 ? 'bg-white/10 text-lg font-bold' : 'text-sm text-[#e7e9e2]'}`}>{line}</li>)}</ul>
                    {result.value.note && <p className="mt-4 text-xs leading-5 text-[#dbe0d8]">{result.value.note}</p>}
                    <button type="button" onClick={() => void copy()} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/40 px-4 text-sm font-semibold hover:bg-white/10">{copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}{copied ? 'Copiado' : 'Copiar resultado'}</button>
                    {copyError && <p className="mt-2 text-xs text-[#f1d6c1]">{copyError}</p>}
                </>}
        </div>
    </div>;
}

function todayUtc(): Date {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}
