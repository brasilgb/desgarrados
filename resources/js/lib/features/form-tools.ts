import { age, bmi, dateDiff, discount, interest, length, LENGTH_UNITS, percentage, temperature, workHours } from '../tools/calculators.ts';
import type { ToolResult, ToolValues } from '../tools/numbers.ts';

/** Fields of the form-based tools; the formulas live in lib/tools/calculators.ts. */
export type FormField = { key: string; label: string; type: 'number' | 'date' | 'time' | 'select'; unit?: string; initial?: string; optional?: boolean; hint?: string; choices?: { value: string; label: string }[] };
export type FormTool = { fields: FormField[]; compute: (values: ToolValues, today: Date) => ToolResult; kind: 'conversion' | 'calculation' };

const periodUnits = [{ value: 'month', label: 'Meses' }, { value: 'year', label: 'Anos' }];

export const formTools: Record<string, FormTool> = {
    'calculadora-de-porcentagem': { kind: 'calculation', compute: percentage, fields: [
        { key: 'mode', label: 'Tipo de cálculo', type: 'select', choices: [{ value: 'of', label: 'Quanto é X% de um valor' }, { value: 'ratio', label: 'Quanto A representa de B (%)' }, { value: 'change', label: 'Variação percentual de A para B' }, { value: 'increase', label: 'Valor com acréscimo de X%' }, { value: 'decrease', label: 'Valor com redução de X%' }] },
        { key: 'a', label: 'Primeiro valor (X ou A)', type: 'number', initial: '10' },
        { key: 'b', label: 'Segundo valor (valor ou B)', type: 'number', initial: '250' },
    ] },
    'calculadora-de-desconto': { kind: 'calculation', compute: discount, fields: [
        { key: 'price', label: 'Preço original', type: 'number', unit: 'R$', initial: '100' },
        { key: 'discount', label: 'Desconto', type: 'number', unit: '%', initial: '20' },
        { key: 'extra', label: 'Desconto adicional', type: 'number', unit: '%', initial: '', optional: true, hint: 'Opcional. Ex.: cupom ou pagamento à vista.' },
    ] },
    'calculadora-de-juros': { kind: 'calculation', compute: interest, fields: [
        { key: 'capital', label: 'Capital inicial', type: 'number', unit: 'R$', initial: '1000' },
        { key: 'rate', label: 'Taxa de juros', type: 'number', unit: '%', initial: '1' },
        { key: 'rate_unit', label: 'A taxa é', type: 'select', choices: [{ value: 'month', label: 'Ao mês' }, { value: 'year', label: 'Ao ano' }] },
        { key: 'periods', label: 'Prazo', type: 'number', initial: '12' },
        { key: 'period_unit', label: 'Prazo em', type: 'select', choices: periodUnits },
    ] },
    'calculadora-de-idade': { kind: 'calculation', compute: age, fields: [
        { key: 'birth', label: 'Data de nascimento', type: 'date', initial: '' },
        { key: 'reference', label: 'Data de referência', type: 'date', initial: '', optional: true, hint: 'Em branco, usa a data de hoje.' },
    ] },
    'diferenca-entre-datas': { kind: 'calculation', compute: values => dateDiff(values), fields: [
        { key: 'start', label: 'Data inicial', type: 'date', initial: '' },
        { key: 'end', label: 'Data final', type: 'date', initial: '' },
        { key: 'inclusive', label: 'Contagem', type: 'select', choices: [{ value: 'no', label: 'Sem incluir o último dia' }, { value: 'yes', label: 'Incluindo o último dia' }] },
    ] },
    'calculadora-de-horas-trabalhadas': { kind: 'calculation', compute: values => workHours(values), fields: [
        { key: 'start', label: 'Entrada', type: 'time', initial: '08:00' },
        { key: 'end', label: 'Saída', type: 'time', initial: '17:48' },
        { key: 'break_minutes', label: 'Intervalo', type: 'number', unit: 'min', initial: '60' },
        { key: 'days', label: 'Dias trabalhados', type: 'number', initial: '1' },
    ] },
    'calculadora-de-imc': { kind: 'calculation', compute: values => bmi(values), fields: [
        { key: 'weight', label: 'Peso', type: 'number', unit: 'kg', initial: '' },
        { key: 'height', label: 'Altura', type: 'number', unit: 'm ou cm', initial: '' },
    ] },
    'conversor-de-temperatura': { kind: 'conversion', compute: values => temperature(values), fields: [
        { key: 'value', label: 'Temperatura', type: 'number', initial: '25' },
        { key: 'unit', label: 'Unidade de origem', type: 'select', choices: [{ value: 'c', label: 'Graus Celsius (°C)' }, { value: 'f', label: 'Graus Fahrenheit (°F)' }, { value: 'k', label: 'Kelvin (K)' }] },
    ] },
    'conversor-de-comprimento': { kind: 'conversion', compute: values => length(values), fields: [
        { key: 'value', label: 'Medida', type: 'number', initial: '1' },
        { key: 'unit', label: 'Unidade de origem', type: 'select', choices: Object.entries(LENGTH_UNITS).map(([value, unit]) => ({ value, label: `${unit.label} (${unit.symbol})` })) },
    ] },
};

export const formDefaults = (tool: FormTool): ToolValues => Object.fromEntries(tool.fields.map(field => [field.key, field.initial ?? field.choices?.[0]?.value ?? '']));
