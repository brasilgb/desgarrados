import { Hourglass } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Props = {
    deadline: number;
    offset: number;
    label: string;
    /** Whole length in milliseconds: with it, a bar shows how much is left. */
    total?: number;
    warnAt?: number;
    announce?: boolean;
    onWarn?: () => void;
};

/** Time left until a moment of the server. Only the last stretch is announced, once, to screen readers. */
export default function Countdown({ deadline, offset, label, total, warnAt = 15, announce = false, onWarn }: Props) {
    const left = () => Math.max(0, deadline - Date.now() - offset);
    const [ms, setMs] = useState(left);
    const warned = useRef(false);
    const warn = useRef(onWarn);
    warn.current = onWarn;

    useEffect(() => {
        const tick = () => {
            const now = left();
            setMs(now);
            if (now > 0 && now <= warnAt * 1000 && !warned.current) {
                warned.current = true;
                warn.current?.();
            }
        };
        tick();
        const id = setInterval(tick, 250);
        return () => clearInterval(id);
    }, [deadline, offset, warnAt]);

    const seconds = Math.ceil(ms / 1000);
    const hurry = seconds <= warnAt;
    return <span className={total ? 'flex w-full max-w-44' : 'inline-flex'}>
        <span className={`relative inline-flex items-center gap-1 overflow-hidden whitespace-nowrap rounded-md px-2 ${total ? 'w-full justify-center pb-1.5 pt-1' : 'py-0.5'} text-xs font-semibold normal-case tabular-nums tracking-normal ${hurry ? 'bg-[#f6d8c6] text-[#5e2410] motion-safe:animate-pulse' : 'bg-white/15'}`}>
            <Hourglass aria-hidden="true" className="h-3 w-3" /><span className="sr-only">{label}: </span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            {total && <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-1 origin-left motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-linear ${hurry ? 'bg-[#b4401c]' : 'bg-[#ecd2b4]'}`} style={{ transform: `scaleX(${Math.min(1, ms / total)})` }} />}
        </span>
        {announce && <span role="alert" className="sr-only">{hurry && seconds > 0 ? `${label}: restam menos de ${warnAt} segundos.` : ''}</span>}
    </span>;
}
