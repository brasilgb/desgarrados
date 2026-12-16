import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

type Props = { all?: string; categories: string[]; category: string; onCategory: (name: string) => void; query: string; onQuery: (value: string) => void; searchLabel: string; results: number };

/** Category buttons and search box of a catalogue. On phones the categories are one line that slides. */
export default function CategoryFilter({ all = 'Todas', categories, category, onCategory, query, onQuery, searchLabel, results }: Props) {
    return <div className="flex flex-col gap-3 lg:flex-row-reverse lg:items-center lg:justify-between">
        <label className="relative w-full shrink-0 lg:max-w-xs"><span className="sr-only">{searchLabel}</span><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-600" /><Input type="search" value={query} onChange={event => onQuery(event.target.value)} placeholder={searchLabel} className="h-11 rounded-full border-linha-forte bg-white pl-9" /></label>
        <div role="group" aria-label="Filtrar por categoria" className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">{[all, ...categories].map(name => <button type="button" key={name} aria-pressed={category === name} onClick={() => onCategory(name)} className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-[color,background-color,border-color,transform] duration-200 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota ${category === name ? 'border-mate bg-mate text-white' : 'border-linha-forte bg-white text-grafite hover:border-mate'}`}>{name}</button>)}</div>
        <p role="status" aria-live="polite" className="sr-only">{results} {results === 1 ? 'resultado' : 'resultados'}</p>
    </div>;
}
