import { useId } from 'react';
import InputError from '@/components/input-error';

/** Nobody enters without accepting the version of the rules that is on the screen. */
export default function RulesCheck({ checked, onChange, version, href, error }: { checked: boolean; onChange: (checked: boolean) => void; version: number; href: string; error?: string }) {
    const id = useId();
    return <div>
        <div className={`flex items-start gap-3 rounded-xl border-2 bg-white p-3 ${error ? 'border-[#bb623e]' : 'border-[#e2d9c9]'}`}>
            <input id={id} type="checkbox" required checked={checked} aria-describedby={`${id}-text`} aria-invalid={error ? true : undefined} onChange={event => onChange(event.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[#31453b]" />
            <div className="min-w-0 flex-1">
                <label htmlFor={id} className="block cursor-pointer font-semibold text-[#31453b]">Li e aceito o regulamento (versão {version})</label>
                <p id={`${id}-text`} className="text-sm leading-5 text-[#5c5a50]">O seu apelido e os seus resultados neste campeonato ficam na página pública dele. <a href={href} className="font-semibold text-[#31453b] underline underline-offset-4">Ler o regulamento</a></p>
            </div>
        </div>
        <InputError message={error} className="mt-1" />
    </div>;
}
