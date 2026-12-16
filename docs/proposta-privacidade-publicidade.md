# Texto de privacidade para publicidade

**Situação: texto aprovado pelo responsável do projeto em 16/12/2026** e colocado na Política de Privacidade (`resources/js/components/legal/advertising-policy.tsx`). Mudar o que ele diz exige nova aprovação. `LEGAL_ADS_APPROVED=false` volta ao texto anterior e bloqueia os anúncios. A publicidade continua desativada. Recomenda-se revisão por advogado.

## Decisões

| Decisão | Situação |
| --- | --- |
| Público menor de idade | **Decidido em 16/12/2026:** páginas de jogos sem anúncios |
| Visitantes da Europa, Reino Unido e Suíça | **Decidido em 16/12/2026:** sem anúncios para eles, nem para o resto da Europa |
| Contribuições da comunidade | **Decidido em 16/12/2026:** sem anúncios nessas páginas. Os termos aceitos “não autorizam exploração comercial” |
| Redes de terceiros no AdSense | **Em aberto.** Recomendação: desativar na conta. Se ficarem ligadas, a política precisa listar cada uma |
| Data de vigência e canal do controlador | **Em aberto.** Definir antes da produção |

## Texto aprovado

### Substituir, em “Compartilhamento, serviços externos e transferências”

Trecho atual: “A auditoria do código da aplicação não encontrou analytics, pixels publicitários ou tags opcionais de terceiros. Isso não comprova a configuração da hospedagem, CDN, DNS, proxy ou serviços externos à aplicação.”

> O portal pode exibir anúncios do Google AdSense, serviço do Google. Eles só são carregados depois que você permite. A partir daí, o seu navegador se conecta aos servidores do Google, que recebem o endereço IP, dados do navegador e do aparelho, a página visitada e os cookies descritos abaixo. Esse tratamento pode ocorrer fora do Brasil. O Google explica como usa esses dados em [policies.google.com/technologies/partner-sites](https://policies.google.com/technologies/partner-sites). O Desgarrados não envia ao Google nome, e-mail, apelido, conteúdo de formulários nem o município escolhido.
>
> Não usamos ferramentas de análise de audiência.

### Acrescentar, em “Cookies, armazenamento e registros técnicos”

> **Cookies de publicidade.** Não são necessários para usar o portal e dependem da sua permissão. Se você não responder ou recusar, nenhum anúncio é carregado e nada muda nos jogos, nas ferramentas e nas leituras.
>
> Pedimos ao Google somente anúncios **não personalizados**, escolhidos pelo assunto da página e pela localização aproximada, não pelo seu histórico. Mesmo assim, esses anúncios usam cookies para limitar repetições e contar exibições. Por isso pedimos a sua permissão também para eles.
>
> **Como mudar de ideia.** Use “Preferências de publicidade”, no rodapé de qualquer página. Você pode permitir ou retirar a permissão quando quiser, sem custo e com a mesma facilidade. Depois da retirada, as próximas páginas não carregam anúncios. Cookies que o Google já gravou podem ser apagados nas configurações do navegador. A sua escolha fica guardada por seis meses, no cookie `desgarrados_ads`; depois perguntamos de novo.
>
> **Base legal:** consentimento (art. 7º, I, da Lei Geral de Proteção de Dados Pessoais).
>
> Você também pode ajustar a publicidade do Google em [adssettings.google.com](https://adssettings.google.com).

### Acrescentar, em “Conservação, segurança e crianças e adolescentes”

> Não usamos perfis de crianças ou adolescentes para publicidade e não pedimos anúncios personalizados para nenhum visitante. As páginas de jogos não têm anúncios.

Na mesma seção de cookies, saiu a frase “A auditoria de código não encontrou analytics, pixels publicitários nem tags opcionais de terceiros”, que contradiria o texto novo.

### Aviso de cookies

O texto já preparado serve: “Com a sua permissão, o Google AdSense também usa cookies para mostrar anúncios não personalizados. O portal funciona igual nas duas escolhas.”, com os botões “Só os necessários” e “Permitir anúncios”, do mesmo tamanho e cor.

## Por que assim

- **Anúncio não personalizado não dispensa consentimento.** O Google informa que eles [ainda usam cookies](https://support.google.com/adsense/answer/9007336?hl=en), para limite de frequência e relatórios. A ANPD, no [guia de cookies](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf), classifica cookies de publicidade como não necessários, diz que o legítimo interesse dificilmente serve para eles e pede um modo simples e gratuito de revogar.
- **CMP certificada.** [Exigida pelo Google](https://support.google.com/adsense/answer/13554116?hl=en), com o padrão TCF da IAB, para anúncios *personalizados* no Espaço Econômico Europeu, Reino Unido (desde 16/01/2024) e Suíça (desde 31/07/2024). O portal só pede não personalizados, então essa regra não o alcança diretamente. Mas a [política de consentimento da União Europeia](https://support.google.com/adsense/answer/7670013?hl=en) também pede consentimento para cookies onde a lei exigir, e o aviso do portal não é uma CMP certificada. Para o público brasileiro, o Google não exige CMP certificada.
- **Crianças e adolescentes.** O art. 22 da Lei 15.211/2025 proíbe perfis para dirigir publicidade a esse público, em serviços de acesso provável por ele. O Google oferece [marcação por idade nos pedidos](https://support.google.com/adsense/answer/3248194?hl=en).
- **Conteúdo obrigatório.** O [AdSense exige](https://support.google.com/adsense/answer/1348695?hl=pt-BR) que a política fale dos cookies de terceiros, do uso deles em anúncios e de como desativar a personalização.

Páginas consultadas em 16/12/2026.

## O que o código já faz

| Promessa do texto | Situação |
| --- | --- |
| Nada do Google antes da permissão | Pronto, decidido no servidor e testado |
| Recusar é tão fácil quanto aceitar | Pronto |
| Mudar ou retirar pelo rodapé | Pronto, aparece quando há anúncios |
| Só anúncios não personalizados | Pronto |
| Seis meses de validade | Pronto |
| Jogos sem anúncios | Pronto: não há espaço nas páginas de jogos |
| Sem anúncios para Europa, Reino Unido e Suíça | Pronto no portal, pelo país que o servidor informa. Falta configurar `ADS_COUNTRY_HEADER` na produção; sem isso, ninguém vê anúncios |
| Sem anúncios nas contribuições | Pronto, decidido no servidor e testado |

## Antes de ligar a publicidade

1. Resolver as decisões em aberto.
2. Seguir a lista de `docs/publicidade.md`.
