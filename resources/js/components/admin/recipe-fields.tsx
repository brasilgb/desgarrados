import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

export type RecipeIngredientForm = { group: string | null; quantity: number | string | null; unit: string | null; name: string; note: string | null; scalable: boolean };
export type RecipeForm = {
    prep_minutes: number | string | null; cook_minutes: number | string | null; total_minutes: number | string | null;
    yield_quantity: number | string | null; yield_unit: string | null; difficulty: string | null; alcoholic: boolean;
    ingredients: RecipeIngredientForm[]; steps: string[]; tips: string[]; variations: string[];
};

export const emptyRecipe = (): RecipeForm => ({
    prep_minutes: '', cook_minutes: '', total_minutes: '', yield_quantity: '', yield_unit: 'porções', difficulty: '', alcoholic: false,
    ingredients: [{ group: '', quantity: '', unit: '', name: '', note: '', scalable: true }], steps: [''], tips: [], variations: [],
});

const move = <T,>(list: T[], from: number, to: number): T[] => {
    if (to < 0 || to >= list.length) return list;
    const copy = [...list];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);

    return copy;
};

type Props = { value: RecipeForm; onChange: (value: RecipeForm) => void; errors: Record<string, string>; difficulties: Record<string, string>; field: string };

/** The part of a recipe the publication form does not have: times, yield, ingredients and steps, in order. */
export default function RecipeFields({ value, onChange, errors, difficulties, field }: Props) {
    const set = (patch: Partial<RecipeForm>) => onChange({ ...value, ...patch });
    const error = (key: string) => errors[`recipe.${key}`] && <small className="text-destructive">{errors[`recipe.${key}`]}</small>;
    const small = 'inline-flex size-9 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40';
    const setIngredient = (index: number, patch: Partial<RecipeIngredientForm>) => set({ ingredients: value.ingredients.map((item, i) => (i === index ? { ...item, ...patch } : item)) });

    return <section aria-labelledby="recipe-fields-title" className="space-y-5 rounded-xl border border-border bg-card p-5">
        <div><h2 id="recipe-fields-title" className="font-serif text-xl font-bold">Receita</h2><p className="text-sm text-muted-foreground">O texto acima é a história e o contexto do prato. Aqui ficam os dados que o leitor usa na cozinha. Informe só os tempos que você conferiu.</p></div>
        <div className="grid gap-4 sm:grid-cols-3">
            {(['prep_minutes', 'cook_minutes', 'total_minutes'] as const).map(key => <label key={key} className="text-sm font-semibold">{{ prep_minutes: 'Preparo (min)', cook_minutes: 'Cozimento (min)', total_minutes: 'Tempo total (min)' }[key]}<input type="number" min={0} className={field} value={value[key] ?? ''} onChange={event => set({ [key]: event.target.value })} />{key === 'total_minutes' && <span className="mt-1 block font-normal text-muted-foreground">Inclua descanso e molho. Vazio: preparo + cozimento.</span>}{error(key)}</label>)}
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
            <label className="text-sm font-semibold">Rendimento<input type="number" min={0.25} step="0.25" className={field} value={value.yield_quantity ?? ''} onChange={event => set({ yield_quantity: event.target.value })} />{error('yield_quantity')}</label>
            <label className="text-sm font-semibold">Unidade<input className={field} value={value.yield_unit ?? ''} onChange={event => set({ yield_unit: event.target.value })} placeholder="porções" />{error('yield_unit')}</label>
            <label className="text-sm font-semibold">Dificuldade<select className={field} value={value.difficulty ?? ''} onChange={event => set({ difficulty: event.target.value })}><option value="">Não informada</option>{Object.entries(difficulties).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>{error('difficulty')}</label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold"><input type="checkbox" checked={value.alcoholic} onChange={event => set({ alcoholic: event.target.checked })} />Contém álcool</label>
        </div>

        <fieldset className="space-y-3"><legend className="text-sm font-semibold">Ingredientes, na ordem de uso</legend>
            <p className="text-xs text-muted-foreground">Deixe a quantidade vazia para “a gosto” ou “quanto baste” (escreva isso na observação). Desmarque “ajusta” quando a quantidade não deve mudar com o rendimento.</p>
            {error('ingredients')}
            {value.ingredients.map((item, index) => <div key={index} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-[7rem_5rem_6rem_1fr_10rem_auto_auto]">
                <label className="text-xs font-semibold">Grupo<input className={field} value={item.group ?? ''} onChange={event => setIngredient(index, { group: event.target.value })} placeholder="Massa" /></label>
                <label className="text-xs font-semibold">Qtd.<input type="number" min={0} step="any" className={field} value={item.quantity ?? ''} onChange={event => setIngredient(index, { quantity: event.target.value })} /></label>
                <label className="text-xs font-semibold">Unidade<input className={field} value={item.unit ?? ''} onChange={event => setIngredient(index, { unit: event.target.value })} placeholder="xícara" /></label>
                <label className="text-xs font-semibold">Ingrediente<input className={field} value={item.name} onChange={event => setIngredient(index, { name: event.target.value })} required />{errors[`recipe.ingredients.${index}.name`] && <small className="text-destructive">{errors[`recipe.ingredients.${index}.name`]}</small>}</label>
                <label className="text-xs font-semibold">Observação<input className={field} value={item.note ?? ''} onChange={event => setIngredient(index, { note: event.target.value })} placeholder="a gosto" /></label>
                <label className="flex items-center gap-1 self-end pb-2 text-xs font-semibold"><input type="checkbox" checked={item.scalable} onChange={event => setIngredient(index, { scalable: event.target.checked })} />ajusta</label>
                <div className="flex items-end gap-1"><button type="button" className={small} aria-label={`Subir ${item.name || 'ingrediente'}`} disabled={index === 0} onClick={() => set({ ingredients: move(value.ingredients, index, index - 1) })}><ArrowUp className="size-4" /></button><button type="button" className={small} aria-label={`Descer ${item.name || 'ingrediente'}`} disabled={index === value.ingredients.length - 1} onClick={() => set({ ingredients: move(value.ingredients, index, index + 1) })}><ArrowDown className="size-4" /></button><button type="button" className={small} aria-label={`Remover ${item.name || 'ingrediente'}`} onClick={() => set({ ingredients: value.ingredients.filter((_, i) => i !== index) })}><Trash2 className="size-4 text-destructive" /></button></div>
            </div>)}
            <button type="button" className="admin-button-secondary inline-flex items-center gap-2" onClick={() => set({ ingredients: [...value.ingredients, { group: value.ingredients.at(-1)?.group ?? '', quantity: '', unit: '', name: '', note: '', scalable: true }] })}><Plus className="size-4" />Adicionar ingrediente</button>
        </fieldset>

        <fieldset className="space-y-3"><legend className="text-sm font-semibold">Modo de preparo, passo a passo</legend>
            {error('steps')}
            {value.steps.map((text, index) => <div key={index} className="flex gap-2"><span className="mt-2 w-6 shrink-0 text-right font-semibold">{index + 1}.</span><label className="sr-only" htmlFor={`step-${index}`}>Passo {index + 1}</label><textarea id={`step-${index}`} rows={2} className={`${field} mt-0 flex-1`} value={text} onChange={event => set({ steps: value.steps.map((step, i) => (i === index ? event.target.value : step)) })} />
                <div className="flex flex-col gap-1"><button type="button" className={small} aria-label={`Subir o passo ${index + 1}`} disabled={index === 0} onClick={() => set({ steps: move(value.steps, index, index - 1) })}><ArrowUp className="size-4" /></button><button type="button" className={small} aria-label={`Descer o passo ${index + 1}`} disabled={index === value.steps.length - 1} onClick={() => set({ steps: move(value.steps, index, index + 1) })}><ArrowDown className="size-4" /></button><button type="button" className={small} aria-label={`Remover o passo ${index + 1}`} onClick={() => set({ steps: value.steps.filter((_, i) => i !== index) })}><Trash2 className="size-4 text-destructive" /></button></div></div>)}
            <button type="button" className="admin-button-secondary inline-flex items-center gap-2" onClick={() => set({ steps: [...value.steps, ''] })}><Plus className="size-4" />Adicionar passo</button>
        </fieldset>

        <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-semibold">Dicas (uma por linha)<textarea rows={4} className={field} value={value.tips.join('\n')} onChange={event => set({ tips: event.target.value.split('\n') })} /></label>
            <label className="text-sm font-semibold">Variações (uma por linha)<textarea rows={4} className={field} value={value.variations.join('\n')} onChange={event => set({ variations: event.target.value.split('\n') })} /></label>
        </div>
    </section>;
}
