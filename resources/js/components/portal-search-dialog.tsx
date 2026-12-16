import * as DialogPrimitive from '@radix-ui/react-dialog';
import { router } from '@inertiajs/react';
import { ArrowRight, BookOpen, CalendarDays, Calculator, Compass, CornerDownLeft, FileText, Library, LoaderCircle, Quote, Search, Sprout, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useCultureLinks } from '@/hooks/use-culture-links';
import { useNavigation, type CulturalSectionLink } from '@/hooks/use-navigation';
import { features, featurePath } from '@/lib/features/catalog';
import { toolCatalog, toolPath, type ToolId } from '@/lib/regional-tools-catalog';
import { landLinks, type PublicNavigationLink } from '@/lib/public-navigation';

type Item = { title: string; section: string; description: string | null; url: string };
type Group = { key: string; label: string; items: Item[] };
type Suggestions = { query: string; groups: Group[]; hasMorePublications: boolean; tools: { enabled: ToolId[]; titles: Partial<Record<ToolId, string>> } };
type Status = 'idle' | 'loading' | 'done' | 'error';
type Option = Item & { id: string; group: string; icon: LucideIcon };

export const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 250;

const icons: Record<string, LucideIcon> = { sections: Compass, publications: BookOpen, collections: Library, sayings: Quote, events: CalendarDays, guides: Sprout, pages: FileText, tools: Calculator, features: Calculator, all: Search };

const buildSections = (cultureLinks: PublicNavigationLink[], culturalSections: CulturalSectionLink[]): Item[] => [
    { title: 'Início', section: 'Portal', description: 'Destaques e publicações recentes', url: '/' },
    { title: 'Cultura Regional', section: 'Cultura Regional', description: 'Causos, lendas, mistérios, costumes e memórias', url: '/cultura-regional' },
    ...culturalSections.map(link => ({ title: link.title, section: 'Cultura Regional', description: null, url: link.href })),
    ...cultureLinks.map(link => ({ title: link.label, section: 'Cultura Regional', description: null, url: link.href })),
    ...landLinks.map(link => ({ title: link.label, section: 'Nossa Terra', description: null, url: link.href })),
    { title: 'Ferramentas', section: 'Utilidades', description: 'Calculadoras, conversores e utilitários gratuitos', url: '/ferramentas' },
    { title: 'Jogos e Passatempos', section: 'Entretenimento', description: 'Truco gaúcho, memória, forca, quiz, jogo da velha e mais', url: '/jogos' },
    { title: 'Compartilhe uma história', section: 'Participe', description: 'Envie um relato para a equipe editorial', url: '/contribua' },
    { title: 'Sobre o Desgarrados', section: 'Desgarrados', description: null, url: '/sobre' },
];
const quickAccess = ['/', '/cultura-regional', '/jogos', '/ferramentas', '/cadernos/historias', '/cadernos/causos', '/cadernos/poesia', '/nossa-terra', '/calendario-rural', '/agenda-regional', '/contribua'];

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');

export default function PortalSearchDialog({ open, onOpenChange, onCloseFocus }: { open: boolean; onOpenChange: (open: boolean) => void; onCloseFocus: () => void }) {
    return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#1b2922]/45 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
            <DialogPrimitive.Content
                aria-describedby={undefined}
                onCloseAutoFocus={event => { event.preventDefault(); onCloseFocus(); }}
                className="fixed left-1/2 top-4 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-linha bg-papel text-grafite shadow-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:top-[12vh] sm:max-h-[min(38rem,76dvh)]"
            >
                {open && <SearchPanel onNavigate={() => onOpenChange(false)} />}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    </DialogPrimitive.Root>;
}

function SearchPanel({ onNavigate }: { onNavigate: () => void }) {
    const listboxId = useId();
    const cultureLinks = useCultureLinks();
    const { culturalSections } = useNavigation();
    const sections = useMemo(() => buildSections(cultureLinks, culturalSections), [cultureLinks, culturalSections]);
    const [query, setQuery] = useState('');
    const [debounced, setDebounced] = useState('');
    const [status, setStatus] = useState<Status>('idle');
    const [result, setResult] = useState<Suggestions | null>(null);
    const [active, setActive] = useState(0);
    const cache = useRef(new Map<string, Suggestions>());
    const term = query.trim();

    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(term), DEBOUNCE_MS);

        return () => window.clearTimeout(timer);
    }, [term]);

    // One request per pause in typing; a newer term aborts the request still in flight.
    useEffect(() => {
        if (debounced.length < MIN_QUERY_LENGTH) {
            setStatus('idle');
            return;
        }
        const key = normalize(debounced);
        const cached = cache.current.get(key);
        if (cached) {
            setResult(cached);
            setStatus('done');
            return;
        }

        const controller = new AbortController();
        setStatus('loading');
        fetch(`/busca/sugestoes?q=${encodeURIComponent(debounced)}`, { headers: { Accept: 'application/json' }, signal: controller.signal })
            .then(response => {
                if (!response.ok) throw new Error(String(response.status));
                return response.json() as Promise<Suggestions>;
            })
            .then(data => {
                cache.current.set(key, data);
                setResult(data);
                setStatus('done');
            })
            .catch(error => {
                if (!controller.signal.aborted) setStatus('error');
                return error;
            });

        return () => controller.abort();
    }, [debounced]);

    const groups = useMemo<Group[]>(() => {
        if (term.length < MIN_QUERY_LENGTH) {
            return [{ key: 'sections', label: 'Acessos rápidos', items: quickAccess.map(url => sections.find(item => item.url === url)!).filter(Boolean) }];
        }
        const needle = normalize(term);
        const matchedSections = sections.filter(item => normalize(`${item.title} ${item.section}`).includes(needle));
        const tools = result?.tools ?? { enabled: Object.keys(toolCatalog) as ToolId[], titles: {} };
        const matchedTools = tools.enabled
            .map(id => ({ ...toolCatalog[id], title: tools.titles[id] || toolCatalog[id].title }))
            .filter(tool => normalize(`${tool.title} ${tool.category} ${tool.description}`).includes(needle))
            .slice(0, 5)
            .map(tool => ({ title: tool.title, section: `Central Campeira · ${tool.category}`, description: tool.description, url: toolPath(tool.id) }));
        // Reused Central Campeira tools are already matched above with their admin titles.
        const matchedFeatures = features
            .filter(item => !item.regionalTool && normalize(`${item.title} ${item.category} ${item.description}`).includes(needle))
            .slice(0, 5)
            .map(item => ({ title: item.title, section: `${item.area === 'jogos' ? 'Jogos' : 'Ferramentas'} · ${item.category}`, description: item.description, url: featurePath(item) }));
        const fresh = result && normalize(result.query) === normalize(debounced) && debounced === term ? result.groups : [];

        return [
            ...(matchedSections.length ? [{ key: 'sections', label: 'Seções', items: matchedSections.slice(0, 5) }] : []),
            ...fresh,
            ...(matchedFeatures.length ? [{ key: 'features', label: 'Ferramentas e jogos', items: matchedFeatures }] : []),
            ...(matchedTools.length ? [{ key: 'tools', label: 'Ferramentas da Central Campeira', items: matchedTools }] : []),
            { key: 'all', label: 'Todos os resultados', items: [{ title: `Ver todas as publicações com “${term}”`, section: result?.hasMorePublications ? 'Há mais correspondências' : 'Página de resultados', description: null, url: `/?q=${encodeURIComponent(term)}` }] },
        ];
    }, [term, debounced, result, sections]);

    // Flat list for arrow-key navigation; the same URL never appears twice.
    const options = useMemo<Option[]>(() => {
        const seen = new Set<string>();
        return groups.flatMap(group => group.items.filter(item => !seen.has(item.url) && seen.add(item.url)).map((item, index) => ({ ...item, id: `${listboxId}-${group.key}-${index}`, group: group.key, icon: icons[group.key] ?? Search })));
    }, [groups, listboxId]);

    useEffect(() => setActive(0), [term, result]);
    useEffect(() => {
        const element = options[active] && document.getElementById(options[active].id);
        element?.scrollIntoView({ block: 'nearest' });
    }, [active, options]);

    function go(option: Option | undefined) {
        if (!option) return;
        onNavigate();
        router.visit(option.url);
    }

    function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
        if (!options.length) return;
        const moves: Record<string, () => number> = {
            ArrowDown: () => (active + 1) % options.length,
            ArrowUp: () => (active - 1 + options.length) % options.length,
            Home: () => 0,
            End: () => options.length - 1,
        };
        if (moves[event.key]) {
            event.preventDefault();
            setActive(moves[event.key]());
        } else if (event.key === 'Enter') {
            event.preventDefault();
            go(options[active]);
        }
    }

    const loading = status === 'loading' || (term.length >= MIN_QUERY_LENGTH && debounced !== term);
    const contentResults = options.filter(option => option.group !== 'all').length;
    const announcement = term.length < MIN_QUERY_LENGTH ? 'Digite ao menos 2 letras para buscar.'
        : loading ? 'Buscando…'
        : status === 'error' ? 'Não foi possível buscar agora. Tente novamente.'
        : contentResults === 0 ? `Nenhum resultado para “${term}”.`
        : `${contentResults} ${contentResults === 1 ? 'resultado encontrado' : 'resultados encontrados'}.`;

    return <>
        <DialogPrimitive.Title className="sr-only">Buscar no Desgarrados</DialogPrimitive.Title>
        <div className="flex items-center gap-3 border-b border-[#e6ddce] px-4">
            {loading ? <LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 animate-spin text-terracota-escura" /> : <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-[#625f55]" />}
            <input
                autoFocus
                type="search"
                role="combobox"
                aria-label="Buscar no Desgarrados"
                aria-expanded="true"
                aria-controls={listboxId}
                aria-autocomplete="list"
                aria-activedescendant={options[active]?.id}
                value={query}
                maxLength={100}
                onChange={event => setQuery(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Buscar no Desgarrados..."
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-grafite placeholder:text-[#625f55] outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            <DialogPrimitive.Close aria-label="Fechar busca" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#625f55] hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota">
                <X aria-hidden="true" className="h-5 w-5" />
            </DialogPrimitive.Close>
        </div>
        <p role="status" aria-live="polite" className="sr-only">{announcement}</p>
        <div id={listboxId} role="listbox" aria-label="Resultados da busca" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            {groups.map(group => {
                const groupOptions = options.filter(option => option.group === group.key);
                if (!groupOptions.length) return null;
                return <div key={group.key} role="group" aria-labelledby={`${listboxId}-${group.key}-label`} className="py-1">
                    <p id={`${listboxId}-${group.key}-label`} className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wider text-[#8a4b30]">{group.label}</p>
                    {groupOptions.map(option => {
                        const index = options.indexOf(option);
                        const Icon = option.icon;
                        const selected = index === active;
                        return <div key={option.id} id={option.id} role="option" aria-selected={selected} onMouseMove={() => setActive(index)} onClick={() => go(option)} className={`flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 ${selected ? 'bg-mate text-white' : 'text-grafite'}`}>
                            <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? 'text-[#e6d4b5]' : 'text-[#625f55]'}`} />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold">{option.title}</span>
                                <span className={`block truncate text-xs ${selected ? 'text-[#dbe0d8]' : 'text-[#625f55]'}`}>{option.section}{option.description ? ` · ${option.description}` : ''}</span>
                            </span>
                            {selected && <CornerDownLeft aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#e6d4b5]" />}
                        </div>;
                    })}
                </div>;
            })}
            {term.length >= MIN_QUERY_LENGTH && !loading && status !== 'error' && contentResults === 0 && <p className="px-3 py-6 text-center text-sm text-[#625f55]">Nenhum resultado para “{term}”. Tente outra palavra ou veja a página completa de resultados.</p>}
            {status === 'error' && <p className="px-3 py-6 text-center text-sm text-red-800">Não foi possível buscar agora. Tente novamente em instantes.</p>}
        </div>
        <footer className="hidden items-center justify-between gap-3 border-t border-[#e6ddce] px-4 py-2.5 text-xs text-[#625f55] sm:flex">
            <span><kbd className="font-sans font-semibold">↑</kbd> <kbd className="font-sans font-semibold">↓</kbd> navegar · <kbd className="font-sans font-semibold">Enter</kbd> abrir · <kbd className="font-sans font-semibold">Esc</kbd> fechar</span>
            <span className="inline-flex items-center gap-1">Busca em todo o portal <ArrowRight aria-hidden="true" className="h-3 w-3" /></span>
        </footer>
    </>;
}
