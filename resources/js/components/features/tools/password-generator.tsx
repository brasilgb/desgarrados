import { Check, Copy, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { generatePassword, passwordEntropy, strengthLabel, type CharsetKey } from '@/lib/tools/password';

const SETS: { key: CharsetKey; label: string }[] = [
    { key: 'lower', label: 'Letras minúsculas (a–z)' },
    { key: 'upper', label: 'Letras maiúsculas (A–Z)' },
    { key: 'digits', label: 'Números (0–9)' },
    { key: 'symbols', label: 'Símbolos (!@#$…)' },
];

export default function PasswordGenerator() {
    const [length, setLength] = useState(16);
    const [sets, setSets] = useState<CharsetKey[]>(['lower', 'upper', 'digits', 'symbols']);
    const [avoidAmbiguous, setAvoidAmbiguous] = useState(true);
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const options = { length, sets, avoidAmbiguous };

    const regenerate = useCallback(() => {
        setCopied(false);
        try { setPassword(generatePassword({ length, sets, avoidAmbiguous })); setError(''); }
        catch (reason) { setPassword(''); setError(reason instanceof Error ? reason.message : 'Não foi possível gerar a senha.'); }
    }, [length, sets, avoidAmbiguous]);

    useEffect(regenerate, [regenerate]);

    async function copy() {
        try { await navigator.clipboard.writeText(password); setCopied(true); }
        catch { setError('Não foi possível copiar. Selecione a senha e copie manualmente.'); }
    }

    const bits = passwordEntropy(options);

    return <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
        <fieldset className="space-y-4">
            <legend className="sr-only">Opções da senha</legend>
            <label className="block text-sm font-semibold text-[#3c3a31]">Tamanho: {length} caracteres
                <input type="range" min={8} max={64} value={length} onChange={event => setLength(Number(event.target.value))} className="mt-2 block w-full accent-[#31453b]" />
            </label>
            {SETS.map(set => <label key={set.key} className="flex min-h-11 items-center gap-3 text-sm text-[#3c3a31]"><input type="checkbox" checked={sets.includes(set.key)} onChange={event => setSets(current => event.target.checked ? [...current, set.key] : current.filter(key => key !== set.key))} className="h-5 w-5 accent-[#31453b]" />{set.label}</label>)}
            <label className="flex min-h-11 items-center gap-3 text-sm text-[#3c3a31]"><input type="checkbox" checked={avoidAmbiguous} onChange={event => setAvoidAmbiguous(event.target.checked)} className="h-5 w-5 accent-[#31453b]" />Evitar caracteres parecidos (l, I, 1, O, 0)</label>
        </fieldset>
        <div className="rounded-2xl bg-[#31453b] p-5 text-[#f5f0e6]">
            <p className="text-xs font-bold uppercase tracking-widest text-[#d4a476]">Sua senha</p>
            {error ? <p role="alert" className="mt-4 rounded-lg bg-white/10 p-3 text-sm">{error}</p> : <>
                <output aria-label="Senha gerada" className="mt-3 block break-all rounded-lg bg-white/10 px-3 py-3 font-mono text-lg">{password}</output>
                <p className="mt-3 text-sm text-[#dbe0d8]">Força: <strong className="text-white">{strengthLabel(bits)}</strong> ({Math.round(bits)} bits de entropia)</p>
            </>}
            <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={regenerate} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#f5f0e6] px-4 text-sm font-semibold text-[#31453b]"><RefreshCw aria-hidden="true" className="h-4 w-4" />Gerar nova senha</button>
                <button type="button" disabled={!password} onClick={() => void copy()} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/40 px-4 text-sm font-semibold hover:bg-white/10 disabled:opacity-50">{copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}{copied ? 'Copiada' : 'Copiar'}</button>
            </div>
            <p role="status" className="sr-only">{copied ? 'Senha copiada' : ''}</p>
        </div>
    </div>;
}
