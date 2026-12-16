import { Banknote, BriefcaseBusiness, CalendarRange, Cake, Car, Droplets, Fuel, HeartPulse, KeyRound, LandPlot, Percent, Ruler, Scale, TextCursorInput, Thermometer, Tag, Calculator, type LucideIcon } from 'lucide-react';

/** Icon of each tool of /ferramentas. */
const icons: Record<string, LucideIcon> = {
    'calculadora-de-porcentagem': Percent,
    'calculadora-de-desconto': Tag,
    'calculadora-de-juros': Banknote,
    'calculadora-de-idade': Cake,
    'diferenca-entre-datas': CalendarRange,
    'calculadora-de-horas-trabalhadas': BriefcaseBusiness,
    'calculadora-de-imc': HeartPulse,
    'conversor-de-temperatura': Thermometer,
    'conversor-de-comprimento': Ruler,
    'conversor-de-volume': Droplets,
    'conversor-de-peso': Scale,
    'area-rural': LandPlot,
    'custo-de-combustivel': Fuel,
    'custo-de-viagem': Car,
    'gerador-de-senhas': KeyRound,
    'contador-de-palavras': TextCursorInput,
};

export const toolIcon = (slug: string): LucideIcon => icons[slug] ?? Calculator;
