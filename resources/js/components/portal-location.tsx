import { MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HeaderTooltip, headerIconClass } from '@/components/header-icon';
import { useOnDemand } from '@/hooks/use-on-demand';
import { getLocationChoice, getMunicipalityPreference, saveLocationChoice, type MunicipalityPreference } from '@/lib/location-preference';

export type Municipality = MunicipalityPreference & { name: string };

/** The chooser only downloads when someone is about to open it. */
const loadLocationDialog = () => import('@/components/portal-location-dialog');

export default function PortalLocation() {
    const [open, setOpen] = useState(false);
    const [current, setCurrent] = useState<Municipality | null>(null);
    const [LocationDialog, loadDialog] = useOnDemand(loadLocationDialog);

    useEffect(() => {
        const saved = getMunicipalityPreference();
        // The chooser never opens by itself: it covered the cookie notice on the first visit and blocked
        // navigation. Visitors open it from the header button; geolocation is asked only after a tap.
        if (!getLocationChoice() && saved) saveLocationChoice('municipality');
        if (saved) void loadMunicipality(saved);
    }, []);

    async function loadMunicipality(pref: MunicipalityPreference) {
        try {
            const response = await fetch(`/localidades/municipios?state=${encodeURIComponent(pref.state)}`, { headers: { Accept: 'application/json' } });
            if (!response.ok) return;
            const data = await response.json() as { municipalities: Municipality[] };
            setCurrent(data.municipalities.find(city => city.code === pref.code) ?? null);
        } catch { /* The saved code remains usable even when its display name is offline. */ }
    }

    function openChooser() {
        setOpen(true);
        // Without the dialog (connection lost), the region page has the same choice.
        loadDialog(() => window.location.assign('/minha-regiao'));
    }

    return <>
        <button type="button" onPointerEnter={() => loadDialog()} onFocus={() => loadDialog()} onClick={openChooser} aria-haspopup="dialog" className={headerIconClass} aria-label={current ? `Região: ${current.name}, ${current.state}. Alterar município` : 'Escolher região ou município'}>
            <MapPin aria-hidden="true" className="size-5 text-terracota-escura"/>
            {current && <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-terracota ring-2 ring-creme" />}
            <HeaderTooltip>{current ? `${current.name}, ${current.state}` : 'Escolher região'}</HeaderTooltip>
        </button>
        {LocationDialog && <LocationDialog open={open} onOpenChange={setOpen} onCurrentChange={setCurrent} />}
    </>;
}
