# Mesas online

Truco Gaúcho com outras pessoas, individual (1×1) ou em duplas (2×2, DESG-13): em mesa privada, por convite (DESG-10), ou no Salão do Truco, em mesa pública (DESG-12). O contrato dos jogos está em `docs/plataforma-jogos.md`, e a proposta de privacidade em `docs/privacidade-mesas-online.md`.

## Peças

| Peça | Papel |
|---|---|
| Laravel (`app/Actions/Games`, `app/Http/Controllers/Games`) | Mesas, convites, identidade, tíquetes de conexão, gravação definitiva, administração |
| `services/game-server` (Node.js) | WebSocket, `GameTable` de cada mesa, distribuição das cartas, turnos, relógios, presença |
| `packages/games-core` | Regras do jogo e protocolo (`transports/protocol.ts`). Usado pelo servidor e pela interface. |
| Redis | Dono de cada mesa, relógios, sessões de reconexão e presença no salão. Nada que não possa ser perdido. |
| MySQL | Tudo o que precisa durar: mesas, partidas, assentos e cada jogada |

## Ambiente local

O projeto principal precisa estar no ar, porque este usa a rede e a imagem dele.

```bash
docker compose -f compose.games.yaml up -d --build     # iniciar ou atualizar
docker compose -f compose.games.yaml ps                # situação
docker compose -f compose.games.yaml logs -f game-server
docker compose -f compose.games.yaml down              # parar
```

Variáveis no `.env`:

| Variável | Uso |
|---|---|
| `GAMES_INTERNAL_SECRET` | 32 caracteres ou mais (`openssl rand -hex 32`). Igual no Laravel e no Node. |
| `GAMES_SERVER_INTERNAL_URL` | `http://game-server:8091` |
| `GAMES_WS_URL` | Endereço que o navegador abre, por exemplo `ws://IP:8090/mesa` |
| `GAMES_ALLOWED_ORIGINS` | Opcional. Padrão: `APP_URL` e `http://localhost:8000` |

Depois, ative em **Administração > Mesas de jogos**. A chave começa desligada. O salão tem chave própria na mesma tela e só abre com as mesas online ativadas. Com o servidor parado, só as mesas online ficam indisponíveis.

Saúde: `GET :8091/health/live` e `/health/ready`, só na rede do Docker. As demais rotas da porta 8091 exigem assinatura.

### Limpeza automática

`games:prune` roda a cada 10 minutos pelo agendador do Laravel. No ambiente local, o agendador é o serviço `scheduler` do `compose.games.yaml`; em produção, `php artisan schedule:work` ou cron. **Ligue um só por ambiente**: ele executa também as outras tarefas do portal (`bootstrap/app.php`).

O comando, nesta ordem:

1. encerra mesas que esperaram além do prazo e partidas paradas há 24 h;
2. soma aos totais (`player_game_stats`) as partidas encerradas que ainda não foram contadas;
3. apaga as partidas encerradas há mais de 30 dias, de 100 em 100, com jogadas, apelidos e semente.

Uma partida só é apagada depois de contada, e `stats_recorded_at` impede contar duas vezes. Repetir ou interromper o comando não tem efeito colateral.

## Salão do Truco (DESG-12)

Endereço: `/jogos/salao`. Qualquer pessoa vê a lista; sentar e abrir mesa exigem conta de jogador com e-mail confirmado e a declaração de 18 anos.

Quatro caminhos: **Encontrar uma mesa** (senta na mesa compatível que espera há mais tempo), **Criar mesa pública**, **Criar mesa privada** e **Contra o computador**.

O salão nasce fechado. Com ele fechado, o endereço continua no ar e oferece a mesa privada e o computador.

**Como a lista chega.** A página abre um WebSocket no mesmo endereço das mesas e manda `{type: 'lobby', version, pass}`. O servidor responde com a lista inteira a cada mudança, no máximo uma vez por segundo, e nada se não mudou. O navegador nunca consulta de tempos em tempos.

**De onde vem.** O Laravel é o dono das mesas e avisa o Node quando alguma muda (`POST /internal/refresh`, `lobby: true`). O Node junta os avisos de um segundo e faz uma só pergunta (`GET /internal/jogos/lobby`), qualquer que seja o número de pessoas olhando. A cada 30 s ele confere de novo, caso um aviso tenha se perdido.

**O que aparece.** Apelido do anfitrião, modalidade, lugares ocupados, tentos, flor, situação e há quanto tempo. Nunca mesas privadas, convites, o nome de quem sentou, placar ou cartas. Uma mesa que espera só aparece com o anfitrião conectado.

**Presença.** O passe da página (`LobbyPass`) leva um código derivado da conta, assinado e válido por 10 minutos, e conta pessoas, não abas. No Redis é um conjunto ordenado em que cada pessoa vence em 45 s e é renovada a cada 15 s. Se o servidor morrer, ninguém fica como fantasma. Sem Redis, vale a contagem da memória.

**Último lugar.** `JoinPublicTable` trava a linha da mesa no MySQL. Quem chega depois recebe um aviso e continua no salão. Cada jogador ocupa uma mesa pública por vez.

| Situação antes de a partida começar | Efeito | Variável |
|---|---|---|
| O anfitrião cai | A mesa sai da lista em cerca de 10 s e é encerrada em 120 s | `GAMES_RECONNECT_SECONDS` |
| O visitante não fica pronto em 90 s | O lugar volta para a lista | `GAMES_READY_SECONDS` |
| O anfitrião não fica pronto em 90 s | A mesa é encerrada | `GAMES_READY_SECONDS` |
| O visitante sai | O lugar volta para a lista | |
| O Laravel está fora | Os prazos recomeçam: ninguém perde o lugar por falha do serviço | |

O lugar pertence à pessoa: a sessão de reconexão guarda o código dela, e quem foi retirado não volta com a sessão antiga.

**Denúncias.** Só de apelido, com motivo escolhido numa lista. Uma por pessoa e apelido. Em **Administração > Mesas de jogos** é possível descartar, trocar o apelido (recebe um neutro, e o antigo fica bloqueado) ou suspender a conta. Fechar o salão encerra as mesas públicas que esperam; as partidas em andamento e as mesas privadas continuam.

## Duplas (DESG-13)

O mesmo salão, as mesmas mesas e o mesmo servidor. `game_matches.format` diz a modalidade, e `GameCatalog` diz quantos lugares ela tem. Regras do jogo: `docs/truco-gaucho.md`, seção 4.

**Lugares.** O assento 0 é de quem criou a mesa; o parceiro fica no 2, os adversários no 1 e no 3. Quem chega senta nesta ordem: 2, 1, 3. Antes de começar, qualquer pessoa, menos o anfitrião, pode mudar para um lugar livre (`POST /jogos/mesas/{mesa}/lugar`). Mudar desfaz o próprio "pronto". A partida só começa com os quatro prontos, e o servidor recusa o início se alguém mudou nesse meio-tempo.

**Convites.** Na mesa privada, um convite serve até a mesa encher e volta a valer se alguém sai. Na pública, o anfitrião pode guardar o lugar do parceiro e mandar um convite só para ele; o convidado precisa de conta. "Abrir para qualquer pessoa" desfaz a reserva.

**Encerramentos fora do normal**

| Situação | Resultado | `end_reason` |
|---|---|---|
| Alguém abandona | A dupla dele perde. Não entra substituto nem computador | `forfeit` |
| Alguém cai e não volta em 120 s | A dupla dele perde por W.O. | `disconnected` |
| Alguém esgota o prazo duas vezes seguidas ou três na partida | A dupla dele perde | `inactivity` |
| O prazo de volta vence e ninguém da outra dupla está conectado | Sem vencedor | `both_absent` |
| A conta de alguém é excluída ou suspensa | A outra dupla vence | `account_removed` |
| A administração encerra, ou a partida fica parada 24 h | Sem vencedor | `admin`, `expired` |

Só quem causou o fim (`game_matches.left_seat`) soma um abandono. O parceiro soma a derrota.

**Cartas.** Cada navegador recebe só as próprias cartas e a quantidade das outras, inclusive as do parceiro, mesmo depois da mão.

**Limites conhecidos**

- Nada impede que parceiros combinem por telefone, nem que uma pessoa use duas contas. O serviço só não oferece um canal para isso.
- Na mesa privada, quem sentou e sumiu antes do início segura o lugar até o anfitrião cancelar ou o prazo da mesa vencer.

## Classificação (DESG-14)

Pontos individuais por modalidade, em `/jogos/classificacao`. A administração fica em `/admin/classificacao`, e o histórico de cada jogador, em `/clube/partidas`. Começa **desligada**. Desligada, a página não mostra ninguém e nenhuma partida vale pontos, nem depois.

**O que vale.** Partida de mesa pública, só entre contas, com vencedor: jogada até o fim, desistência, queda sem volta ou tempo esgotado. Não valem: mesa privada, convidado, computador, cancelada, encerrada pela administração, sem vencedor ou com conta suspensa ou excluída no meio.

**Conta.** Elo, com a média de cada equipe: `K × (1 − 1 / (1 + 10^((média de quem perdeu − média de quem venceu) / 400)))`, arredondado. Cada vencedor ganha esse número e cada perdedor perde o mesmo, inclusive o parceiro de quem abandonou (decidido em 15/12/2026).

| Tabela | Guarda |
|---|---|
| `rating_ladders` | Uma linha por jogo e modalidade. É a trava: resultados e recálculos da mesma classificação nunca se misturam |
| `player_ratings` | Pontos e totais de cada pessoa, mais a base consolidada |
| `ranked_matches`, `ranked_match_players` | O que cada partida movimentou. Somem com a partida, em 30 dias |
| `ranking_alerts` | Ocorrências para análise. Somem em 30 dias |

- Os pontos são gravados na mesma transação do resultado, e `game_match_id` é único: repetir o envio não soma de novo.
- `games:prune` soma as partidas vencidas à base antes de apagá-las. A chave estrangeira impede apagar uma partida ainda não somada.
- **Anular** zera a partida e recalcula as seguintes a partir da base. Só dá para anular dentro dos 30 dias, e não há como desfazer.
- **Reprocessar** refaz a conta com o K que cada partida tinha. Sem erro, nada muda. Enquanto roda, os resultados da modalidade esperam.
- Contra o mesmo adversário, valem até 5 partidas a cada 24 horas em cada modalidade (decidido em 15/12/2026; muda na administração). A partida acima do limite fica no histórico valendo zero.
- Os limiares das ocorrências ficam em `config/games.php`, em `ranking.alerts`. Nenhuma ocorrência pune alguém.
- O servidor de jogos conta, por assento, as jogadas que nenhuma página do portal envia e manda o total com o resultado (`finish.refused`, opcional).

## Mesas de campeonato (DESG-15)

Visibilidade `tournament`: não aparecem no salão, não valem pontos e só recebem os participantes do confronto. Abrem e fecham sozinhas; cancelar mesa, trocar lugar e trocar parceiro são recusados. Na melhor de 3, a mesma mesa segue até o fim do confronto. Detalhes: `docs/campeonatos.md`.

O recálculo da classificação não segura mais a trava enquanto calcula: lê, calcula e só trava para gravar. Se algo mudou no meio, refaz.

## Ordem de cada jogada

1. O Node valida: assento, partida, sequência, regra.
2. O Laravel grava no MySQL. `unique(partida, seq)` e `unique(partida, action_id)` tornam a repetição inofensiva e barram um segundo servidor.
3. Só depois a mesa muda na memória, o relógio vai para o Redis e todos na mesa recebem a jogada.

| Falha | Efeito |
|---|---|
| Antes do 2 | Ninguém viu a jogada. O navegador a reenvia com o mesmo `actionId`. |
| Entre 2 e 3 | A jogada está gravada. Ao voltar, o Node refaz a mesa pelo registro, e o reenvio recebe `duplicate`. |
| Laravel fora | A jogada espera, os relógios param e o tempo é devolvido na volta. |
| Redis fora | As partidas seguem. Reconectar pede um tíquete ao Laravel. |
| Node fora | Os navegadores tentam de novo, e as mesas voltam com o tempo que restava. |

## Prazos

| Regra | Valor | Variável |
|---|---|---|
| Jogada | 60 s | `GAMES_ACTION_SECONDS` |
| Próxima mão automática, sem punição | 20 s | `GAMES_BETWEEN_HANDS_SECONDS` |
| Voltar depois de cair | 120 s | `GAMES_RECONNECT_SECONDS` |
| Todos prontos, em mesa pública cheia | 90 s | `GAMES_READY_SECONDS` |
| Convite | 60 min | `GAMES_INVITE_MINUTES` |
| Guarda do histórico detalhado | 30 dias | `GAMES_RETENTION_DAYS` |

- 1º prazo esgotado: o servidor joga a opção mais conservadora (passo, não quero ou a carta mais fraca).
- 2º seguido ou 3º na partida: derrota por inatividade.
- Cair não para o relógio da jogada, então desconectar não serve para ganhar tempo.
- Sem rede, o navegador avisa na hora; se uma jogada fica 12 s sem resposta, a página se reconecta e a reenvia com o mesmo `actionId`.
- Não voltar em 120 s: derrota por W.O. Sem ninguém conectado do outro lado, não há vencedor.

## Segurança

- A conexão usa um tíquete aleatório de uso único, válido por 60 s e preso à pessoa e à partida. O lugar é consultado na hora de usar o tíquete: quem troca de lugar com um tíquete na mão entra no lugar novo, nunca no de outra pessoa. Ele vai na primeira mensagem, nunca no endereço.
- A semente fica cifrada no MySQL e só circula entre Laravel e Node, em respostas a pedidos assinados. Não vai para logs, administração nem navegador.
- Cada navegador recebe só a visão do próprio assento. As cartas não jogadas continuam ocultas depois da mão.
- Limites: 2 KB por mensagem; 20 mensagens seguidas e depois 4 por segundo; uma frase a cada 4 s; 40 conexões por IP e 60 novas por minuto. Atrás de um proxy, configure `TRUSTED_PROXIES` no Node; sem isso, todos os jogadores contam como um só IP.

## Testes

```bash
docker compose exec -T app php artisan test --filter='OnlineGamesTest|GamesLobbyTest|GamesPairsTest'
docker compose exec -T app npm run test:calculators
docker compose exec -T app sh -c 'cd services/game-server && npm ci && npm test'
```

### Carga

`services/game-server/loadtest/run.sh [segundos] [mesas...]` cria um ambiente próprio (`desgarrados-bench`: MySQL, Redis, PHP-FPM com opcache, nginx e servidor de jogos), mede e desmonta tudo. Não usa o banco local. Metade das mesas fica no salão, e há uma pessoa olhando o salão para cada mesa. Com `FORMAT=duplas`, são quatro pessoas por mesa, e os parceiros às vezes respondem no mesmo instante. Depois da medição, todos perdem a conexão no mesmo instante, e `championship.php` cria campeonatos com tantos confrontos quantas são as mesas: presença, abertura pelo agendador, W.O. automático e resultado, com as outras partidas em andamento. Com `KILL=1`, também derruba o Node, o Redis e o PHP no meio das partidas. No fim, compara o que os navegadores viram com o banco e refaz cada partida pelo registro. Os números valem para a máquina em que o teste roda.

#### Medição da DESG-16 (15/12/2026)

Máquina local de 4 núcleos e 7,8 GB, dividida com outros serviços. 120 s por medição, jogadores de mentira jogando a cada 0,5 a 2 s, muito mais rápido que gente. CPU em porcentagem de **um** núcleo. **Não é a capacidade da VPS.**

| Mesas | Conexões | CPU Node / PHP / MySQL | Memória Node / PHP / MySQL | Consultas/s | Jogada confirmada p50 / p95 / p99 |
|---|---|---|---|---|---|
| 10 individuais | 30 | 5 / 12 / 6% | 94 / 59 / 228 MB | 87 | 19 / 25 / 30 ms |
| 25 individuais | 75 | 8 / 24 / 8% | 98 / 62 / 235 MB | 212 | 17 / 22 / 27 ms |
| 50 individuais | 150 | 13 / 45 / 12% | 108 / 63 / 248 MB | 426 | 17 / 23 / 31 ms |
| 100 individuais | 300 | 20 / 84 / 19% | 116 / 66 / 286 MB | 808 | 18 / 31 / 41 ms |
| 10 em duplas | 50 | 5 / 11 / 6% | 98 / 63 / 230 MB | 77 | 20 / 25 / 29 ms |
| 25 em duplas | 125 | 8 / 23 / 8% | 102 / 61 / 238 MB | 186 | 19 / 25 / 33 ms |
| 50 em duplas | 250 | 12 / 40 / 11% | 102 / 62 / 246 MB | 371 | 17 / 22 / 27 ms |
| 100 em duplas | 500 | 19 / 73 / 17% | 118 / 63 / 264 MB | 720 | 17 / 27 / 36 ms |

Com as mesas ainda jogando, e tantos confrontos de campeonato quantas são as mesas:

| Mesas e confrontos | Agendador abre 1/3 das mesas | Agendador aplica W.O. em 1/3 | Resultado gravado, com avanço: p50 / p95 |
|---|---|---|---|
| 10 | 96 ms (3) | 61 ms (3) | 46 / 55 ms |
| 25 | 270 ms (8) | 146 ms (8) | 41 / 51 ms |
| 50 | 513 ms (17) | 293 ms (16) | 43 / 57 ms |
| 100 | 1.280 ms (33) | 763 ms (33) | 58 / 76 ms |

Os tempos do campeonato são da carga individual; com duplas na carga, ficaram próximos.

- **Queda de todos no mesmo instante:** todos de volta em até 0,67 s, até com 400 jogadores. Inclui a pausa proposital de 0,35 a 0,65 s do navegador.
- **Node reiniciado, Redis reiniciado e PHP parado por 8 s:** o Node volta com as partidas em 1,7 a 2,7 s. Todos voltaram; o mais demorado levou 7,8 s.
- **Integridade:** nenhuma jogada perdida, em dobro ou fora de ordem, e as 370 partidas em andamento foram refeitas pelo registro sem diferença.
- **O primeiro limite é o PHP**, não o servidor de jogos: com 100 mesas, usa perto de um núcleo.
