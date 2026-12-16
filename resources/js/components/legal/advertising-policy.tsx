/**
 * Parts of the privacy policy about advertising. Approved on 2026-12-16 (docs/proposta-privacidade-publicidade.md):
 * changing what they say needs a new approval.
 */
const ExternalLink = ({ href, children }: { href: string; children: string }) => <a className="underline" href={href} target="_blank" rel="noreferrer">{children}</a>;

export function AdvertisingSharing() {
    return <>
        <p>O portal pode exibir anúncios do Google AdSense, serviço do Google. Eles só são carregados depois que você permite. A partir daí, o seu navegador se conecta aos servidores do Google, que recebem o endereço IP, dados do navegador e do aparelho, a página visitada e os cookies descritos abaixo. Esse tratamento pode ocorrer fora do Brasil. O Google explica como usa esses dados em <ExternalLink href="https://policies.google.com/technologies/partner-sites">policies.google.com/technologies/partner-sites</ExternalLink>. O Desgarrados não envia ao Google nome, e-mail, apelido, conteúdo de formulários nem o município escolhido.</p>
        <p>Não usamos ferramentas de análise de audiência.</p>
    </>;
}

export function AdvertisingCookies() {
    return <div className="mt-3 space-y-3">
        <p><strong>Cookies de publicidade.</strong> Não são necessários para usar o portal e dependem da sua permissão. Se você não responder ou recusar, nenhum anúncio é carregado e nada muda nos jogos, nas ferramentas e nas leituras.</p>
        <p>Pedimos ao Google somente anúncios <strong>não personalizados</strong>, escolhidos pelo assunto da página e pela localização aproximada, não pelo seu histórico. Mesmo assim, esses anúncios usam cookies para limitar repetições e contar exibições. Por isso pedimos a sua permissão também para eles.</p>
        <p><strong>Como mudar de ideia.</strong> Use “Preferências de publicidade”, no rodapé de qualquer página. Você pode permitir ou retirar a permissão quando quiser, sem custo e com a mesma facilidade. Depois da retirada, as próximas páginas não carregam anúncios. Cookies que o Google já gravou podem ser apagados nas configurações do navegador. A sua escolha fica guardada por seis meses, no cookie <code>desgarrados_ads</code>; depois perguntamos de novo.</p>
        <p><strong>Base legal:</strong> consentimento (art. 7º, I, da Lei Geral de Proteção de Dados Pessoais).</p>
        <p>Você também pode ajustar a publicidade do Google em <ExternalLink href="https://adssettings.google.com">adssettings.google.com</ExternalLink>.</p>
    </div>;
}

export function AdvertisingMinors() {
    return <p>Não usamos perfis de crianças ou adolescentes para publicidade e não pedimos anúncios personalizados para nenhum visitante. As páginas de jogos não têm anúncios.</p>;
}
