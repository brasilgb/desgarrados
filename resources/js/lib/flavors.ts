import { Beef, CakeSlice, Coffee, CookingPot, Croissant, Flame, Salad, UtensilsCrossed, Wine, type LucideIcon } from 'lucide-react';

export const FLAVORS = '/sabores-da-terra';

/** Icons of the first categories; categories added in the panel use the generic one. */
const icons: Record<string, LucideIcon> = {
    'churrasco-e-carnes': Beef,
    'cozinha-campeira': Flame,
    'comida-de-panela': CookingPot,
    'paes-cucas-e-massas': Croissant,
    'doces-e-sobremesas': CakeSlice,
    'bebidas-tradicionais': Wine,
    'chimarrao-e-cafe': Coffee,
    'conservas-e-acompanhamentos': Salad,
};
const tones = ['bg-[#efe1c8] text-terracota-escura', 'bg-terracota-escura text-creme', 'bg-mate text-ouro', 'bg-areia text-mate', 'bg-[#dfe8d6] text-mate', 'bg-mate-escuro text-creme'];

export const categoryIcon = (slug: string | undefined): LucideIcon => (slug && icons[slug]) || UtensilsCrossed;

/** A stable colour for each category, also for the ones created later. */
export function categoryTone(slug: string | undefined): string {
    if (!slug) return tones[3];
    let hash = 0;
    for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;

    return tones[hash % tones.length];
}

/** 75 → "1 h 15 min"; null → null. Only times the recipe really has. */
export function duration(minutes: number | null | undefined): string | null {
    if (minutes === null || minutes === undefined) return null;
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
