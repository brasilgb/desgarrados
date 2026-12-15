# games-core

Motores de jogos em TypeScript puro. Rodam no navegador e no Node.js 22.18+, sem build e sem dependências.

- `core/`: contratos (`contracts.ts`), mesa autoritativa (`table.ts`), geradores de números.
- `games/truco-gaucho/`: regras, bot, mesa local contra o computador e adaptação ao contrato (`module.ts`).
- `transports/`: como a interface conversa com a mesa e o protocolo das mesas online (`protocol.ts`).
- `tests/`: `npm run test:calculators`, na raiz do projeto.

No portal, importe por `#games-core/...` com a extensão `.ts` (campo `imports` do `package.json` da raiz). Dentro do pacote, só caminhos relativos. O `tsconfig.json` daqui não inclui DOM nem Node, e `npm run types:check` verifica os dois projetos.

`GameTable.record()` contém a semente do baralho e nunca pode sair do servidor. Arquitetura: `docs/plataforma-jogos.md`.
