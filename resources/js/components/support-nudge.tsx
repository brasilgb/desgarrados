import { Link, usePage } from '@inertiajs/react';
import { HandHeart } from 'lucide-react';

type Props = { support?: { available?: boolean } };

/** True when "Apoie o Desgarrados" is on (Pix configured and enabled in the panel). */
export function useSupportAvailable(): boolean {
    return Boolean(usePage<Props>().props.support?.available);
}

/** One quiet line at the end of a match. Never interrupts the game and is absent when support is off. */
export default function SupportNudge({ show, className = '' }: { show: boolean; className?: string }) {
    const available = useSupportAvailable();
    if (!show || !available) return null;

    return <p className={`flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-sm text-[#5c5a50] ${className}`}>
        <HandHeart aria-hidden="true" className="h-4 w-4 shrink-0 text-terracota-escura" />
        <span>Gostou de jogar? O Desgarrados é gratuito.</span>
        <Link href="/apoie" className="font-semibold text-terracota-escura underline underline-offset-2 hover:text-[#5e3420]">Ajude a mantê-lo no ar</Link>
    </p>;
}
