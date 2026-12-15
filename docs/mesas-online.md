# Mesas online (DESG-10)

Primeira modalidade multiplayer: Truco Gaúcho 1×1, em mesa privada, por convite. O contrato dos jogos está em `docs/plataforma-jogos.md`, e a proposta de privacidade em `docs/privacidade-mesas-online.md`.

## Peças

| Peça | Papel |
|---|---|
| Laravel (`app/Actions/Games`, `app/Http/Controllers/Games`) | Mesas, convites, identidade, tíquetes de conexão, gravação definitiva, administração |
| `services/game-server` (Node.js) | WebSocket, `GameTable` de cada mesa, distribuição das cartas, turnos, relógios, presença |
| `packages/games-core` | Regras do jogo e protocolo (`transports/protocol.ts`). Usado pelo servidor e pela interface. |
| Redis | Dono de cada mesa, relógios e sessões de reconexão. Nada que não possa ser perdido. |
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

Depois, ative em **Administração > Mesas de jogos**. A chave começa desligada. Com o servidor parado, só as mesas online ficam indisponíveis.

Saúde: `GET :8091/health/live` e `/health/ready`, só na rede do Docker. As demais rotas da porta 8091 exigem assinatura.

### Limpeza automática

`games:prune` roda a cada 10 minutos pelo agendador do Laravel. No ambiente local, o agendador é o serviço `scheduler` do `compose.games.yaml`; em produção, `php artisan schedule:work` ou cron. **Ligue um só por ambiente**: ele executa também as outras tarefas do portal (`bootstrap/app.php`).

O comando, nesta ordem:

1. encerra mesas que esperaram além do prazo e partidas paradas há 24 h;
2. soma aos totais (`player_game_stats`) as partidas encerradas que ainda não foram contadas;
3. apaga as partidas encerradas há mais de 30 dias, de 100 em 100, com jogadas, apelidos e semente.

Uma partida só é apagada depois de contada, e `stats_recorded_at` impede contar duas vezes. Repetir ou interromper o comando não tem efeito colateral.

## Ordem de cada jogada

1. O Node valida: assento, partida, sequência, regra.
2. O Laravel grava no MySQL. `unique(partida, seq)` e `unique(partida, action_id)` tornam a repetição inofensiva e barram um segundo servidor.
3. Só depois a mesa muda na memória, o relógio vai para o Redis e os dois jogadores recebem a jogada.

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
| Convite | 60 min | `GAMES_INVITE_MINUTES` |
| Guarda do histórico detalhado | 30 dias | `GAMES_RETENTION_DAYS` |

- 1º prazo esgotado: o servidor joga a opção mais conservadora (passo, não quero ou a carta mais fraca).
- 2º seguido ou 3º na partida: derrota por inatividade.
- Cair não para o relógio da jogada, então desconectar não serve para ganhar tempo.
- Não voltar em 120 s: derrota por W.O. Com os dois ausentes, não há vencedor.

## Segurança

- A conexão usa um tíquete aleatório de uso único, válido por 60 s e preso à partida e ao assento. Ele vai na primeira mensagem, nunca no endereço.
- A semente fica cifrada no MySQL e só circula entre Laravel e Node, em respostas a pedidos assinados. Não vai para logs, administração nem navegador.
- Cada navegador recebe só a visão do próprio assento. As cartas não jogadas continuam ocultas depois da mão.
- Limites: 2 KB por mensagem; 20 mensagens seguidas e depois 4 por segundo; uma frase a cada 4 s; 40 conexões por IP e 60 novas por minuto. Atrás de um proxy, configure `TRUSTED_PROXIES` no Node; sem isso, todos os jogadores contam como um só IP.

## Testes

```bash
docker compose exec -T app php artisan test --filter=OnlineGamesTest
docker compose exec -T app npm run test:calculators
docker compose exec -T app sh -c 'cd services/game-server && npm ci && npm test'
```

### Carga

`services/game-server/loadtest/run.sh [segundos] [mesas...]` cria um ambiente próprio (`desgarrados-bench`: MySQL, Redis, PHP-FPM com opcache, nginx e servidor de jogos), mede e desmonta tudo. Não usa o banco local. Com `KILL=1`, também derruba o Node, o Redis e o PHP no meio das partidas. No fim, compara o que os navegadores viram com o banco e refaz cada partida pelo registro. Os números valem para a máquina em que o teste roda.
