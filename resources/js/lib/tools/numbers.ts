/** Shared input parsing and pt-BR formatting for the free tools. Pure functions: they run in the browser and in `node --test`. */

/** Raised while a number is still being typed ("1,", "-"): the UI waits instead of showing an error. */
export class IncompleteInputError extends Error {
    constructor(label: string) {
        super(`Termine de digitar ${label.toLocaleLowerCase('pt-BR')} para ver o resultado.`);
        this.name = 'IncompleteInputError';
    }
}

export type ToolResult = { title: string; lines: string[]; note?: string };
export type ToolValues = Record<string, string>;

type NumberOptions = { negative?: boolean; positive?: boolean; integer?: boolean; max?: number };

/** Accepts "1234,5", "1234.5" and ",5"; thousand separators and exponents are rejected as ambiguous. */
export function parseNumber(raw: string | undefined, label: string, options: NumberOptions = {}): number {
    const text = (raw ?? '').trim();
    if (text === '') throw new Error(`Informe ${label.toLocaleLowerCase('pt-BR')}.`);
    if (/^-?(?:\d+)?[.,]?$/.test(text) && /^-$|[.,]$/.test(text)) throw new IncompleteInputError(label);
    if (!/^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text)) throw new Error(`${label} precisa ser um número. Use vírgula para decimais.`);
    const value = Number(text.replace(',', '.'));
    if (!Number.isFinite(value)) throw new Error(`${label} está fora do limite numérico.`);
    if (value < 0 && !options.negative) throw new Error(`${label} não pode ser negativo.`);
    if (options.positive && value <= 0) throw new Error(`${label} precisa ser maior que zero.`);
    if (options.integer && !Number.isSafeInteger(value)) throw new Error(`${label} precisa ser um número inteiro.`);
    if (options.max !== undefined && value > options.max) throw new Error(`${label} pode ser no máximo ${formatNumber(options.max)}.`);
    return value;
}

export function formatNumber(value: number, digits = 2): string {
    if (!Number.isFinite(value)) throw new Error('O resultado excede o limite numérico. Revise os valores informados.');
    // Avoids "-0" after rounding.
    const rounded = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value;
    return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits }).format(rounded);
}

export function formatMoney(value: number): string {
    if (!Number.isFinite(value)) throw new Error('O resultado excede o limite numérico. Revise os valores informados.');
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export const plural = (value: number, singular: string, pluralForm: string) => `${formatNumber(value, 0)} ${value === 1 ? singular : pluralForm}`;
