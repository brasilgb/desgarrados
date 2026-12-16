import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';

type Props = { id: string; eyebrow?: string; title: string; intro?: string; action?: { href: string; label: string }; dark?: boolean };

/** Title of a section, with an optional line of context and one link to the whole area. */
export default function SectionHeading({ id, eyebrow, title, intro, action, dark = false }: Props) {
    return <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
            {eyebrow && <p className={`text-xs font-bold uppercase tracking-[.18em] ${dark ? 'text-ouro' : 'text-terracota-escura'}`}>{eyebrow}</p>}
            <h2 id={id} className={`mt-1 font-serif text-2xl font-bold leading-tight md:text-3xl ${dark ? 'text-creme' : 'text-mate'}`}>{title}</h2>
            {intro && <p className={`mt-1.5 max-w-2xl text-sm leading-6 ${dark ? 'text-[#dbe0d8]' : 'text-[#5c5a50]'}`}>{intro}</p>}
        </div>
        {action && <Link href={action.href} className={`group inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4 ${dark ? 'text-ouro' : 'text-mate'}`}>{action.label}<ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" /></Link>}
    </div>;
}
