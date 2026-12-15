# Plataforma compartilhada de jogos: proposta de arquitetura

Status: **proposta (DESG-07), com a identidade dos jogadores implementada na DESG-08** (seção 4) e o planejamento revisto na DESG-08.1 (seção 12). O resto continua sem implementação. O ponto de partida é o motor do Truco Gaúcho (`resources/js/lib/truco/`), que já é puro, serializável e separado da interface por `TrucoTransport` (ver `docs/truco-gaucho.md`). A plataforma deve atender ao Truco Gaúcho e à Canastra, e a outros jogos de mesa depois, sem duplicar lobby, contas, ranking e campeonatos.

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
- **Pacote compartilhado.** Mover `resources/js/lib/truco` (e o futuro `lib/canastra`) para um pacote interno (`packages/games-core`) usado pelo Vite e pelo servidor de jogo. Os testes `node --test` atuais já rodam sem DOM.

## 3. Contrato comum dos jogos

```ts
interface GameModule<State, Action, View, Config> {
  id: 'truco-gaucho' | 'canastra';
  version: string;                 // muda quando a regra muda; partidas guardam a versão
  seats: { min: number; max: number; teams?: number[][] };
  newMatch(config: Config, rng: Rng, firstDealer: number): State;
  legalActions(state: State, seat: number): Action[];
  apply(state: State, input: { seat: number; action: Action }, rng: Rng): { state: State; events: GameEvent[] };
  viewFor(state: State, seat: number | 'spectator'): View;
  result(state: State): null | { winners: number[]; score: number[] };
}
```

Generalizações necessárias no Truco atual:
- `Seat` de `0 | 1` para `0..5`, com equipes: duplas 2×2 e trios 3×3, que é o formato do MTG.
- Ordem de fala e de jogo pela direita.
- "Mão" por assento, e a regra de que o mão não defende a mão do companheiro.
- `viewFor(…, 'spectator')`, para torneios com transmissão atrasada.

A Canastra entra com o mesmo contrato: duplas, compra do monte ou do lixo, jogos baixados visíveis a todos e a mão oculta.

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
1. **Fundação:** pacote `games-core`, contrato `GameModule`, Truco com assentos N e equipes (2×2, 3×3), testes de motor no Node.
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
| 2 | **Duplas e trios (Truco 2×2 e 3×3)** | Item 1 | Trios no formato do MTG (24 tentos, malos e buenos, Lei do Jogo), regras deixadas para esta fase na DESG-07.1. |
| 3 | **Ranking e campeonatos** | Itens 1 e 2 | Glicko-2 por `game` + `mode` (seção 7) e campeonatos com regulamento versionado (seções 8 e 9). |
| 4 | **Canastra online** | Item 1 | Mesmo contrato e mesma infraestrutura. Regulamento próprio. |
| 5 | **VPS dedicada para os jogos** | Demanda medida | Só quando conexões simultâneas ou uso de CPU do Node atrapalharem o portal (critérios em `docs/planejamento-geral.md`). Até lá, o servidor de jogos divide a VPS atual. |

Regras que continuam valendo para toda a plataforma:

- **Apoio financeiro não compra vantagem.** As contribuições de `/apoie` (DESG-08.1) não têm relação com partidas, ranking, campeonatos, salas ou perfis: não há créditos, fichas, itens, prioridade em filas nem selo de apoiador. O portal não registra quem apoia, então não há dado de apoio que a plataforma de jogos possa usar.
- **Sem apostas.** Nenhum jogo terá aposta em dinheiro, prêmio em dinheiro ou crédito comprável.
- **Patrocínio regional** pode aparecer em campeonatos (nome do torneio, página do evento), nunca na mesa durante a partida e nunca como vantagem a jogadores.
