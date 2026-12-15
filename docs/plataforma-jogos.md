# Plataforma compartilhada de jogos: proposta de arquitetura

Status: **proposta (DESG-07), com a identidade dos jogadores (DESG-08, seção 4) e o motor compartilhado (DESG-09, seção 3) implementados**. O planejamento foi revisto na DESG-08.1 (seção 12) e a primeira mesa online está desenhada na seção 13. O resto continua sem implementação. A plataforma deve atender ao Truco Gaúcho e à Canastra, e a outros jogos de mesa depois, sem duplicar lobby, contas, ranking e campeonatos.

## 1. Princípios

1. **Servidor autoritativo.** O cliente envia só intenções (`{ seat, action, seq }`). O servidor valida contra o motor, embaralha com RNG criptográfico e devolve a cada assento apenas a sua visão filtrada. Nenhuma carta oculta sai do servidor.
2. **Um motor por jogo, um contrato para todos.** Cada jogo expõe a mesma interface (`newMatch`, `legalActions`, `apply`, `viewFor`, `isOver`), em TypeScript puro, que roda igual no navegador (modo contra o computador) e no servidor (multiplayer).
3. **Laravel é a fonte da verdade do que é durável** (contas, salas, partidas encerradas, ranking, campeonatos). **O Node guarda o que é volátil** (estado da mesa em jogo, conexões).
4. **Jogar contra o computador continua sem cadastro**, e no multiplayer o convidado entra sem cadastro. Sem anúncios na mesa. Sem apostas em dinheiro.

## 2. Componentes

```
Navegador (React + Inertia)
  ├── páginas Inertia/SSR: lobby, perfil, ranking, campeonatos (Laravel)
  └── mesa: TrucoTransport/CanastraTransport → WebSocket
            │
            ▼
Servidor de jogo (Node 22, TypeScript)  ←→  Redis (estado das mesas, pub/sub, filas, locks)
  ├── carrega os motores puros (truco, canastra) do mesmo pacote do front
  ├── autentica o socket com token curto emitido pelo Laravel
  └── ao fim da partida → POST assinado (HMAC) para o Laravel, ou job na fila
            │
            ▼
Laravel 13 (API + Inertia) ←→ MySQL 8.4
  ├── contas, convidados, perfis, salas, convites
  ├── partidas encerradas, log de eventos, ranking (Elo/Glicko por modalidade)
  ├── campeonatos, regulamentos versionados, moderação
  └── workers (fila Redis): ranking, chaves, notificações, antitrapaça
```

- **Por que um servidor Node separado e não o Laravel Reverb sozinho.** O Reverb resolve broadcast, mas a mesa precisa executar o motor TypeScript a cada ação, com latência baixa e estado em memória. Um processo Node que importa o mesmo `engine.ts` evita reescrever as regras em PHP, e com isso evita ter duas implementações divergentes. O Reverb continua útil para notificações fora da mesa (convite recebido, sala cheia, chave do campeonato atualizada).
- **Pacote compartilhado (feito na DESG-09).** `packages/games-core`, usado pelo Vite e, no futuro, pelo servidor de jogo.

## 3. Contrato comum dos jogos (implementado na DESG-09)

| Contrato | Arquivo em `packages/games-core` | Papel |
|---|---|---|
| `GameModule` | `core/contracts.ts` | O que cada jogo implementa: `parseConfig`, `parseAction`, `newMatch`, `waitingFor`, `legalActions`, `apply`, `result`, `viewFor`, `publicEvent`. |
| `GameState`, `GameAction`, `GameEvent`, `PlayerView`, `GameResult` | `core/contracts.ts` | Bases em JSON puro, especializadas por jogo. |
| `GameRules` | `core/contracts.ts` | Regulamento imutável com `id` e `version`. |
| `Seat`, `Team`, `MatchFormat`, `FORMATS` | `core/contracts.ts` | Assentos e equipes de partidas individuais, duplas e trios. |
| `GameTransport` | `transports/transport.ts` | Como a interface fala com a mesa, local ou remota. |
| `GameTable` | `core/table.ts` | Mesa com autoridade, igual para todos os jogos. |

Decisões:

- **Dois tipos de dados.** `MatchRecord` é interno: semente, ações e eventos completos. `TableUpdate` é público: a visão do assento e os eventos filtrados por `publicEvent`. Só o segundo pode ser enviado a um cliente.
- **Uma ação por vez.** O cliente envia `{ actionId, expectedSeq, action }`. `expectedSeq` é o último `seq` que ele viu: se a mesa já andou, a ação é recusada (`stale`). Repetir o mesmo `actionId` devolve `duplicate`, sem efeito.
- **Semente de 256 bits com ChaCha20.** Quem vê as próprias cartas poderia testar todas as sementes de um gerador de 32 bits até achar a da partida e, com ela, as cartas do adversário. Cada ação usa um fluxo próprio da semente, então não há posição do gerador a guardar.
- **Reconstrução pelo registro.** `GameTable.replay` joga de novo as ações e confere os eventos. Registro alterado ou de outra versão do motor é recusado.
- **Versões.** Qualquer mudança que altere o resultado das mesmas ações exige nova `version` do módulo. Regra nova exige nova versão do regulamento.

Duplas e trios ainda exigem, no Truco: estado para mais de dois assentos, ordem de fala e de jogo pela direita e a regra de que o mão não defende a mão do companheiro. O tipo `Seat` do Truco continua `0 | 1`. Espectadores também ficam para depois.

## 4. Identidade: jogadores, convidados e perfis

### 4.1 Implementado na DESG-08

| Peça | Como ficou |
|---|---|
| Conta | `users`, com o papel novo `player` (`UserRole::Player`). Mesmo guard `web` e mesmos fluxos do Fortify (login, logout, recuperação de senha, verificação de e-mail). O `/register` do Fortify continua desligado: o cadastro fica em `/clube/cadastro` (`Club\RegistrationController` + `Actions\Players\RegisterPlayer`) e responde igual para e-mail novo e e-mail já cadastrado. |
| Separação | `canAccessAdmin()` só vale para `admin` e `editor`. O middleware `players-out-of-admin` manda o jogador de volta ao perfil em qualquer GET de `/admin*` e devolve 403 nos demais métodos. As páginas `/settings/*` (layout do painel) mandam o jogador para `/clube/conta`. A tela "Usuários e permissões" não lista nem edita jogadores e não atribui o papel `player`. |
| Perfil | `player_profiles`: `user_id` único, `nickname` + `nickname_key` (minúsculas, sem `._-`, único), `state_code`, `municipality_code` (FK para `territorial_units`), `show_location`, `is_public` e `terms_accepted_at`. Não tem nada de um jogo específico. Avatar: as iniciais do apelido, com cor derivada dele. |
| Perfil público | `/clube/jogadores/{apelido}`: apelido, mês de ingresso e, se o jogador permitir, UF e município. É `noindex`, e só aparece para contas ativas, verificadas e com o perfil visível. |
| Administração | "Jogadores" (`/admin/jogadores`, só para administradores): busca, filtros, visualização, suspensão e reativação. Cada ação fica em `admin_audit_logs`, que só aceita inclusão. Não há exclusão de conta nem edição de pontuação pelo painel. |
| Atividade | `users.last_seen_at`, atualizado no máximo a cada 5 minutos (`TrackLastSeen`). Só a administração vê. |

### 4.2 Próximos passos

| Conceito | Proposta |
|---|---|
| Convidado | `guest_sessions` (uuid, apelido gerado no formato do `Nickname`, `expires_at`, IP com hash). Joga em salas que aceitem convidados, mas não entra em ranking nem em campeonato. Ao criar conta, o histórico do convidado passa para `player_profiles`. Nada disso exige mudar `users`. |
| Histórico, ranking, conquistas e amigos | Tabelas próprias ligadas a `player_profiles.id`, não a `users.id`. Assim, a exclusão de uma conta pode anonimizar o perfil (apelido "jogador removido") em vez de apagar partidas que pertencem também aos adversários. Hoje `DeletePlayerAccount` apaga o perfil, porque ainda não existe histórico. Ele deve passar a anonimizar no mesmo commit em que surgir a primeira tabela de partidas. |
| Fonte da verdade | Estatísticas e recordes do `localStorage` (modo contra o computador) **nunca** entram no ranking. Só contam partidas jogadas no servidor (seção 1). |
| Moderação de apelido | Hoje: lista de reservados + unicidade por chave. Depois: denúncia e troca forçada pela moderação, registrada em `admin_audit_logs`. |
| Privacidade | Só o apelido é público. Nome, e-mail e IP nunca aparecem. Segue `docs/operational-privacy-26.5.md`. |

## 4A. Modalidades

| Modalidade | Assentos | Equipes | Observações |
|---|---|---|---|
| Truco individual 1×1 | 2 | — | Já existe contra o computador. Online, usa o mesmo motor com `Seat` generalizado. |
| Truco em duplas 2×2 | 4 | [0,2] × [1,3] | Ordem pela direita. O mão não defende a mão do companheiro. |
| Truco em trios 3×3 | 6 | [0,2,4] × [1,3,5] | É o formato do MTG ("Truco Cego"). Alvo de 24 tentos com malos e buenos, conforme o regulamento. |
| Canastra | 4 (duplas) | [0,2] × [1,3] | Mesmo contrato `GameModule`. Os jogos baixados são públicos e a mão é oculta. Regulamento próprio. |

Cada partida registra `game`, `mode`, `module_version` e `ruleset_version`. O ranking é separado por `game` + `mode`.

## 5. Salas, convites e partidas

- `game_rooms`: id, game, modo (`individual`, `duplas`, `trios`), visibilidade (`publica`: aparece no lobby; `privada`: só por convite ou link), `ranked` (partida classificatória ou amistosa), config (alvo, flor, regulamento), status (`aberta`, `em_jogo`, `encerrada`), owner, `ruleset_id`, `allow_guests`.
- `room_seats`: room_id, assento, equipe, player_id ou guest_id, `ready_at`.
- `room_invites`: token assinado de uso único com validade. Pode ser link (`/jogos/salas/{codigo}`) ou convite direto a um perfil.
- `matches`: id, room_id, game, `module_version`, `ruleset_version`, `started_at`, `ended_at`, resultado e placar, `seed_commitment` (hash da semente, publicada ao fim para auditoria).
- `match_events`: log append-only (seq, seat, ação, eventos, timestamp do servidor). Serve para replay, disputa, antitrapaça e reconstrução depois de falha.
- **Lobby público:** lista de salas abertas por jogo e modo, via Inertia com polling leve ou notificação pelo Reverb.
- **Pareamento rápido (fase 2):** fila no Redis por jogo, modo e faixa de rating.

## 6. Tempo real e reconexão

- Ao entrar na mesa, o Laravel emite um **token de mesa curto** (JWT, 2 min, com `room_id`, `seat` e `player|guest`). O cliente abre `wss://…/mesa` com ele.
- **Mensagens do cliente:** `{ type: 'action', seq, action }`, `{ type: 'resync', lastSeq }` e `{ type: 'ping' }`.
- **Mensagens do servidor:** `{ type: 'view', seq, view, events }` e `{ type: 'rejected', seq, reason }`, com `presence` e `clock`.
- **Idempotência:** `seq` monotônico por assento. Uma ação repetida é ignorada.
- **Concorrência:** lock por mesa no Redis (`SET NX PX`). As ações são processadas em série.
- **Reconexão:** o estado da mesa fica no Redis (hash `table:{id}`, com TTL renovado). Ao reconectar com `lastSeq`, o servidor reenvia a visão atual e os eventos perdidos.
- **Tolerância de desconexão:** 60 s por jogada e 3 min no total por partida (configurável no regulamento). Esgotado o prazo, o bot do nível escolhido pela sala ocupa o assento (ele já decide só pela `PlayerView`) ou o jogador perde por W.O., conforme o regulamento.
- **Relógio:** tempo por jogada controlado pelo servidor. O cliente só exibe.
- **Escala:** várias instâncias Node atrás do proxy, com afinidade por `room_id` (hash consistente) e pub/sub do Redis para presença e espectadores.

## 7. Ranking por modalidade

- `ratings`: player_id, game, modo (`individual`, `duplas`, `trios`), rating, desvio e volatilidade (Glicko-2), partidas, `updated_at`.
- Só partidas **classificatórias** (`ranked = true`) contam. Elas não aceitam convidados e exigem contas verificadas e ativas em todos os assentos, salas públicas ou de campeonato, sem bot ocupando assento por mais de X% das jogadas.
- Nas duplas e nos trios, o rating de equipe é a média dos membros, e a atualização é individual.
- O cálculo roda num job ao fim da partida. O ranking público é paginado e pode ser filtrado por região do portal.

## 8. Campeonatos

> Desenho inicial. O que foi implementado na DESG-15 está em `docs/campeonatos.md`.

| Entidade | Campos principais |
|---|---|
| `tournaments` | game, modo, formato (`eliminatoria`, `dupla_eliminatoria`, `pontos_corridos`, `grupos+mata-mata`), datas, inscrições (abertura, fechamento, vagas), `ruleset_id` (versão congelada), organização, status |
| `tournament_entries` | equipe ou jogador, status (`inscrito`, `confirmado`, `desistente`, `desclassificado`), cabeça de chave |
| `teams` / `team_members` | equipes de duplas ou trios, capitão, convites para membros. Nos campeonatos individuais, a inscrição aponta direto para `player_profiles` |
| `brackets` / `bracket_matches` | rodada, posição, partidas de origem dos vencedores, `match_id`, melhor de N ("queda": o MTG joga melhor de três partidas) |
| `standings` | pontos, vitórias, saldo de tentos, critérios de desempate do regulamento |

- O **sorteio das chaves** é feito no servidor com semente registrada (auditável).
- O resultado entra automaticamente pela partida online. Partidas presenciais podem ser lançadas pela organização, com dupla confirmação.
- A **classificação** é recalculada por job, e a página pública fica em SSR.

## 9. Regulamentos versionados

- `rulesets`: game, nome ("MTG 2024: Truco Cego em trios", "Desgarrados: 1×1 com flor"), `version`, `config` em JSON (alvo, flor, contraflor ao resto, falta envido, ir ao baralho, tempo, W.O.…), texto em Markdown, `published_at`.
- Um regulamento publicado é **imutável**. Mudar gera uma nova versão.
- Toda partida e todo campeonato gravam a versão usada.
- O motor recebe `config` derivado do regulamento. Assim, as divergências levantadas na DESG-07 (por exemplo, o "ir ao baralho vale 2 antes da primeira carta" do MTG) viram **opções do regulamento**, e não bifurcações do código.

## 10. Moderação e prevenção de trapaças

- **Informação oculta:** garantida por arquitetura (`viewFor`). O teste de "cartas ocultas nunca saem na visão" que existe hoje deve rodar também no servidor.
- **Baralho:** o servidor embaralha com `crypto.randomInt`. O hash da semente é publicado no início e a semente no fim (commit-reveal), para auditoria de disputas.
- **Conluio** (dois jogadores combinando contra um terceiro, ou a mesma pessoa em duas contas):
  - Bloquear contas ligadas (dispositivo ou IP com hash) na mesma mesa ranqueada.
  - Detectar pares que jogam juntos com frequência anômala.
  - Em mesas individuais, o chat livre fica desligado. Há só frases prontas ("Truco!", "Bem jogado"), o que também reduz abuso.
- **Bots e assistentes externos:**
  - Analisar tempo de resposta e taxa de acerto em relação a um bot forte.
  - Os casos sinalizados vão para revisão humana, com replay pelo `match_events`.
- **Abandono:** penalidade de rating e bloqueio temporário de fila por abandonos repetidos.
- **Moderação:**
  - Denúncia de apelido ou comportamento.
  - Fila no painel administrativo existente (papéis `moderator`).
  - Sanções: aviso, silenciamento, suspensão e banimento, com log auditável e prazo de recurso.
- **Limites:** rate limit por socket e por conta. Validação de tamanho de mensagem. Origem verificada no handshake.

## 11. Fases sugeridas

0. **Contas e perfis de jogador (feito na DESG-08).**
1. **Fundação (feito na DESG-09, sem as regras de equipes):** pacote `games-core`, contrato `GameModule`, mesa com autoridade, testes de motor no Node.
2. **Mesa online privada:** convidados, salas privadas por link, servidor Node + Redis, reconexão, sem ranking.
3. **Salas públicas, lobby e partidas classificatórias com ranking Glicko-2.** As contas já existem.
4. **Canastra** com o mesmo contrato.
5. **Campeonatos:** inscrições, equipes, chaves, classificação e regulamentos versionados.
6. **Moderação avançada e antitrapaça estatística.**

Cada fase deve ter uma etapa DESG própria, com homologação antes da seguinte.

## 12. Planejamento atualizado (DESG-08.1)

Nada desta seção foi implementado. A ordem abaixo substitui a da seção 11 onde as duas divergirem; o planejamento do portal como um todo está em `docs/planejamento-geral.md`.

| Ordem | Entrega | Depende de | Observações |
|---|---|---|---|
| 1 | **Multiplayer individual (Truco 1×1 online)** | Fases 1 e 2 (contrato `GameModule`, servidor Node + Redis) | Mesa privada por link, depois pública. Convidado joga sem cadastro; partida com conta entra no histórico. |
| 2 | **Duplas e trios (Truco 2×2 e 3×3)** | Item 1 | Duplas prontas na DESG-13 (seção 16). Trios no formato do MTG (24 tentos, malos e buenos, Lei do Jogo), regras deixadas para esta fase na DESG-07.1. |
| 3 | **Ranking e campeonatos** | Itens 1 e 2 | Glicko-2 por `game` + `mode` (seção 7) e campeonatos com regulamento versionado (seções 8 e 9). |
| 4 | **Canastra online** | Item 1 | Mesmo contrato e mesma infraestrutura. Regulamento próprio. |
| 5 | **VPS dedicada para os jogos** | Demanda medida | Só quando conexões simultâneas ou uso de CPU do Node atrapalharem o portal (critérios em `docs/planejamento-geral.md`). Até lá, o servidor de jogos divide a VPS atual. |

Regras que continuam valendo para toda a plataforma:

- **Apoio financeiro não compra vantagem.** As contribuições de `/apoie` (DESG-08.1) não têm relação com partidas, ranking, campeonatos, salas ou perfis: não há créditos, fichas, itens, prioridade em filas nem selo de apoiador. O portal não registra quem apoia, então não há dado de apoio que a plataforma de jogos possa usar.
- **Sem apostas.** Nenhum jogo terá aposta em dinheiro, prêmio em dinheiro ou crédito comprável.
- **Patrocínio regional** pode aparecer em campeonatos (nome do torneio, página do evento), nunca na mesa durante a partida e nunca como vantagem a jogadores.

## 13. Primeira mesa multiplayer privada (implementada na DESG-10)

Truco 1×1, entre duas pessoas, por convite. Funcionamento, prazos, falhas e operação: `docs/mesas-online.md`.

O que mudou em relação ao planejado:

- **Cada jogada vai para o MySQL antes de ser mostrada**, e não só no fim da partida. O Redis deixou de guardar o registro, e perdê-lo não perde jogada.
- A trava contra dois servidores é o índice único de partida e sequência no banco. A do Redis apenas evita o trabalho dobrado.
- Todo estado enviado é completo, então não há `since`.
- Prazo esgotado não é derrota imediata: a primeira vez gera uma jogada conservadora.
- O convidado escolhe o apelido, com as mesmas regras do clube.
- As tabelas são `game_rooms`, `game_matches`, `game_match_players`, `game_match_events` e `game_connection_tickets`.

Continuam fora: lobby público, espectadores, ranking, campeonatos, duplas, trios e Canastra.

## 14. Avaliação para as próximas etapas (DESG-11)

Só avaliação: nada desta seção foi implementado. A pergunta foi o que a estrutura atual já suporta e o que precisa mudar.

| Futuro | Já serve | Falta |
|---|---|---|
| Salão e mesas públicas | Salas, assentos, tíquetes, presença e prazos não dependem do convite | Coluna de visibilidade em `game_rooms`; `invite_hash` opcional; consulta paginada das mesas abertas; limite de mesas por conta; denúncia de apelido |
| Partidas individuais | Completo | — |
| Duplas | `FORMATS`, `GameTable` com vários assentos e `waitingFor` com mais de um; `unique(partida, assento)` | Motor do Truco (`Seat` é `0 \| 1`); `Room.opponent()` e o vencedor por assento, que devem passar a equipe; `JoinGameRoom` e `StartGameMatch`, que exigem 2 jogadores; o que fazer quando só um da dupla cai; desenho da mesa com 4 lugares |
| Perfis | `player_profiles` e `player_game_stats` | Decidir o que será público |
| Rankings e temporadas | Totais por jogo e formato, separados quando há convidado | Tabela própria de rating por temporada, alimentada ao fim da partida. `player_game_stats` é um total da vida toda e **não** serve de ranking. As partidas somem em 30 dias: o que o ranking precisar deve ser gravado no encerramento |
| Campeonatos | Regulamento com versão e registro reproduzível de cada partida | Tabelas da seção 8; guardar o registro das partidas oficiais por mais de 30 dias, para recursos, o que muda a política de privacidade |
| Canastra | Contrato `GameModule`, catálogo e servidor sem nada de Truco além do registro do módulo | O módulo e a mesa. Visões maiores: medir o tráfego, porque cada estado é enviado completo |
| Mais de um servidor de jogos | O banco barra gravação dupla; o Redis guarda o dono da mesa | Levar cada jogador ao servidor que tem a mesa dele. Só vale a pena quando um processo não bastar |

**Ajustes feitos agora:** nenhum além do que a própria etapa exigia. `player_game_stats` separa as partidas com convidados porque, depois de somadas, não seria possível separá-las. Generalizar assentos para equipes sem as regras das duplas seria adivinhação; deve ser o primeiro passo da etapa de duplas.

## 15. Salão público (implementado na DESG-12)

Mesas públicas, presença e denúncias funcionam como previsto na seção 14. O salão não conhece o truco: a lista leva o nome do jogo e a configuração, então outro jogo do catálogo pode usá-lo. Detalhes em `docs/mesas-online.md`.

## 16. Duplas (implementadas na DESG-13)

Um motor, um salão e um servidor para as duas modalidades. Operação: `docs/mesas-online.md`. Regras: `docs/truco-gaucho.md`, seção 4.

- **Assento e equipe são coisas diferentes.** O assento autoriza, recebe cartas e joga. A equipe (`assento % 2`) pontua, vence e perde. Nada sobre equipe vem do navegador.
- **Vencedor é equipe.** `game_matches.winner_seat` virou `winner_team`. No individual, os números são os mesmos. Por isso, **Laravel e servidor de jogos precisam ser atualizados juntos**.
- **Formatos no catálogo.** `GameCatalog` define lugares e equipes de cada formato. Trios exigiriam regras novas no motor e uma mesa de seis lugares.

### Preparação para o ranking (DESG-14)

> Implementada na DESG-14: veja a seção 17. O texto abaixo é o registro de antes dela.

O que já ficava registrado:

| Dado | Onde | Dura |
|---|---|---|
| Partidas, vitórias, derrotas, concluídas e abandonos, por jogo e modalidade, separadas quando há convidado | `player_game_stats` | Enquanto a conta existir |
| Quem jogou com quem e contra quem, equipe, placar, motivo do fim | `game_matches` e `game_match_players` | 30 dias |

Decidido em 15/12/2026 pelo responsável do projeto, ainda não implementado:

1. **Classifica-se cada pessoa**, separada por modalidade. Não há dupla fixa como entidade.
2. **Contam só partidas públicas entre contas.** Mesas privadas e partidas com convidados ficam fora.
3. **O histórico de parceiros e adversários continua em 30 dias.** O ranking guarda a pontuação, não com quem cada um jogou.

Para a DESG-14:

- `player_game_stats` não separa partidas públicas de privadas, então não serve de base para o ranking. A pontuação precisa de tabela própria, gravada no encerramento, na mesma transação de `RecordMatchStats`.
- A pontuação é um dado novo: o texto de privacidade, que ainda aguarda aprovação, precisa citá-la.
- Falta definir se haverá limite de partidas contra o mesmo adversário. Com 30 dias de histórico, ele só pode olhar esse período.

## 17. Classificação (DESG-14)

Operação e tabelas: `docs/mesas-online.md`. O que importa para os próximos jogos:

- **Uma classificação é um par jogo e formato** (`rating_ladders`). Canastra entra cadastrando o jogo em `GameCatalog`; o cálculo só precisa do vencedor e das equipes. As páginas hoje mostram apenas o Truco e ganhariam um seletor de jogo. Jogo com mais de duas equipes exigiria outra fórmula em `Elo`.
- **Regras do jogo não entram aqui.** `RecordRankedResult` lê só o resultado já gravado.
- **Campeonatos** têm tabelas próprias e não contam nesta classificação (seção 18).

## 18. Campeonatos (DESG-15)

Operação, regras e receita do sorteio: `docs/campeonatos.md`. Para os próximos jogos:

- **Jogo novo entra por `GameCatalog`.** Inscrição, chave, presença, W.O. e conquistas só precisam de dois lados e um vencedor.
- **O formulário do painel é do Truco** (tentos e flor). Outro jogo precisa dos campos dele e do texto da configuração em `GameCatalog::configText()`.
- **Só eliminatória simples.** Pontos corridos e grupos exigiriam outra forma de montar rodadas e uma tabela de classificação.
- **Jogo com empate** exigiria critério de desempate; hoje, partida sem vencedor é jogada de novo.

## 19. Preparação para a Canastra (avaliação da DESG-16)

Só avaliação: **nada da Canastra foi implementado e nada foi refatorado por causa dela**. Cada linha foi conferida no código de hoje.

### O que já serve

| Parte | Situação | Por quê |
|---|---|---|
| Autenticação e contas | Serve como está | Conta, apelido e bloqueio não sabem qual é o jogo. O tíquete de conexão vale por pessoa e partida |
| Mesas, convites e lugares | Serve como está | `game_rooms` guarda jogo, formato, regulamento e configuração. Individual e duplas já têm lugares e equipes |
| Presença e reconexão | Serve como está | Servidor e navegador só trocam estado completo e número de sequência |
| Gravação, repetição e recuperação | Serve como está | O registro é uma lista de jogadas em JSON, e `GameTable` refaz qualquer módulo |
| Classificação | Servidor serve; páginas não | `rating_ladders` é por jogo e formato. Os dois `RankingController` fixam `GameCatalog::TRUCO` |
| Campeonatos | Chaves servem; formulário e regulamento não | Só precisam de dois lados e um vencedor. O painel pede tentos e flor, e `RulesText` fala em tentos |
| Salão | Lista serve; procura não | A lista leva jogo e configuração. `JoinPublicTableRequest` e os filtros da página conhecem só tentos e flor |
| Servidor de jogos | Serve, com os dois ajustes abaixo | O único ponto que cita o Truco é o registro do módulo, em `services/game-server/src/games.ts` |
| Mesa desenhada, regras, robô | Nada se aproveita | São do Truco. Moldura, placar de conexão, frases e diálogos da página da mesa se aproveitam |

### O que precisa mudar antes

1. **Jogada com lista de cartas.** `services/game-server/src/messages.ts` só aceita texto, número ou sim/não em cada campo da jogada. Baixar um jogo na Canastra leva várias cartas. É preciso aceitar também uma lista curta de textos; o módulo continua conferindo o conteúdo. O limite de 2 KB por mensagem é suficiente.
2. **Relógio por vez, não por jogada.** Hoje o tempo recomeça a cada jogada, e cada prazo esgotado conta como uma falta: a segunda seguida é derrota. No Truco, uma vez é uma jogada. Na Canastra, uma vez é comprar, baixar e descartar. Sem mudança, quem perdesse uma única vez poderia perder a partida, e quem jogasse devagar teria 60 s por carta baixada. O contrato precisa dizer quando a vez terminou.
3. **Tamanho do estado.** Cada jogada manda a visão inteira a todos. Mão e jogos baixados da Canastra são maiores que três cartas. Medir com `loadtest/` antes de pensar em enviar só diferenças.
4. **Cartas repetidas.** São dois baralhos: cada carta precisa de identificador próprio, e a visão não pode deixar deduzir a do adversário por ele.

### Arquitetura recomendada

```
packages/games-core/games/canastra/        motor, regulamento e robô próprios; não importa nada do Truco
services/game-server/src/games.ts          + uma linha de registro
app/Support/Games/GameCatalog.php          + nome, formatos, regulamento, configuração e texto
resources/js/components/features/games/canastra/   mesa própria, dentro da página da mesa que já existe
```

- **Motores independentes.** Cada jogo implementa `GameModule` e só importa `core/`. `packages/games-core/tests/independence.test.mjs` já impede `core` de conhecer um jogo; ao criar o segundo, acrescentar que um jogo não importa o outro.
- **Regras nunca saem do motor.** Laravel, salão, classificação e campeonatos recebem só vencedor, placar e motivo do fim.
- **Sem "jogo de cartas genérico".** Vaza, aposta e flor são do Truco; compra, lixo e canastra são da Canastra. O que parecer comum só vira código comum quando os dois existirem.
- **O que depende do jogo na tela entra por um ponto só:** um registro jogo → mesa, filtros e textos, criado junto com a Canastra, quando houver dois casos reais para desenhá-lo.

### Ordem sugerida

1. Fechar o regulamento com o responsável: individual ou duplas, pontos, mortos, canastra limpa e suja, batida. Sem ele, o motor seria adivinhação.
2. Motor e robô, jogando contra o computador.
3. Os dois ajustes do servidor (jogada com lista e relógio por vez), com os testes do Truco intactos.
4. Mesa privada, depois salão com filtros do jogo.
5. Seletor de jogo na classificação e campos do jogo nos campeonatos.
6. Carga com a Canastra, porque as mensagens são maiores.
