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
            <textarea value={text} onChange={event => setText(event.target.value)} rows={9} spellCheck className="mt-1 block w-full rounded-md border border-linha-forte bg-white p-3 text-base leading-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracota" />
        </label>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {items.map(([label, value]) => <div key={label} className="rounded-xl bg-mate px-4 py-3 text-creme"><dt className="text-xs font-semibold uppercase tracking-wider text-ouro">{label}</dt><dd className="mt-1 text-xl font-bold">{value}</dd></div>)}
        </dl>
        {text && <button type="button" onClick={() => setText('')} className="justify-self-start text-sm font-semibold text-mate underline">Apagar texto</button>}
    </div>;
}
