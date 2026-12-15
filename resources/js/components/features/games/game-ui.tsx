import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';

/** Score bar shared by the games: stats on the left, restart on the right (thumb reach on phones). */
export function GameBar({ stats, onRestart, restartLabel = 'Reiniciar' }: { stats: { label: string; value: ReactNode }[]; onRestart: () => void; restartLabel?: string }) {
    return <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap gap-2">{stats.map(item => <div key={item.label} className="rounded-full bg-[#e8dfcf] px-3 py-1.5 text-sm text-[#31453b]"><dt className="inline font-semibold">{item.label}: </dt><dd className="inline">{item.value}</dd></div>)}</dl>
        <button type="button" onClick={onRestart} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#cfc4b2] bg-white px-4 text-sm font-semibold text-[#31453b] hover:border-[#31453b]"><RotateCcw aria-hidden="true" className="h-4 w-4" />{restartLabel}</button>
    </div>;
}

/** Live status line read by screen readers: turn, hits, victory or defeat. */
export function GameStatus({ tone = 'info', className = '', children }: { tone?: 'info' | 'win' | 'lose'; className?: string; children: ReactNode }) {
    const colors = { info: 'bg-[#f3ede1] text-[#31453b]', win: 'bg-[#31453b] text-white', lose: 'bg-[#7e402b] text-white' };
    return <p role="status" aria-live="polite" className={`rounded-xl px-4 py-3 text-sm font-semibold ${colors[tone]} ${className}`}>{children}</p>;
}

export function ChoiceGroup<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
    return <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map(option => <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)} className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${value === option.value ? 'border-[#31453b] bg-[#31453b] text-white' : 'border-[#cfc4b2] bg-white text-[#31453b] hover:border-[#31453b]'}`}>{option.label}</button>)}
    </div>;
}
