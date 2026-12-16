# Publicidade (Google AdSense)

Preparada na DESG-17 e **desativada**. Nenhum anúncio real, nem script do Google, é carregado enquanto faltar qualquer item da lista abaixo.

## O que precisa estar cumprido

1. Chave geral ligada em `/admin/publicidade`.
2. ID do publicador (`pub-` e 16 números) da conta real.
3. Ao menos um espaço ativo, com o identificador do bloco (10 números).
4. Texto de privacidade sobre publicidade aprovado: **cumprido em 16/12/2026**. `LEGAL_ADS_APPROVED=false` esconde o texto e bloqueia os anúncios.
5. País do visitante informado pelo servidor, em `ADS_COUNTRY_HEADER` (veja “Países”).
6. Portal em produção. No ambiente local nada é carregado, mesmo com todo o resto.
7. Permissão do visitante no aviso de cookies. Sem resposta ou com recusa, a página nem menciona os espaços.

A regra fica em `App\Support\Ads\AdSettings::forVisitor`, no servidor. O painel guarda só identificadores e chaves (em `portal_settings`), nunca código.

## Espaços

A lista está em `App\Support\Ads\AdPlacements` e em `resources/js/lib/ads/placements.ts`; um teste compara as duas. Para criar um espaço, acrescente nos dois e use `<AdSlot placement="..." />`, o único componente de anúncio do portal.

- Altura fixa e largura da página: o espaço é reservado desde o servidor. Faixa de 100 px no celular e 90 px no computador; bloco de 250 px; coluna de 600 px.
- O pedido é feito quando o espaço chega perto da tela, uma vez por visita à página. Não há atualização automática.
- As colunas laterais só fazem pedido onde são visíveis.
- Anúncio não preenchido ou bloqueado: o espaço some se ainda estiver abaixo da tela; se já apareceu, fica vazio, para o texto não pular.
- **Páginas de jogos não têm espaço de anúncio**, do catálogo às mesas. Nada dentro de calculadoras e formulários.
- **Contribuições da comunidade não têm anúncios.** Vale para texto enviado e para página que usa foto enviada (`Publication::hasContribution`), mesmo que o texto mude de classificação no painel. Na home, não há anúncio ao lado das histórias.
- Mantenha os **anúncios automáticos** desligados na conta do AdSense: eles escolhem o lugar sozinhos e ignorariam essas regras.

## Consentimento e público jovem

O cookie `desgarrados_ads` guarda a escolha por seis meses. O rodapé ganha “Preferências de publicidade” quando há anúncios. Todos os pedidos são de anúncios **não personalizados** (`requestNonPersonalizedAds`). Por decisão do responsável, os jogos ficam sem anúncios; a marcação por idade do Google (`data-tag-for-age-treatment`) não é usada.

Anúncio não personalizado **não dispensa** o consentimento: ele ainda usa cookies. O aviso do portal não é uma plataforma de consentimento (CMP) certificada pelo Google. O texto aprovado da política, as fontes e as decisões em aberto estão em [proposta-privacidade-publicidade.md](proposta-privacidade-publicidade.md).

## Países

Por decisão do responsável (16/12/2026), **não há anúncios para a Europa, o Reino Unido e a Suíça**. A lista está em `App\Support\Ads\AdCountries`: toda a Europa e os territórios em que as regras da União Europeia ou do Reino Unido podem valer, como a Guiana Francesa. Nesses países, o portal nem pergunta sobre anúncios.

O portal não descobre o país sozinho nem consulta serviços externos. Ele lê, em cada pedido, o cabeçalho indicado em `ADS_COUNTRY_HEADER`, com o código de duas letras, e não guarda esse dado. **Sem o cabeçalho, ou com país desconhecido, ninguém vê anúncios.** Duas formas de preencher, a escolher conforme a hospedagem:

- **Cloudflare**, com o proxy e a geolocalização por IP ligados: `ADS_COUNTRY_HEADER=CF-IPCountry`.
- **Nginx com uma base de países por IP** (módulo `geoip2`): `fastcgi_param HTTP_X_VISITOR_COUNTRY $geoip2_country_code;` e `ADS_COUNTRY_HEADER=X-Visitor-Country`. O Nginx precisa sempre escrever o valor, e a base precisa ser atualizada.

Depois de configurar, confira com acessos do Brasil e de um país bloqueado. A localização por IP pode errar, principalmente com VPN.

## Direitos autorais

Anúncio torna a página comercial. Só publique o que a [política editorial](politica-editorial.md) permite; licenças `NC` são recusadas. Os termos de contribuição atuais não autorizam exploração comercial: por isso essas páginas não têm anúncios.

## `/ads.txt`

Responde com a linha do publicador em produção, com a chave geral ligada e o ID informado; nos outros casos, 404. Não exige espaço ativo, porque o Google confere o arquivo durante a análise do site.

## Prévia

“Ligar a prévia”, em `/admin/publicidade`, mostra caixas em todos os espaços, só na sessão daquele administrador.

## Políticas consultadas em 16/12/2026

- [Posição de anúncios](https://support.google.com/adsense/answer/1346295?hl=pt-BR): rótulo “Publicidade” ou “Links Patrocinados”; 150 px entre anúncios e jogos.
- [Anúncios em páginas de jogos](https://support.google.com/adsense/answer/2768340?hl=pt-BR)
- [Anúncios não preenchidos](https://support.google.com/adsense/answer/10762946?hl=pt-BR)
- [Código para anúncios não personalizados](https://support.google.com/adsense/answer/9042142?hl=en)
- [Tratamento por idade](https://support.google.com/adsense/answer/3248194?hl=en)
- [Arquivo ads.txt](https://support.google.com/adsense/answer/12171612?hl=pt-BR)
