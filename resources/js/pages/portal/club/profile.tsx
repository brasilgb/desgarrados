import { Link, useForm } from '@inertiajs/react';
import { ExternalLink, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import ClubShell, { ClubSection } from '@/components/club/club-shell';
import PlayerAvatar from '@/components/club/player-avatar';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NICKNAME_MAX, joinedLabel, nicknameProblem } from '@/lib/club/nickname';

type Profile = {
    nickname: string;
    joined_at: string | null;
    state_code: string | null;
    municipality_code: string | null;
    municipality_name: string | null;
    show_location: boolean;
    is_public: boolean;
    location: string | null;
};
type GameStat = { game: string; format: string; against_guests: boolean; played: number; won: number; completed: number; abandoned: number; points_for: number; points_against: number };
type Props = { gameStats: GameStat[]; historyDays: number; profile: Profile; states: { code: string; name: string }[]; municipalitiesAvailable: boolean };
type Municipality = { code: string; name: string };
type LoadState = 'idle' | 'loading' | 'ready' | 'error';

const fieldClass = 'min-h-12 w-full rounded-lg border border-[#cfc4b2] bg-white px-3.5 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#bb623e] disabled:cursor-not-allowed disabled:bg-stone-100';

/** The player's own profile: public nickname, optional UF and municipality, and privacy choices. */
export default function ClubProfile({ gameStats, historyDays, profile, states, municipalitiesAvailable }: Props) {
    const form = useForm({
        nickname: profile.nickname,
        state_code: profile.state_code ?? '',
        municipality_code: profile.municipality_code ?? '',
        show_location: profile.show_location,
        is_public: profile.is_public,
    });
    const { data, setData, errors, processing, recentlySuccessful, isDirty } = form;
    const [municipalities, setMunicipalities] = useState<Municipality[]>(profile.municipality_code && profile.municipality_name ? [{ code: profile.municipality_code, name: profile.municipality_name }] : []);
    const [loadState, setLoadState] = useState<LoadState>('idle');
    const nicknameHint = nicknameProblem(data.nickname);

    useEffect(() => {
        if (!data.state_code || !municipalitiesAvailable) {
            setMunicipalities([]);
            setLoadState('idle');

            return;
        }
        const controller = new AbortController();
        setLoadState('loading');
        fetch(`/localidades/municipios?state=${encodeURIComponent(data.state_code)}`, { headers: { Accept: 'application/json' }, signal: controller.signal })
            .then(response => response.ok ? response.json() : Promise.reject(new Error(String(response.status))))
            .then((payload: { municipalities: Municipality[] }) => { setMunicipalities(payload.municipalities); setLoadState('ready'); })
            .catch((error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) setLoadState('error'); });

        return () => controller.abort();
    }, [data.state_code, municipalitiesAvailable]);

    const stateName = states.find(state => state.code === data.state_code)?.name;
    const municipalityName = municipalities.find(item => item.code === data.municipality_code)?.name;
    const previewLocation = data.show_location ? (municipalityName ? `${municipalityName}/${data.state_code}` : data.state_code || null) : null;
    const joined = joinedLabel(profile.joined_at);

    return <ClubShell title="Meu perfil" nickname={profile.nickname}>
        <form onSubmit={event => { event.preventDefault(); form.patch('/clube/perfil', { preserveScroll: true }); }} noValidate>
            <ClubSection id="public-profile" title="Perfil público" description="Só o apelido, a data de ingresso e, se você quiser, a sua cidade aparecem para os outros jogadores. Nome e e-mail nunca aparecem.">
                <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
                    <div className="grid gap-5">
                        <div className="grid gap-2">
                            <label htmlFor="nickname" className="text-sm font-semibold text-stone-700">Apelido público</label>
                            <Input id="nickname" value={data.nickname} onChange={event => setData('nickname', event.target.value)} required maxLength={NICKNAME_MAX} autoCapitalize="none" spellCheck={false} aria-describedby="nickname-help" aria-invalid={errors.nickname || nicknameHint ? true : undefined} className="min-h-12 border-[#cfc4b2] bg-white text-base" />
                            <p id="nickname-help" className="text-xs text-stone-600">{nicknameHint ?? 'Letras sem acento, números e . _ - (de 3 a 20 caracteres).'}</p>
                            <InputError message={errors.nickname} />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
                            <div className="grid gap-2">
                                <label htmlFor="state_code" className="text-sm font-semibold text-stone-700">UF <span className="font-normal text-stone-500">(opcional)</span></label>
                                <select id="state_code" value={data.state_code} onChange={event => setData(values => ({ ...values, state_code: event.target.value, municipality_code: '' }))} aria-invalid={errors.state_code ? true : undefined} className={fieldClass}>
                                    <option value="">—</option>
                                    {states.map(state => <option key={state.code} value={state.code}>{state.code} · {state.name}</option>)}
                                </select>
                                <InputError message={errors.state_code} />
                            </div>
                            <div className="grid gap-2">
                                <label htmlFor="municipality_code" className="text-sm font-semibold text-stone-700">Município <span className="font-normal text-stone-500">(opcional)</span></label>
                                <select id="municipality_code" value={data.municipality_code} onChange={event => setData('municipality_code', event.target.value)} disabled={!data.state_code || !municipalitiesAvailable || loadState === 'loading' || loadState === 'error'} aria-describedby="municipality-help" aria-invalid={errors.municipality_code ? true : undefined} aria-busy={loadState === 'loading'} className={fieldClass}>
                                    <option value="">{loadState === 'loading' ? 'Carregando municípios…' : data.state_code ? 'Não informar' : 'Escolha a UF primeiro'}</option>
                                    {municipalities.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
                                </select>
                                <p id="municipality-help" role={loadState === 'error' ? 'alert' : undefined} className={`text-xs ${loadState === 'error' ? 'text-red-700' : 'text-stone-600'}`}>
                                    {!municipalitiesAvailable ? 'A lista de municípios ainda não está disponível. Você pode informar só a UF.'
                                        : loadState === 'error' ? 'Não foi possível carregar os municípios agora. Tente de novo mais tarde ou salve só a UF.'
                                            : stateName ? `Municípios de ${stateName}.` : 'Escolha a UF para ver os municípios.'}
                                </p>
                                <InputError message={errors.municipality_code} />
                            </div>
                        </div>
                    </div>
                    <aside aria-label="Prévia do perfil público" className="rounded-2xl border border-dashed border-[#cfc4b2] bg-white p-5 text-center">
                        <p className="text-xs font-bold uppercase tracking-widest text-[#9a4a2a]">Como os outros veem</p>
                        {data.is_public ? <>
                            <PlayerAvatar nickname={data.nickname || profile.nickname} size="lg" className="mx-auto mt-4" />
                            <p className="mt-3 break-words font-serif text-xl font-bold text-[#31453b]">{data.nickname || profile.nickname}</p>
                            {joined && <p className="mt-1 text-sm text-stone-600">No Clube desde {joined}</p>}
                            {previewLocation && <p className="mt-1 text-sm text-stone-600">{previewLocation}</p>}
                        </> : <p className="mt-4 text-sm leading-6 text-stone-600">Perfil oculto. A página pública do seu apelido não fica disponível, e você não aparece na classificação.</p>}
                    </aside>
                </div>
            </ClubSection>

            <ClubSection id="privacy" title="Privacidade" description="Você pode mudar essas escolhas quando quiser.">
                <fieldset className="grid gap-4">
                    <legend className="sr-only">Preferências de privacidade</legend>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e2d9c9] bg-white p-4">
                        <input type="checkbox" checked={data.is_public} onChange={event => setData('is_public', event.target.checked)} className="mt-1 size-5 shrink-0 accent-[#31453b]" />
                        <span><span className="block font-semibold text-[#31453b]">Perfil público visível</span><span className="block text-sm leading-6 text-stone-600">Outras pessoas podem abrir a página do seu apelido no Clube e ver você na classificação dos jogos.</span></span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e2d9c9] bg-white p-4">
                        <input type="checkbox" checked={data.show_location} onChange={event => setData('show_location', event.target.checked)} className="mt-1 size-5 shrink-0 accent-[#31453b]" />
                        <span><span className="block font-semibold text-[#31453b]">Mostrar UF e município no perfil</span><span className="block text-sm leading-6 text-stone-600">Desmarcado, a localização fica guardada só para você.</span></span>
                    </label>
                </fieldset>
            </ClubSection>

            <div className="sticky bottom-0 z-10 -mx-5 mt-6 flex flex-wrap items-center gap-3 border-t border-[#ded5c5] bg-[#f5f0e6]/95 px-5 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0">
                <Button type="submit" disabled={processing || !isDirty} className="min-h-12 bg-[#31453b] px-6 text-base font-semibold text-white hover:bg-[#26382f]">
                    {processing && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                    {processing ? 'Salvando…' : 'Salvar perfil'}
                </Button>
                <p role="status" aria-live="polite" className="text-sm text-[#31453b]">{recentlySuccessful ? 'Perfil salvo.' : ''}</p>
                {profile.is_public && <Link href={`/clube/jogadores/${encodeURIComponent(profile.nickname)}`} className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#31453b] underline">Ver perfil público<ExternalLink aria-hidden="true" className="size-4" /></Link>}
            </div>
        </form>

        <ClubSection id="online-games" title="Suas partidas online" description={`Só você vê estes totais. O histórico detalhado de cada partida é apagado depois de ${historyDays} dias; os totais ficam enquanto a conta existir.`}>
            {gameStats.length === 0 ? <p className="text-sm leading-6 text-stone-700">Nenhuma partida terminada ainda. <Link href="/jogos/mesas/nova" className="font-semibold text-[#31453b] underline">Abra uma mesa de truco</Link> e chame um amigo.</p>
                : <ul className="grid gap-3 sm:grid-cols-2">{gameStats.map(stat => <li key={`${stat.game}-${stat.format}-${stat.against_guests}`} className="rounded-xl border border-[#e2d9c9] bg-white p-4">
                    <p className="font-semibold text-[#31453b]">{stat.game}</p>
                    <p className="text-sm text-stone-600">{stat.format} · {stat.against_guests ? 'com convidados na mesa' : 'só com jogadores do clube'}</p>
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-center">{[['Partidas', stat.played], ['Vitórias', stat.won], ['Derrotas', stat.played - stat.won]].map(([label, value]) => <div key={label} className="flex flex-col-reverse"><dt className="text-xs text-stone-600">{label}</dt><dd className="font-serif text-2xl font-bold tabular-nums text-[#31453b]">{value}</dd></div>)}</dl>
                    <p className="mt-3 text-sm text-stone-700">Tentos: {stat.points_for} a favor, {stat.points_against} contra.{stat.abandoned > 0 && ` Abandonos: ${stat.abandoned}.`}</p>
                </li>)}</ul>}
        </ClubSection>
    </ClubShell>;
}
