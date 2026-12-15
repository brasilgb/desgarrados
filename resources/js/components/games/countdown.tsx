import { Hourglass } from 'lucide-react';
import { useEffect, useState } from 'react';

type Props = { deadline: number; offset: number; label: string; warnAt?: number; announce?: boolean };

/** Seconds left until a moment of the server. Only the last stretch is announced, once, to screen readers. */
export default function Countdown({ deadline, offset, label, warnAt = 15, announce = false }: Props) {
    const left = () => Math.max(0, Math.ceil((deadline - Date.now() - offset) / 1000));
    const [seconds, setSeconds] = useState(left);

    useEffect(() => {
        setSeconds(left());
        const id = setInterval(() => setSeconds(left()), 250);
        return () => clearInterval(id);
    }, [deadline, offset]);

    const hurry = seconds <= warnAt;
    return <>
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 tabular-nums ${hurry ? 'bg-[#f6d8c6] text-[#5e2410] motion-safe:animate-pulse' : 'bg-white/15'}`}>
            <Hourglass aria-hidden="true" className="h-3 w-3" /><span className="sr-only">{label}: </span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
        {announce && <span role="alert" className="sr-only">{hurry && seconds > 0 ? `${label}: restam menos de ${warnAt} segundos.` : ''}</span>}
    </>;
}
