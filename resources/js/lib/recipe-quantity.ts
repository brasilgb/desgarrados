/** Quantities of a recipe, scaled to the number of portions chosen and written the way a cook reads them. */

export type Ingredient = { id: number; group: string | null; quantity: number | null; unit: string | null; name: string; note: string | null; scalable: boolean };

const fractions: [number, string][] = [[0.25, '¼'], [0.33, '⅓'], [0.5, '½'], [0.67, '⅔'], [0.75, '¾']];
const plurals: Record<string, string> = {
    xícara: 'xícaras', 'colher de sopa': 'colheres de sopa', 'colher de chá': 'colheres de chá', 'colher de café': 'colheres de café',
    unidade: 'unidades', dente: 'dentes', pitada: 'pitadas', maço: 'maços', folha: 'folhas', copo: 'copos', lata: 'latas', pacote: 'pacotes', fatia: 'fatias', ramo: 'ramos',
};
/** Units weighed or measured exactly: written with decimals, never with fractions. */
const metric = new Set(['g', 'kg', 'ml', 'l']);

/** 1.5 → "1 ½"; 0.3333 → "⅓"; 250 → "250"; in grams and litres, plain numbers. */
export function formatQuantity(value: number, unit: string | null): string {
    if (unit && metric.has(unit)) {
        const rounded = value >= 100 ? Math.round(value / 5) * 5 : value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;

        return rounded.toLocaleString('pt-BR');
    }
    const whole = Math.floor(value);
    const rest = value - whole;
    const fraction = fractions.find(([amount]) => Math.abs(rest - amount) < 0.06);
    if (rest < 0.06) return String(whole || 1);
    if (rest > 0.94) return String(whole + 1);
    if (fraction) return whole ? `${whole} ${fraction[1]}` : fraction[1];

    return (Math.round(value * 10) / 10).toLocaleString('pt-BR');
}

/** "500 g de charque, dessalgado", "2 ovos", "sal a gosto", "1 ½ xícara de farinha de trigo". */
export function ingredientText(item: Ingredient, factor = 1): string {
    const note = item.note ? (item.quantity === null ? ` ${item.note}` : `, ${item.note}`) : '';
    if (item.quantity === null) return `${item.name}${note}`;
    const value = item.scalable ? item.quantity * factor : item.quantity;
    const amount = formatQuantity(value, item.unit);
    if (!item.unit) return `${amount} ${item.name}${note}`;
    const unit = value > 1.06 && plurals[item.unit] ? plurals[item.unit] : item.unit;

    return `${amount} ${unit} de ${item.name}${note}`;
}
