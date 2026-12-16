import { eventFieldLabels, eventFieldText } from '@/components/agenda/event-fields';

export type DuplicateReasons = { reasons: string[]; differences: Record<string, [unknown, unknown]> };

/** Why two events may be the same, and what differs between them. The decision is always of the editor. */
export default function DuplicateComparison({ reasons, differences, mine, theirs }: DuplicateReasons & { mine: string; theirs: string }) {
    const fields = Object.entries(differences);

    return <div className="mt-1 text-xs">
        <p><strong>Motivos:</strong> {[...reasons, 'mesmo município', 'datas que se cruzam'].join(', ')}</p>
        {fields.length > 0
            ? <table className="mt-1 w-full table-fixed text-left"><thead><tr><th scope="col" className="w-24 pr-2">Diferença</th><th scope="col" className="pr-2">{mine}</th><th scope="col">{theirs}</th></tr></thead><tbody>{fields.map(([field, [one, other]]) => <tr key={field} className="align-top"><th scope="row" className="pr-2 font-semibold">{eventFieldLabels[field] ?? field}</th><td className="break-words pr-2">{eventFieldText(field, one)}</td><td className="break-words">{eventFieldText(field, other)}</td></tr>)}</tbody></table>
            : <p>Nenhuma diferença nos dados comparados.</p>}
    </div>;
}
