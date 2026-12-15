# game-server

Servidor das mesas online. Node.js 22.18+ roda o TypeScript direto, sem build. Arquitetura, operação e variáveis: `docs/mesas-online.md`.

| Arquivo | Papel |
|---|---|
| `src/main.ts` | Liga as peças e encerra com segurança |
| `src/sockets.ts` | Porta pública: origem, limites, autenticação |
| `src/hub.ts` | Mesas abertas, recuperação, queda do Laravel |
| `src/room.ts` | Uma mesa: fila de jogadas, relógios, presença, revanche |
| `src/portal.ts` | Conversa assinada com o Laravel |
| `src/store.ts` | Redis |
| `src/internal.ts` | Saúde, números e avisos do Laravel |

`npm test` usa Laravel e Redis em memória; `npm run types:check` confere os tipos. `loadtest/run.sh` mede a carga em um ambiente separado.
