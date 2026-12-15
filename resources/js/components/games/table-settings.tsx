import { Settings2, Volume2, VolumeX } from 'lucide-react';
import { useId } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useTablePrefs } from '@/hooks/use-table-prefs';
import { playSound } from '@/lib/games/sounds';
import { audibleVolume, setPrefs } from '@/lib/games/table-prefs';
import { iconButton } from './table-shell';

function Choice({ checked, disabled, onChange, title, text }: { checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; title: string; text: string }) {
    const id = useId();
    return <div className={`flex items-start gap-3 rounded-xl border border-[#e2d9c9] bg-white p-3 ${disabled ? 'opacity-60' : ''}`}>
        <input id={id} type="checkbox" role="switch" checked={checked} disabled={disabled} aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`} onChange={event => onChange(event.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[#31453b]" />
        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer"><span id={`${id}-title`} className="block font-semibold text-[#31453b]">{title}</span><span id={`${id}-text`} className="block text-sm leading-5 text-[#5c5a50]">{text}</span></label>
    </div>;
}

/** Sounds, silent mode and tips. The choices stay in this browser. */
export default function TableSettings({ phrases = false }: { phrases?: boolean }) {
    const prefs = useTablePrefs();
    const audible = audibleVolume(prefs) > 0;
    const volumeId = useId();

    return <Dialog>
        <DialogTrigger asChild>
            <button type="button" aria-label={`Ajustes da mesa (som ${audible ? 'ligado' : 'desligado'})`} title="Ajustes da mesa" className={iconButton}>{audible ? <Volume2 aria-hidden="true" className="h-5 w-5" /> : prefs.silent ? <VolumeX aria-hidden="true" className="h-5 w-5" /> : <Settings2 aria-hidden="true" className="h-5 w-5" />}</button>
        </DialogTrigger>
        <DialogContent className="border-[#ded5c5] bg-[#fbf8f1] text-[#3c3a31]">
            <DialogHeader><DialogTitle className="font-serif text-xl text-[#31453b]">Ajustes da mesa</DialogTitle><DialogDescription className="text-[#5c5a50]">Valem para este navegador.</DialogDescription></DialogHeader>
            <div className="grid gap-3">
                <Choice title="Sons" text="Cartas, pedidos, a sua vez e o fim do tempo." checked={prefs.sound} disabled={prefs.silent} onChange={sound => { setPrefs({ sound }); if (sound) playSound('turn', prefs.volume); }} />
                <div className={`flex items-center gap-3 px-3 ${audible ? '' : 'opacity-60'}`}>
                    <label htmlFor={volumeId} className="font-semibold text-[#31453b]">Volume</label>
                    <input id={volumeId} type="range" min={10} max={100} step={10} value={Math.round(prefs.volume * 100)} disabled={!audible} aria-valuetext={`${Math.round(prefs.volume * 100)}%`} onChange={event => { const volume = Number(event.target.value) / 100; setPrefs({ volume }); playSound('answer', volume); }} className="h-11 min-w-0 flex-1 accent-[#31453b]" />
                    <span aria-hidden="true" className="w-11 text-right text-sm tabular-nums">{Math.round(prefs.volume * 100)}%</span>
                </div>
                <Choice title="Modo silencioso" text={phrases ? 'Sem sons e sem as frases do adversário.' : 'Sem nenhum som.'} checked={prefs.silent} onChange={silent => setPrefs({ silent })} />
                <Choice title="Dicas para quem está aprendendo" text="Uma linha de ajuda quando é a sua vez." checked={prefs.tips} onChange={tips => setPrefs({ tips })} />
            </div>
        </DialogContent>
    </Dialog>;
}
