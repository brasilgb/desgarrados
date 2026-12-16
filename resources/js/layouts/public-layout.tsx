import { Head, Link, usePage } from '@inertiajs/react';
import { ChevronDown, Compass, Fence, HandHeart, Menu, X } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { useEffect, useRef, useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import PortalSearch from '@/components/portal-search';
import PortalLocation from '@/components/portal-location';
import { useSupportAvailable } from '@/components/support-nudge';
import PublicToaster from '@/components/public-toaster';
import { useCultureLinks } from '@/hooks/use-culture-links';
import { useNavigation } from '@/hooks/use-navigation';
import { chooseAds } from '@/lib/ads/consent';
import type { AdsProps } from '@/lib/ads/placements';
import { CULTURAL_REGION, landLinks, sectionIcons } from '@/lib/public-navigation';

type Props = { portalSettings?: Record<string, string | null>; ads?: AdsProps };

const footerColumn = 'flex flex-col text-[#f3e2c3] [&>*]:inline-flex [&>*]:min-h-11 [&>*]:min-w-11 [&>*]:items-center [&>*]:self-start hover:[&>*]:underline';

export default function PublicLayout({ children }: PropsWithChildren) {
    const { props, url } = usePage<Props>();
    const settings = props.portalSettings ?? {};
    const currentUrl = url.split('?')[0];
    const cultureLinks = useCultureLinks();
    const { culturalSections, areas } = useNavigation();
    const supportAvailable = useSupportAvailable();
    // Real ads exist (production, configured and approved): the visitor chooses before anything from Google loads.
    const askAds = Boolean(props.ads && !props.ads.preview);
    const adsChoice = props.ads?.consent ?? null;
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [openDesktopMenu, setOpenDesktopMenu] = useState<'culture' | 'land' | null>(null);
    const [openMobileGroup, setOpenMobileGroup] = useState<'culture' | 'land' | null>(null);
    // Rendered by the server too: it paints with the page instead of popping up after the scripts.
    const [showCookieNotice, setShowCookieNotice] = useState(!askAds || adsChoice === null);
    const headerRef = useRef<HTMLElement>(null);
    const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
    const cultureMenuButtonRef = useRef<HTMLButtonElement>(null);
    const landMenuButtonRef = useRef<HTMLButtonElement>(null);
    const cultureIsActive = currentUrl === CULTURAL_REGION || currentUrl.startsWith(`${CULTURAL_REGION}/`) || currentUrl.startsWith('/cadernos/') || currentUrl === '/ditados';
    const areaIsActive = (href: string) => currentUrl === href || currentUrl.startsWith(`${href}/`);
    // Overview, then the sections with texts, then the notebooks: the same list on every screen.
    const cultureMenu = (linkClass: string, onClick?: () => void) => <>
        <Link href={CULTURAL_REGION} onClick={onClick} aria-current={currentUrl === CULTURAL_REGION ? 'page' : undefined} className={`${linkClass} font-semibold`}><Compass aria-hidden="true" className="size-4 shrink-0 text-terracota-escura"/><span className="min-w-0">Toda a Cultura Regional</span></Link>
        {culturalSections.map(item => { const Icon = sectionIcons[item.slug] ?? Compass; return <Link key={item.href} href={item.href} onClick={onClick} aria-current={currentUrl === item.href ? 'page' : undefined} className={linkClass}><Icon aria-hidden="true" className="size-4 shrink-0 text-terracota-escura"/><span className="min-w-0">{item.title}</span></Link>; })}
        {cultureLinks.length > 0 && <p className="col-span-full mt-1 px-3 pt-2 text-xs font-bold uppercase tracking-widest text-stone-600">Cadernos</p>}
        {cultureLinks.map(item => <Link href={item.href} key={item.href} onClick={onClick} aria-current={currentUrl === item.href ? 'page' : undefined} className={linkClass}><item.icon aria-hidden="true" className="size-4 shrink-0 text-terracota-escura"/><span className="min-w-0">{item.label}</span></Link>)}
    </>;
    const landIsActive = currentUrl.startsWith('/minha-regiao') || currentUrl.startsWith('/nossa-terra') || currentUrl.startsWith('/calendario-rural') || currentUrl.startsWith('/agenda-regional');

    useEffect(() => {
        setOpenDesktopMenu(null);
        setOpenMobileGroup(null);
        setMobileMenuOpen(false);
    }, [currentUrl]);

    useEffect(() => {
        if (askAds) {
            setShowCookieNotice(adsChoice === null);
            return;
        }
        try {
            setShowCookieNotice(localStorage.getItem('desgarrados-cookie-choice') !== 'essential-only');
        } catch {
            setShowCookieNotice(true);
        }
    }, [askAds, adsChoice]);

    function answerAds(choice: 'granted' | 'denied') {
        acceptEssentialCookies();
        chooseAds(choice, adsChoice);
    }

    function acceptEssentialCookies() {
        try { localStorage.setItem('desgarrados-cookie-choice', 'essential-only'); } catch { /* keep notice dismissible when storage is blocked */ }
        setShowCookieNotice(false);
    }

    useEffect(() => {
        function closeMenusFromOutside(event: PointerEvent) {
            if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
                setOpenDesktopMenu(null);
                setOpenMobileGroup(null);
                setMobileMenuOpen(false);
            }
        }

        document.addEventListener('pointerdown', closeMenusFromOutside);

        return () => document.removeEventListener('pointerdown', closeMenusFromOutside);
    }, []);

    function closeMenusFromKeyboard(event: React.KeyboardEvent<HTMLElement>) {
        if (event.key !== 'Escape') return;

        if (mobileMenuOpen) {
            setMobileMenuOpen(false);
            setOpenMobileGroup(null);
            mobileMenuButtonRef.current?.focus();
            return;
        }

        if (openDesktopMenu) {
            setOpenDesktopMenu(null);
            (openDesktopMenu === 'culture' ? cultureMenuButtonRef : landMenuButtonRef).current?.focus();
        }
    }

    return <div className="min-h-screen bg-creme text-grafite">
        <PublicToaster />
        <Head>
            <meta name="theme-color" content="#204c3c" />
            <meta head-key="description" name="description" content={settings.portal_description ?? 'Memórias, causos e cultura de quem leva sua terra natal consigo.'} />
        </Head>
        <header ref={headerRef} onKeyDown={closeMenusFromKeyboard} className="sticky top-0 z-30 border-b border-linha bg-creme/95 backdrop-blur landscape-short:static">
            <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center gap-3 px-4 py-2 sm:px-5">
                <Link href="/" aria-label={`${settings.portal_name ?? 'Desgarrados'}, página inicial`} className="mr-auto flex shrink-0 items-center gap-2 font-serif text-xl font-black tracking-tight text-mate sm:text-2xl">
                    {settings.logo_path ? <><img src={`/storage/${settings.logo_path}`} alt={settings.portal_name ?? 'Desgarrados'} onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/images/brand/logo-lockup.png'; }} className="h-9 max-w-32 object-contain" />{settings.portal_name ?? 'Desgarrados'}</> : settings.portal_name && settings.portal_name !== 'Desgarrados' ? <><span className="flex h-9 w-9 items-center justify-center rounded-full border border-terracota"><AppLogoIcon className="size-7 object-contain" /></span>{settings.portal_name}<span className="-ml-2 text-terracota-escura">.</span></> : <img src="/images/brand/logo-lockup-180.webp" width={180} height={141} alt="Desgarrados" className="h-11 w-[3.5rem] object-contain md:h-12 md:w-[3.85rem]" />}
                </Link>
                <nav id="desktop-navigation" aria-label="Navegação principal" className="hidden items-center gap-1 text-sm font-semibold xl:flex 2xl:gap-0">
                    <Link href="/" aria-current={currentUrl === '/' ? 'page' : undefined} className={`hidden items-center 2xl:inline-flex rounded-full min-h-11 px-3 py-2 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota ${currentUrl === '/' ? 'bg-areia text-terracota-escura' : ''}`}>Início</Link>
                    <div className="relative">
                        <button ref={cultureMenuButtonRef} type="button" aria-expanded={openDesktopMenu === 'culture'} aria-controls="desktop-culture-menu" onClick={() => setOpenDesktopMenu(openDesktopMenu === 'culture' ? null : 'culture')} className={`inline-flex items-center gap-1 rounded-full min-h-11 px-3 py-2 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota ${cultureIsActive ? 'bg-areia text-terracota-escura' : ''}`}>
                            Cultura Regional <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${openDesktopMenu === 'culture' ? 'rotate-180' : ''}`} />
                        </button>
                        <div id="desktop-culture-menu" hidden={openDesktopMenu !== 'culture'} className="absolute left-0 top-full z-40 mt-2 grid w-[32rem] grid-cols-2 gap-1 rounded-2xl border border-linha bg-papel p-3 shadow-xl">
                            {cultureMenu('flex min-w-0 items-center gap-3 rounded-xl px-4 py-3 text-mate transition-colors duration-200 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota')}
                        </div>
                    </div>
                    {/* Areas that come and go (agenda, flavours) join the bar on wide screens; below that they stay in "Nossa Terra" and in the phone menu. */}
                    {areas.map(item => <Link key={item.href} href={item.href} aria-current={currentUrl === item.href ? 'page' : undefined} className={`${item.when ? 'hidden 2xl:inline-flex' : 'inline-flex'} items-center rounded-full min-h-11 px-3 py-2 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota ${areaIsActive(item.href) ? 'bg-areia text-terracota-escura' : ''}`}>{item.label}</Link>)}
                    <div className="relative">
                        <button ref={landMenuButtonRef} type="button" aria-expanded={openDesktopMenu === 'land'} aria-controls="desktop-land-menu" onClick={() => setOpenDesktopMenu(openDesktopMenu === 'land' ? null : 'land')} className={`inline-flex items-center gap-1 rounded-full min-h-11 px-3 py-2 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota ${landIsActive ? 'bg-areia text-terracota-escura' : ''}`}>
                            Nossa Terra <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${openDesktopMenu === 'land' ? 'rotate-180' : ''}`} />
                        </button>
                        <div id="desktop-land-menu" hidden={openDesktopMenu !== 'land'} className="absolute left-0 top-full z-40 mt-2 grid w-[32rem] grid-cols-2 gap-1 rounded-2xl border border-linha bg-papel p-3 shadow-xl">
                            {landLinks.map(item => <Link href={item.href} key={item.href} aria-current={currentUrl === item.href ? 'page' : undefined} className="flex min-w-0 items-start gap-3 rounded-xl px-4 py-3 text-mate transition-colors duration-200 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota"><item.icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-terracota-escura"/><span className="min-w-0"><span className="block font-semibold">{item.label}</span>{item.description && <span className="mt-0.5 block text-xs font-normal text-stone-600">{item.description}</span>}</span></Link>)}
                        </div>
                    </div>
                    <Link href="/sobre" aria-label="Sobre o Desgarrados" aria-current={currentUrl === '/sobre' ? 'page' : undefined} className={`hidden items-center 2xl:inline-flex rounded-full min-h-11 px-3 py-2 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota ${currentUrl === '/sobre' ? 'bg-areia text-terracota-escura' : ''}`}>Sobre</Link>
                </nav>
                <PortalSearch />
                <PortalLocation />
                <Link href="/contribua" className="hidden min-h-11 items-center rounded-full bg-terracota px-4 text-sm font-semibold text-white transition-colors hover:bg-terracota-escura md:inline-flex">Compartilhe uma história</Link>
                <Link href="/login" aria-label="Acesso da redação" title="Acesso da redação" className="hidden size-11 items-center justify-center rounded-full text-stone-600 transition-colors hover:bg-areia hover:text-mate focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota md:inline-flex"><Fence aria-hidden="true" className="size-5 text-terracota-escura"/></Link>
                <button ref={mobileMenuButtonRef} type="button" aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation" onClick={() => setMobileMenuOpen(value => !value)} className="inline-flex size-11 items-center justify-center rounded-lg border border-linha-forte focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota xl:hidden">
                    {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
                <nav id="mobile-navigation" aria-label="Navegação para celular" hidden={!mobileMenuOpen} className="order-4 grid max-h-[calc(100dvh-4rem)] w-full gap-1 overflow-y-auto border-t border-linha py-2 xl:hidden">
                    <Link href="/" onClick={() => setMobileMenuOpen(false)} aria-current={currentUrl === '/' ? 'page' : undefined} className={`rounded-lg px-3 py-3 text-sm font-semibold ${currentUrl === '/' ? 'bg-areia text-terracota-escura' : 'hover:bg-areia'}`}>Início</Link>
                    <section className="rounded-xl border border-linha bg-papel">
                        <button type="button" aria-expanded={openMobileGroup === 'culture'} aria-controls="mobile-culture-links" onClick={() => setOpenMobileGroup(openMobileGroup === 'culture' ? null : 'culture')} className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota ${cultureIsActive ? 'text-terracota-escura' : ''}`}>Cultura Regional<ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${openMobileGroup === 'culture' ? 'rotate-180' : ''}`} /></button>
                        <div id="mobile-culture-links" hidden={openMobileGroup !== 'culture'} className="grid grid-cols-1 gap-1 border-t border-[#e6ddce] p-2 sm:grid-cols-2">{cultureMenu('flex min-w-0 items-center gap-3 rounded-lg px-3 py-3 text-sm transition-colors duration-200 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota', () => setMobileMenuOpen(false))}</div>
                    </section>
                    {areas.map(item => <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} aria-current={currentUrl === item.href ? 'page' : undefined} className={`rounded-lg px-3 py-3 text-sm font-semibold ${areaIsActive(item.href) ? 'bg-areia text-terracota-escura' : 'hover:bg-areia'}`}>{item.label}</Link>)}
                    <section className="rounded-xl border border-linha bg-papel">
                        <button type="button" aria-expanded={openMobileGroup === 'land'} aria-controls="mobile-land-links" onClick={() => setOpenMobileGroup(openMobileGroup === 'land' ? null : 'land')} className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota ${landIsActive ? 'text-terracota-escura' : ''}`}>Nossa Terra<ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${openMobileGroup === 'land' ? 'rotate-180' : ''}`} /></button>
                        <div id="mobile-land-links" hidden={openMobileGroup !== 'land'} className="grid grid-cols-1 gap-1 border-t border-[#e6ddce] p-2">{landLinks.map(item => <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} aria-current={currentUrl === item.href ? 'page' : undefined} className="flex min-w-0 items-start gap-3 rounded-lg px-3 py-3 text-sm transition-colors duration-200 hover:bg-areia focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracota"><item.icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-terracota-escura"/><span className="min-w-0"><span className="block font-semibold">{item.label}</span>{item.description && <span className="mt-0.5 block text-xs text-stone-600">{item.description}</span>}</span></Link>)}</div>
                    </section>
                    <Link href="/sobre" onClick={() => setMobileMenuOpen(false)} aria-current={currentUrl === '/sobre' ? 'page' : undefined} className={`rounded-lg px-3 py-3 text-sm font-semibold ${currentUrl === '/sobre' ? 'bg-areia text-terracota-escura' : 'hover:bg-areia'}`}>Sobre o Desgarrados</Link>
                    <Link href="/contribua" onClick={() => setMobileMenuOpen(false)} className="rounded-lg bg-terracota px-3 py-3 text-center text-sm font-semibold text-white">Compartilhe uma história</Link>
                    {supportAvailable && <Link href="/apoie" onClick={() => setMobileMenuOpen(false)} aria-current={currentUrl === '/apoie' ? 'page' : undefined} className="inline-flex min-h-11 items-center gap-2 px-3 py-2 text-sm"><HandHeart aria-hidden="true" className="size-4 text-terracota-escura"/>Apoie o Desgarrados</Link>}
                    <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="inline-flex min-h-11 items-center gap-2 px-3 py-2 text-sm"><Fence aria-hidden="true" className="size-4 text-terracota-escura"/>Acesso da redação</Link>
                </nav>
            </div>
        </header>
        {props.ads?.preview && <section aria-label="Prévia de publicidade" className="border-b border-stone-400 bg-stone-100 px-4 py-2 text-center text-sm text-stone-800">Prévia dos espaços de publicidade, só para você. <Link href="/admin/publicidade" className="font-semibold underline">Voltar à configuração</Link></section>}
        <main>{children}</main>
        <footer className="mt-14 bg-mate pb-6 pt-9 text-sm text-creme">
            <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-6 px-4 sm:px-5 lg:grid-cols-[1.2fr_2fr]">
                <div><p className="font-serif text-xl font-bold">{settings.portal_name ?? 'Desgarrados'}</p><p className="mt-1.5 max-w-md leading-6 text-[#dbe5d6]">{settings.portal_description ?? 'Para quem partiu, para quem ficou e para quem nunca deixou de pertencer.'}</p>{settings.institutional_intro && <p className="mt-2 max-w-md text-xs leading-5 text-[#c5d2c4]">{settings.institutional_intro}</p>}</div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
                    <nav aria-label="Explorar" className={footerColumn}><Link href={CULTURAL_REGION}>Cultura Regional</Link><Link href="/jogos">Jogos</Link><Link href="/ferramentas">Ferramentas</Link><Link href="/nossa-terra">Nossa Terra</Link></nav>
                    <nav aria-label="Sobre o portal" className={footerColumn}><Link href="/sobre">Sobre</Link><Link href="/proposta-cultural">Proposta cultural</Link><Link href="/contato">Contato</Link>{supportAvailable && <Link href="/apoie">Apoie o Desgarrados</Link>}{settings.instagram_url && <a href={settings.instagram_url} rel="noreferrer" target="_blank">Instagram ↗</a>}{settings.facebook_url && <a href={settings.facebook_url} rel="noreferrer" target="_blank">Facebook ↗</a>}{settings.youtube_url && <a href={settings.youtube_url} rel="noreferrer" target="_blank">YouTube ↗</a>}</nav>
                    <nav aria-label="Termos e privacidade" className={`${footerColumn} col-span-2 grid! grid-cols-2 gap-x-4 sm:col-span-1 sm:flex!`}><Link href="/termos-de-uso">Termos de Uso</Link><Link href="/politica-de-privacidade">Privacidade</Link><Link href="/politica-de-privacidade#cookies">Cookies e preferências</Link><Link href="/termos-de-contribuicao">Termos de envio</Link><Link href="/direitos-autorais">Direitos autorais</Link>{askAds && <button type="button" onClick={() => setShowCookieNotice(true)} className="cursor-pointer text-left">Preferências de publicidade</button>}</nav>
                </div>
            </div>
            <div className="mx-auto max-w-7xl px-4 sm:px-5"><div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 border-t border-white/15 pt-3 text-xs text-[#c5d2c4]">
                <span>© {new Date().getFullYear()} {settings.portal_name ?? 'Desgarrados'} · Cultura e memória em movimento.</span>
                <a href="https://abrasilsistemas.com.br" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline decoration-white/30 underline-offset-4 hover:text-white">Desenvolvido por ABrasil Sistemas ↗</a>
            </div></div>
        </footer>
        {showCookieNotice && <div data-cookie-notice={askAds ? 'ads' : 'essential'} role="dialog" aria-label="Preferências de cookies" aria-describedby="cookie-notice-description" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border border-linha bg-papel p-5 text-grafite shadow-2xl sm:inset-x-5 sm:bottom-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-serif text-lg font-bold text-mate">Cookies e armazenamento</h2><p id="cookie-notice-description" className="mt-1 max-w-xl text-sm leading-5 text-stone-700">Usamos cookies necessários para sessão e segurança, além de armazenamento local para preferências. {askAds ? 'Com a sua permissão, o Google AdSense também usa cookies para mostrar anúncios não personalizados. O portal funciona igual nas duas escolhas.' : 'Não usamos cookies de publicidade ou analytics.'}</p><Link href="/politica-de-privacidade#cookies" className="inline-flex min-h-11 items-center text-sm font-semibold text-terracota-escura underline">Saiba mais</Link></div>{askAds ? <div className="flex shrink-0 flex-col gap-2"><button type="button" onClick={() => answerAds('denied')} className="min-h-11 rounded-lg bg-mate px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota">Só os necessários</button><button type="button" onClick={() => answerAds('granted')} className="min-h-11 rounded-lg bg-mate px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota">Permitir anúncios</button></div> : <button type="button" onClick={acceptEssentialCookies} className="shrink-0 rounded-lg bg-mate min-h-11 px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracota">Continuar com cookies necessários</button>}</div>
        </div>}
    </div>;
}
