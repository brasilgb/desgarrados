import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useOnDemand } from '@/hooks/use-on-demand';

/** The dialog and its catalogues only download when someone is about to search. */
const loadSearchDialog = () => import('@/components/portal-search-dialog');

/** Ctrl/⌘ + K must not steal the shortcut from fields being edited or from another open dialog. */
function shouldIgnoreShortcut(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    const editing = !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

    return event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey || editing || !!document.querySelector('[role="dialog"][data-state="open"]');
}

export default function PortalSearch() {
    const [open, setOpen] = useState(false);
    const [SearchDialog, loadDialog] = useOnDemand(loadSearchDialog);
    const [shortcutLabel, setShortcutLabel] = useState('Ctrl K');
    const returnFocusRef = useRef<HTMLElement | null>(null);
    const desktopTriggerRef = useRef<HTMLButtonElement>(null);
    const mobileTriggerRef = useRef<HTMLButtonElement>(null);

    function openFrom(element: HTMLElement | null) {
        // Without a meaningful previous focus (shortcut pressed on the page), focus returns to the visible trigger.
        const visibleTrigger = desktopTriggerRef.current?.offsetParent ? desktopTriggerRef.current : mobileTriggerRef.current;
        returnFocusRef.current = element && element !== document.body ? element : visibleTrigger;
        setOpen(true);
        // Without the dialog (connection lost), the results page has its own search field.
        loadDialog(() => window.location.assign('/?q='));
    }

    useEffect(() => {
        const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform;
        if (/mac|iphone|ipad/i.test(platform)) setShortcutLabel('⌘ K');
    }, []);

    // One global listener for the whole public site, removed on unmount.
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || shouldIgnoreShortcut(event)) return;
            event.preventDefault();
            openFrom(document.activeElement instanceof HTMLElement ? document.activeElement : null);
        }

        document.addEventListener('keydown', onKeyDown);

        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    return <>
        <button ref={desktopTriggerRef} type="button" onPointerEnter={() => loadDialog()} onFocus={() => loadDialog()} onClick={event => openFrom(event.currentTarget)} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" className="hidden h-11 w-52 shrink-0 items-center gap-2 rounded-full border border-linha-forte bg-white pl-3 pr-1.5 text-left text-sm text-[#625f55] transition-colors hover:border-mate focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota md:inline-flex 2xl:w-64">
            <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-[#625f55]" />
            <span className="min-w-0 flex-1 truncate">Buscar no Desgarrados...</span>
            <kbd aria-hidden="true" className="rounded-md border border-linha bg-creme px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#625f55]">{shortcutLabel}</kbd>
        </button>
        <button ref={mobileTriggerRef} type="button" onPointerEnter={() => loadDialog()} onFocus={() => loadDialog()} onClick={event => openFrom(event.currentTarget)} aria-haspopup="dialog" aria-label="Buscar no Desgarrados" className="inline-flex size-11 items-center justify-center rounded-lg border border-linha-forte text-mate focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota md:hidden">
            <Search aria-hidden="true" className="h-5 w-5" />
        </button>
        {SearchDialog && <SearchDialog open={open} onOpenChange={setOpen} onCloseFocus={() => returnFocusRef.current?.focus()} />}
    </>;
}
