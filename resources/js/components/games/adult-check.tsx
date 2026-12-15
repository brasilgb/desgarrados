import { useId } from 'react';
import InputError from '@/components/input-error';

/** The declaration of age of the online tables. Accounts see it once; guests, at every table. */
export default function AdultCheck({ checked, onChange, error }: { checked: boolean; onChange: (checked: boolean) => void; error?: string }) {
    const id = useId();
    return <div>
        <div className={`flex items-start gap-3 rounded-xl border-2 bg-white p-3 ${error ? 'border-[#bb623e]' : 'border-[#e2d9c9]'}`}>
            <input id={id} type="checkbox" required checked={checked} aria-describedby={`${id}-text`} aria-invalid={error ? true : undefined} onChange={event => onChange(event.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[#31453b]" />
            <div className="min-w-0 flex-1">
                <label htmlFor={id} className="block cursor-pointer font-semibold text-[#31453b]">Declaro que tenho 18 anos ou mais</label>
                <p id={`${id}-text`} className="text-sm leading-5 text-[#5c5a50]">As mesas com outras pessoas são só para adultos. O jogo contra o computador é livre.</p>
            </div>
        </div>
        <InputError message={error} className="mt-1" />
    </div>;
}
