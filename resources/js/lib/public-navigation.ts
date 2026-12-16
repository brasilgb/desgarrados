import { BookOpen, BookText, CalendarDays, CalendarRange, Coffee, Feather, Flame, Landmark, Laugh, Luggage, MapPinned, MessageCircle, Moon, Music2, Quote, ScrollText, Sparkles, Sprout, Wheat, Wind, type LucideIcon } from 'lucide-react';

export type PublicNavigationLink = { href: string; label: string; description?: string; icon: LucideIcon };

/** The whole area. Use `useCultureLinks` in anything the reader can click: empty pages do not exist. */
export const cultureLinks: PublicNavigationLink[] = [
    { href: '/cadernos/historias', label: 'Histórias', icon: BookOpen },
    { href: '/cadernos/causos', label: 'Causos', icon: MessageCircle },
    { href: '/cadernos/anedotas', label: 'Anedotas', icon: Laugh },
    { href: '/cadernos/poesia', label: 'Poesia', icon: Feather },
    { href: '/cadernos/literatura', label: 'Literatura', icon: BookText },
    { href: '/cadernos/musica', label: 'Música', icon: Music2 },
    { href: '/cadernos/tradicoes', label: 'Tradições', icon: Landmark },
    { href: '/ditados', label: 'Ditados e expressões', icon: Quote },
];

export const landLinks: PublicNavigationLink[] = [
    { href: '/minha-regiao', label: 'Minha Região', description: 'Histórias e informações locais', icon: MapPinned },
    { href: '/nossa-terra', label: 'Central Campeira', description: 'Ferramentas e calculadoras', icon: Wheat },
    { href: '/calendario-rural', label: 'Calendário rural', description: 'Atividades sazonais', icon: CalendarDays },
    { href: '/agenda-regional', label: 'Agenda regional', description: 'Eventos e feriados', icon: CalendarRange },
    { href: '/nossa-terra/producao', label: 'Produção rural', description: 'Guias e referências', icon: Sprout },
];

/** The Cultura Regional area and the icon of each of its sections (app/Support/CulturalRegion.php). */
export const CULTURAL_REGION = '/cultura-regional';
export const sectionIcons: Record<string, LucideIcon> = {
    'memorias-e-pertencimento': Luggage,
    'historias-e-tradicoes': ScrollText,
    'costumes-gauchos': Coffee,
    'causos-de-galpao': Flame,
    'lendas-e-folclore': Sparkles,
    'assombracoes-e-misterios': Moon,
    'contos-fantasticos': Wind,
};

/**
 * Main areas, in the order of the menu: Início, Cultura Regional, Sabores da Terra, Agenda Regional,
 * Jogos, Ferramentas. `when` names an area that the server reports as ready (PublicNavigation::forMenus);
 * until then it is not a link at all.
 */
export const mainAreas: { href: string; label: string; when?: 'flavors' | 'agenda' }[] = [
    { href: '/sabores-da-terra', label: 'Sabores da Terra', when: 'flavors' },
    { href: '/agenda-regional', label: 'Agenda Regional', when: 'agenda' },
    { href: '/jogos', label: 'Jogos' },
    { href: '/ferramentas', label: 'Ferramentas' },
];
