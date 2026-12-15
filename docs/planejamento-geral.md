# Planejamento geral do Desgarrados

Atualizado na DESG-08.1 (15/12/2026). Lista o que está previsto depois das etapas já entregues, sem compromisso de data. **Nada aqui está implementado**; cada item vira uma etapa DESG própria, com homologação antes da seguinte.

## Princípios

- O portal continua **gratuito**: conteúdos, ferramentas e jogos individuais não exigem cadastro nem pagamento.
- O apoio financeiro voluntário (`/apoie`, DESG-08.1) ajuda a pagar infraestrutura e desenvolvimento e **não dá vantagens** em jogos, rankings, campeonatos ou conteúdos.
- Sem anúncios na mesa de jogo, sem apostas e sem créditos de jogo.

## Jogos

Detalhes técnicos em `docs/plataforma-jogos.md` (seção 12).

1. Multiplayer individual (Truco 1×1 online).
2. Duplas e trios (Truco 2×2 e 3×3, formato MTG).
3. Ranking e campeonatos.
4. Canastra online.

## Comunicação e divulgação

- **Redes sociais oficiais:** criar depois, quando houver ritmo de publicação para mantê-las. Até lá, os campos de Instagram, Facebook e YouTube em "Configurações do portal" ficam vazios e o rodapé não mostra links.
- **Automação de divulgação pelo n8n:** depois das redes. Ideia inicial: um fluxo que lê publicações novas (sitemap ou um feed a criar) e prepara posts para revisão humana antes de publicar. Credenciais das redes ficam no n8n, nunca no portal. Sem publicação automática de conteúdo de terceiros nem de dados de jogadores.

## Sustentação

- **Apoio voluntário por Pix (DESG-08.1):** implementado com um Pix estático do Mercado Pago, desativado até o QR Code e o código serem cadastrados em `/admin/apoios`. Detalhes e pendências em `docs/apoio-financeiro.md`.
- **Patrocínios regionais:** empresas e entidades da região apoiando seções (ex.: calendário rural) ou campeonatos, com identificação clara de "patrocínio", sem interferência editorial e sem rastreadores de terceiros. Precisa de política editorial de patrocínio, contrato e decisão fiscal antes de qualquer implementação.

## Infraestrutura

- **VPS dedicada (jogos) quando a demanda justificar.** Critérios sugeridos para a decisão: conexões simultâneas do servidor de jogos sustentadas acima do que a VPS atual suporta sem afetar o tempo de resposta do portal, uso de CPU ou memória do Node de forma persistente, ou campeonatos com horário marcado. Até lá, tudo continua na VPS atual.
