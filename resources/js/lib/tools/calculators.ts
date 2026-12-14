import { formatMoney, formatNumber, IncompleteInputError, parseNumber, plural, type ToolResult, type ToolValues } from './numbers.ts';

/* Formulas of the free tools. Each function receives the raw form values and returns the lines shown to the visitor. */

export function percentage(values: ToolValues): ToolResult {
    const mode = values.mode;
    const a = parseNumber(values.a, 'O primeiro valor', { negative: true });
    const b = parseNumber(values.b, 'O segundo valor', { negative: true });
    if (mode === 'of') return { title: `${formatNumber(a, 4)}% de ${formatNumber(b, 4)}`, lines: [formatNumber(a / 100 * b, 4)], note: 'porcentagem × valor ÷ 100' };
    if (mode === 'ratio') {
        if (b === 0) throw new Error('O valor total não pode ser zero.');
        return { title: `${formatNumber(a, 4)} em relação a ${formatNumber(b, 4)}`, lines: [`${formatNumber(a / b * 100, 4)}%`], note: 'parte ÷ total × 100' };
    }
    if (mode === 'change') {
        if (a === 0) throw new Error('O valor inicial não pode ser zero.');
        const change = (b - a) / Math.abs(a) * 100;
        return { title: `De ${formatNumber(a, 4)} para ${formatNumber(b, 4)}`, lines: [`${change > 0 ? '+' : ''}${formatNumber(change, 4)}%`, change > 0 ? 'Aumento' : change < 0 ? 'Redução' : 'Sem variação'], note: '(valor final − valor inicial) ÷ |valor inicial| × 100' };
    }
    if (mode === 'increase' || mode === 'decrease') {
        const sign = mode === 'increase' ? 1 : -1;
        const result = b * (1 + sign * a / 100);
        return { title: `${formatNumber(b, 4)} ${mode === 'increase' ? 'com acréscimo' : 'com redução'} de ${formatNumber(a, 4)}%`, lines: [formatNumber(result, 4), `Diferença: ${formatNumber(result - b, 4)}`], note: `valor × (1 ${sign > 0 ? '+' : '−'} porcentagem ÷ 100)` };
    }
    throw new Error('Escolha o tipo de cálculo.');
}

export function discount(values: ToolValues): ToolResult {
    const price = parseNumber(values.price, 'O preço original');
    const first = parseNumber(values.discount, 'O desconto', { max: 100 });
    const second = values.extra?.trim() ? parseNumber(values.extra, 'O desconto adicional', { max: 100 }) : 0;
    const final = price * (1 - first / 100) * (1 - second / 100);
    const saved = price - final;
    const effective = price > 0 ? saved / price * 100 : 0;
    const lines = [`Preço final: ${formatMoney(final)}`, `Economia: ${formatMoney(saved)}`];
    if (second > 0) lines.push(`Desconto efetivo: ${formatNumber(effective)}% (não ${formatNumber(first + second)}%)`);
    return { title: `Desconto sobre ${formatMoney(price)}`, lines, note: second > 0 ? 'Descontos sucessivos são aplicados sobre o preço já reduzido, por isso não se somam.' : 'preço final = preço × (1 − desconto ÷ 100)' };
}

/** Rates and periods may use different units; the rate is converted to the period unit (proportional for simple interest, equivalent for compound). */
export function interest(values: ToolValues): ToolResult {
    const capital = parseNumber(values.capital, 'O capital inicial');
    const rate = parseNumber(values.rate, 'A taxa de juros', { max: 1000 }) / 100;
    const periods = parseNumber(values.periods, 'O período', { max: 1200 });
    const rateUnit = values.rate_unit === 'year' ? 'year' : 'month';
    const periodUnit = values.period_unit === 'year' ? 'year' : 'month';
    const months = periodUnit === 'year' ? periods * 12 : periods;
    const monthlySimple = rateUnit === 'year' ? rate / 12 : rate;
    const monthlyCompound = rateUnit === 'year' ? (1 + rate) ** (1 / 12) - 1 : rate;
    const simple = capital * (1 + monthlySimple * months);
    const compound = capital * (1 + monthlyCompound) ** months;
    return {
        title: `${formatMoney(capital)} por ${plural(periods, periodUnit === 'year' ? 'ano' : 'mês', periodUnit === 'year' ? 'anos' : 'meses')}`,
        lines: [
            `Juros compostos: ${formatMoney(compound)} (juros de ${formatMoney(compound - capital)})`,
            `Juros simples: ${formatMoney(simple)} (juros de ${formatMoney(simple - capital)})`,
            `Diferença: ${formatMoney(compound - simple)}`,
            `Taxa mensal equivalente (compostos): ${formatNumber(monthlyCompound * 100, 4)}%`,
        ],
        note: 'Simulação matemática, sem impostos, tarifas ou inflação. Não é oferta de crédito nem de investimento.',
    };
}

export type BmiBand = { max: number; label: string };
export const BMI_BANDS: BmiBand[] = [
    { max: 18.5, label: 'Abaixo do peso' },
    { max: 25, label: 'Peso adequado' },
    { max: 30, label: 'Sobrepeso' },
    { max: 35, label: 'Obesidade grau I' },
    { max: 40, label: 'Obesidade grau II' },
    { max: Infinity, label: 'Obesidade grau III' },
];

export function bmi(values: ToolValues): ToolResult {
    const weight = parseNumber(values.weight, 'O peso', { positive: true, max: 500 });
    let height = parseNumber(values.height, 'A altura', { positive: true, max: 300 });
    if (height > 3) height /= 100; // accepts 175 (cm) or 1,75 (m)
    if (height < 0.5) throw new Error('Confira a altura: informe em metros (1,75) ou centímetros (175).');
    const index = weight / height ** 2;
    const band = BMI_BANDS.find(item => index < item.max)!;
    const healthy = [18.5 * height ** 2, 24.9 * height ** 2];
    return {
        title: `IMC ${formatNumber(index, 1)}`,
        lines: [band.label, `Faixa de peso adequado para ${formatNumber(height, 2)} m: ${formatNumber(healthy[0], 1)} a ${formatNumber(healthy[1], 1)} kg`],
        note: 'Classificação da OMS para adultos. O IMC não distingue gordura de massa muscular e não vale para crianças, adolescentes e gestantes. Só um profissional de saúde pode avaliar o seu caso.',
    };
}

const temperatureUnits = { c: '°C', f: '°F', k: 'K' } as const;
export function temperature(values: ToolValues): ToolResult {
    const value = parseNumber(values.value, 'A temperatura', { negative: true });
    const unit = values.unit as keyof typeof temperatureUnits;
    if (!(unit in temperatureUnits)) throw new Error('Escolha a unidade de origem.');
    const celsius = unit === 'c' ? value : unit === 'f' ? (value - 32) * 5 / 9 : value - 273.15;
    if (celsius < -273.15 - 1e-9) throw new Error('A temperatura não pode ficar abaixo do zero absoluto (−273,15 °C).');
    return {
        title: `${formatNumber(value, 2)} ${temperatureUnits[unit]}`,
        lines: [`${formatNumber(celsius, 2)} °C`, `${formatNumber(celsius * 9 / 5 + 32, 2)} °F`, `${formatNumber(celsius + 273.15, 2)} K`],
        note: '°F = °C × 9 ÷ 5 + 32; K = °C + 273,15',
    };
}

/** Metres per unit; inch, foot, yard and mile are the international definitions (1959). */
export const LENGTH_UNITS: Record<string, { label: string; symbol: string; metres: number }> = {
    mm: { label: 'Milímetros', symbol: 'mm', metres: 0.001 },
    cm: { label: 'Centímetros', symbol: 'cm', metres: 0.01 },
    m: { label: 'Metros', symbol: 'm', metres: 1 },
    km: { label: 'Quilômetros', symbol: 'km', metres: 1000 },
    in: { label: 'Polegadas', symbol: 'pol', metres: 0.0254 },
    ft: { label: 'Pés', symbol: 'pés', metres: 0.3048 },
    yd: { label: 'Jardas', symbol: 'jd', metres: 0.9144 },
    mi: { label: 'Milhas terrestres', symbol: 'mi', metres: 1609.344 },
    nmi: { label: 'Milhas náuticas', symbol: 'M', metres: 1852 },
};

export function length(values: ToolValues): ToolResult {
    const value = parseNumber(values.value, 'O comprimento');
    const unit = LENGTH_UNITS[values.unit];
    if (!unit) throw new Error('Escolha a unidade de origem.');
    const metres = value * unit.metres;
    return {
        title: `${formatNumber(value, 6)} ${unit.symbol}`,
        lines: Object.entries(LENGTH_UNITS).filter(([key]) => key !== values.unit).map(([, item]) => `${formatNumber(metres / item.metres, 6)} ${item.symbol}`),
        note: 'Polegada, pé, jarda e milha seguem as definições internacionais (1 pol = 2,54 cm).',
    };
}

/** "08:30" → minutes after midnight. */
export function parseTime(raw: string | undefined, label: string): number {
    const match = /^(\d{1,2}):(\d{2})$/.exec((raw ?? '').trim());
    if (!match) throw new Error(`Informe ${label.toLocaleLowerCase('pt-BR')} no formato hh:mm.`);
    const [hours, minutes] = [Number(match[1]), Number(match[2])];
    if (hours > 23 || minutes > 59) throw new Error(`${label} precisa ser um horário válido.`);
    return hours * 60 + minutes;
}

export const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h${String(Math.round(minutes % 60)).padStart(2, '0')}`;

export function workHours(values: ToolValues): ToolResult {
    const start = parseTime(values.start, 'A entrada');
    const end = parseTime(values.end, 'A saída');
    const pause = parseNumber(values.break_minutes || '0', 'O intervalo', { integer: true });
    const days = parseNumber(values.days || '1', 'O número de dias', { integer: true, positive: true, max: 366 });
    const span = end > start ? end - start : end + 24 * 60 - start; // a shift past midnight
    if (span === 0 || end === start) throw new Error('A saída precisa ser diferente da entrada.');
    if (pause >= span) throw new Error('O intervalo é maior que o tempo entre a entrada e a saída.');
    const daily = span - pause;
    const lines = [`${formatDuration(daily)} por dia`, `Em decimal: ${formatNumber(daily / 60, 2)} h`];
    if (days > 1) lines.push(`${formatDuration(daily * days)} em ${plural(days, 'dia', 'dias')} (${formatNumber(daily * days / 60, 2)} h)`);
    if (end <= start) lines.push('A saída é no dia seguinte (turno que passa da meia-noite).');
    return { title: `Das ${values.start} às ${values.end}`, lines, note: 'Soma só o tempo informado. Não calcula horas extras, adicional noturno nem regras de convenção coletiva.' };
}

/** "2024-02-29" → UTC date; rejects impossible dates such as 31/02. */
export function parseDate(raw: string | undefined, label: string): Date {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((raw ?? '').trim());
    if (!match) throw new Error(`Informe ${label.toLocaleLowerCase('pt-BR')}.`);
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (date.getUTCMonth() !== Number(match[2]) - 1 || Number(match[1]) < 1) throw new Error(`${label} não é uma data válida.`);
    return date;
}

const DAY = 86_400_000;
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

/** Calendar difference in whole years, months and days, counting a birthday on 29/02 as 28/02 in common years. */
export function calendarDiff(from: Date, to: Date): { years: number; months: number; days: number } {
    let years = to.getUTCFullYear() - from.getUTCFullYear();
    let months = to.getUTCMonth() - from.getUTCMonth();
    let days = to.getUTCDate() - Math.min(from.getUTCDate(), daysInMonth(to.getUTCFullYear(), to.getUTCMonth()));
    if (days < 0) {
        months -= 1;
        const previousMonth = (to.getUTCMonth() + 11) % 12;
        const previousYear = to.getUTCMonth() === 0 ? to.getUTCFullYear() - 1 : to.getUTCFullYear();
        days += daysInMonth(previousYear, previousMonth);
    }
    if (months < 0) { years -= 1; months += 12; }
    return { years, months, days };
}

const formatDate = (date: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', dateStyle: 'long' }).format(date);
const describe = ({ years, months, days }: { years: number; months: number; days: number }) =>
    [years && plural(years, 'ano', 'anos'), months && plural(months, 'mês', 'meses'), (days || (!years && !months)) && plural(days, 'dia', 'dias')].filter(Boolean).join(', ');

export function age(values: ToolValues, today: Date): ToolResult {
    const birth = parseDate(values.birth, 'A data de nascimento');
    const reference = values.reference?.trim() ? parseDate(values.reference, 'A data de referência') : today;
    if (birth > reference) throw new Error('A data de nascimento é posterior à data de referência.');
    const diff = calendarDiff(birth, reference);
    let next = new Date(Date.UTC(reference.getUTCFullYear(), birth.getUTCMonth(), Math.min(birth.getUTCDate(), daysInMonth(reference.getUTCFullYear(), birth.getUTCMonth()))));
    if (next < reference) next = new Date(Date.UTC(reference.getUTCFullYear() + 1, birth.getUTCMonth(), Math.min(birth.getUTCDate(), daysInMonth(reference.getUTCFullYear() + 1, birth.getUTCMonth()))));
    const untilBirthday = Math.round((next.getTime() - reference.getTime()) / DAY);
    return {
        title: plural(diff.years, 'ano', 'anos'),
        lines: [describe(diff), `${formatNumber(Math.round((reference.getTime() - birth.getTime()) / DAY), 0)} dias de vida`, untilBirthday === 0 ? 'Feliz aniversário!' : `Próximo aniversário em ${plural(untilBirthday, 'dia', 'dias')} (${formatDate(next)})`],
        note: `Calculado em ${formatDate(reference)}.`,
    };
}

export function dateDiff(values: ToolValues): ToolResult {
    const start = parseDate(values.start, 'A data inicial');
    const end = parseDate(values.end, 'A data final');
    const [from, to] = start <= end ? [start, end] : [end, start];
    const inclusive = values.inclusive === 'yes' ? 1 : 0;
    const total = Math.round((to.getTime() - from.getTime()) / DAY) + inclusive;
    let weekdays = 0;
    for (let time = from.getTime(); time < to.getTime() + inclusive * DAY; time += DAY) {
        const day = new Date(time).getUTCDay();
        if (day !== 0 && day !== 6) weekdays += 1;
    }
    return {
        title: plural(total, 'dia', 'dias'),
        lines: [describe(calendarDiff(from, to)), `${plural(Math.floor(total / 7), 'semana', 'semanas')} e ${plural(total % 7, 'dia', 'dias')}`, `${plural(weekdays, 'dia útil', 'dias úteis')} (segunda a sexta)`],
        note: `${start > end ? 'As datas foram trocadas de ordem. ' : ''}Dias úteis não descontam feriados nacionais, estaduais ou municipais.`,
    };
}

export type TextStats = { characters: number; charactersNoSpaces: number; words: number; sentences: number; paragraphs: number; lines: number; readingMinutes: number };

/** Counts user-perceived characters (graphemes), so emoji and accented letters count as one. */
export function textStats(text: string): TextStats {
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }) : null;
    const count = (value: string) => segmenter ? [...segmenter.segment(value)].length : [...value].length;
    const words = text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
    const trimmed = text.trim();
    return {
        characters: count(text),
        charactersNoSpaces: count(text.replace(/\s/g, '')),
        words,
        sentences: trimmed ? (trimmed.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? []).filter(part => /[\p{L}\p{N}]/u.test(part)).length : 0,
        paragraphs: trimmed ? trimmed.split(/\n\s*\n/).filter(part => part.trim()).length : 0,
        lines: text === '' ? 0 : text.split('\n').length,
        readingMinutes: words / 200,
    };
}

export { IncompleteInputError };
