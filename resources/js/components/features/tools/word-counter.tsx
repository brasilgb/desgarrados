import { useDeferredValue, useMemo, useState } from 'react';
import { textStats } from '@/lib/tools/calculators';
import { formatNumber } from '@/lib/tools/numbers';

export default function WordCounter() {
    const [text, setText] = useState('');
    const deferred = useDeferredValue(text);
    const stats = useMemo(() => textStats(deferred), [deferred]);
    const minutes = stats.readingMinutes;
    const items = [
        ['Palavras', formatNumber(stats.words, 0)],
        ['Caracteres', formatNumber(stats.characters, 0)],
        ['Sem espaços', formatNumber(stats.charactersNoSpaces, 0)],
        ['Frases', formatNumber(stats.sentences, 0)],
        ['Parágrafos', formatNumber(stats.paragraphs, 0)],
        ['Leitura', stats.words === 0 ? '0 min' : minutes < 1 ? 'menos de 1 min' : `${formatNumber(Math.ceil(minutes), 0)} min`],
    ];

    return <div className="grid gap-5">
        <label className="block text-sm font-semibold text-[#3c3a31]">Seu texto
            <textarea value={text} onChange={event => setText(event.target.value)} rows={9} spellCheck className="mt-1 block w-full rounded-md border border-[#cfc4b2] bg-white p-3 text-base leading-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bb623e]" />
        </label>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {items.map(([label, value]) => <div key={label} className="rounded-xl bg-[#31453b] px-4 py-3 text-[#f5f0e6]"><dt className="text-xs font-semibold uppercase tracking-wider text-[#d4a476]">{label}</dt><dd className="mt-1 text-xl font-bold">{value}</dd></div>)}
        </dl>
        {text && <button type="button" onClick={() => setText('')} className="justify-self-start text-sm font-semibold text-[#31453b] underline">Apagar texto</button>}
    </div>;
}
