# Plataforma compartilhada de jogos: proposta de arquitetura

Status: **proposta (DESG-07)**. Nada aqui foi implementado. O ponto de partida é o motor do Truco Gaúcho (`resources/js/lib/truco/`), que já é puro, serializável e separado da interface por `TrucoTransport` (ver `docs/truco-gaucho.md`). A plataforma deve atender ao Truco Gaúcho e à Canastra, e a outros jogos de mesa depois, sem duplicar lobby, contas, ranking e campeonatos.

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

| Conceito | Proposta |
|---|---|
| Conta | Reaproveitar `users`. O cadastro público hoje está desligado: abrir um cadastro **só para jogadores** (e-mail + verificação, ou login social), com papel `player`, sem acesso ao painel editorial. |
| Convidado | `guest_sessions` (uuid, apelido gerado, `expires_at`, IP com hash). Pode jogar em salas que aceitem convidados. Não entra em ranking nem em campeonato. Pode virar conta, e o histórico é migrado. |
| Perfil | `player_profiles` (user_id, apelido público único, avatar entre opções próprias do portal, cidade/região opcional da lista do portal, bio curta). O apelido passa por filtro de palavras e pode ser revisto pela moderação. |
| Privacidade | Só o apelido é público. Nome, e-mail e IP nunca aparecem. Segue `docs/operational-privacy-26.5.md`. |

## 5. Salas, convites e partidas

- `game_rooms`: id, game, modo (`individual`, `duplas`, `trios`), visibilidade (`publica`, `privada`), config (alvo, flor, regulamento), status (`aberta`, `em_jogo`, `encerrada`), owner, `ruleset_id`, `allow_guests`.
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
- Só partidas **ranqueadas** contam: salas públicas ou de campeonato, entre contas verificadas, sem bot ocupando assento por mais de X% das jogadas.
- Nas duplas e nos trios, o rating de equipe é a média dos membros, e a atualização é individual.
- O cálculo roda num job ao fim da partida. O ranking público é paginado e pode ser filtrado por região do portal.

## 8. Campeonatos

| Entidade | Campos principais |
|---|---|
| `tournaments` | game, modo, formato (`eliminatoria`, `dupla_eliminatoria`, `pontos_corridos`, `grupos+mata-mata`), datas, inscrições (abertura, fechamento, vagas), `ruleset_id` (versão congelada), organização, status |
| `tournament_entries` | equipe ou jogador, status (`inscrito`, `confirmado`, `desistente`, `desclassificado`), cabeça de chave |
| `teams` / `team_members` | equipes de duplas ou trios, capitão, convites para membros |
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

1. **Fundação:** pacote `games-core`, contrato `GameModule`, Truco com assentos N e equipes (2×2, 3×3), testes de motor no Node.
2. **Mesa online privada:** convidados, salas privadas por link, servidor Node + Redis, reconexão, sem ranking.
3. **Contas de jogador e perfis, salas públicas, lobby, ranking Glicko-2.**
4. **Canastra** com o mesmo contrato.
5. **Campeonatos:** inscrições, equipes, chaves, classificação e regulamentos versionados.
6. **Moderação avançada e antitrapaça estatística.**

Cada fase deve ter uma etapa DESG própria, com homologação antes da seguinte.
