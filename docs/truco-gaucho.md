# Truco Gaúcho — regras adotadas, arquitetura e preparação para multiplayer

Página: `/jogos/truco-gaucho`. Um contra um, contra o computador, inteiramente no navegador. Não há apostas, dinheiro nem prêmios.

## 1. Regras adotadas

O truco não tem um regulamento único: cada mesa combina os detalhes antes de começar. Esta versão segue a forma mais difundida no Sul do Brasil e no Rio da Prata. Quando as fontes divergem, a escolha feita está indicada.

| Tema | Regra adotada | Fonte |
|---|---|---|
| Baralho | Baralho espanhol de 40 cartas: sem os 8, os 9 e os curingas, e sem carta virada. | [1], [2] |
| Ordem | Espadão (1 de espadas), bastião (1 de paus), 7 de espadas, 7 de ouros; depois os 3, os 2, os ases falsos (1 de copas e de ouros), os 12, os 11, os 10, os setes falsos (7 de copas e de paus), os 6, os 5 e os 4. Cartas de mesma força empatam. | [1], [2] |
| Partida | 12 ou 24 pontos, à escolha. | [1] |
| Mão e vazas | São três cartas por jogador e vence a mão quem fizer duas vazas. O mão (que alterna a cada mão) abre a primeira vaza, e quem ganha uma vaza abre a seguinte. | [1], [2] |
| Empates (parda) | Com empate na 1ª vaza, decide a 2ª, e se a 2ª também empatar, decide a 3ª. Com empate na 2ª ou na 3ª, vence quem fez a 1ª ("a primeira vale dobrado"). Com três empates, vence o mão. Depois de uma parda, quem abre é o mão. | [2]; [1] (truco paulista, mesma regra) |
| Truco | A mão vale 1 sem pedido, 2 com truco, 3 com retruco e 4 com vale-quatro. Só quem aceitou a última aposta pode aumentar, e aumentar já aceita a aposta anterior. Recusar ("não quero") dá ao adversário o valor anterior ao pedido. | [2] |
| Envido | Só na primeira vaza, antes de o jogador baixar a sua carta, e antes de qualquer truco aceito. Pontos: duas cartas do mesmo naipe somam 20 mais os valores (as figuras valem 0); sem par, vale a carta mais alta. O máximo é 33 e, no empate, ganha o mão. O mão mostra primeiro, e o pé só mostra se ganhar ("são boas"). | [1], [2] |
| Pedidos de envido | Envido 2, real envido 3 e falta envido (os pontos que faltam para quem está na frente fechar a partida). A ordem é envido, envido, real envido e falta envido. | [2] |
| Envido recusado | Vale 1 no primeiro pedido; nos demais, a soma do que já estava aceito (por exemplo, envido, envido e real envido recusado = 4). **Variação não adotada:** [2] cita mesas que somam mais 1 ponto ("ponto do não quero"). | [2] |
| "O envido está primeiro" | Quem recebe um truco na primeira vaza, antes de jogar, pode responder com envido (ou flor). O envido é resolvido, e o truco volta a esperar resposta. | [2] |
| Flor (configurável) | Três cartas do mesmo naipe valem 3 pontos e anulam o envido da mão. A flor deve ser cantada antes da primeira carta: quem joga sem cantar perde o direito. Quem tem flor não pede envido (canta a flor). Se os dois tiverem flor, o segundo escolhe entre a contraflor (compara 20 mais as três cartas: o maior leva 6 e, no empate, ganha o mão) e "com flor me achico" (o primeiro leva 4). Sem a regra da flor, três cartas do mesmo naipe contam só para o envido (o melhor par). | [2] |
| Ir ao baralho | Desiste da mão e entrega ao adversário o valor atual dela. | [2] |
| Fim da partida | A partida termina assim que alguém atinge o alvo, inclusive no meio da mão, por envido ou flor. | — |

**Variações deixadas de fora**, para manter as regras claras: o ponto extra do "não quero" no envido; a "contraflor ao resto"; o "pido flor" (penalidade por esconder a flor); as "malas e boas" na partida de 24; e o jogo em duplas ou trios com sinais.

### Fontes

1. Wikipédia em português, verbete "Truco", seções "Truco gaudério ou truco gaúcho" e "Truco paulista" (hierarquia das manilhas, 40 cartas, 12/24 tentos, contagem do envido, desempates). https://pt.wikipedia.org/wiki/Truco — acesso em 14/12/2026.
2. Wikipédia em inglês, verbete "Truco", seções sobre o truco argentino: jogo das vazas e "parda", truco/retruco/vale cuatro, envido (respostas, recusas, prioridade sobre o truco, "son buenas") e flor (contraflor, "con flor me achico"). https://en.wikipedia.org/wiki/Truco — acesso em 14/12/2026.
3. Bibliografia citada em [1], não consultada diretamente: TOSCANI, Simão Irineo. *Está tudo dito na lei do jogo: Truco*. Porto Alegre: Sagra, 1988.

O regulamento de esportes campeiros do MTG (2024) foi procurado, mas o endereço público respondeu 404. O Pagat (`pagat.com/put/truco_ar.html`) não pôde ser lido daqui por falha de certificado TLS. Vale conferir esses dois em uma revisão futura.

## 2. Arquitetura

```
resources/js/lib/truco/
  types.ts      contratos JSON: estado, ações, eventos, visão por jogador
  cards.ts      baralho, força das cartas, pontos de envido e flor, nomes
  engine.ts     máquina de estados pura: newMatch, legalActions, apply, viewFor
  bot.ts        adversário virtual: recebe só PlayerView
  transport.ts  interface TrucoTransport + LocalTrucoTable (motor e bot no navegador)
  storage.ts    localStorage versionado (preferências, partida, estatísticas)
  text.ts       textos em português de ações, perguntas e histórico
resources/js/components/features/games/truco/
  truco-game.tsx  mesa, ações contextuais, placar, histórico, regras, estatísticas
  truco-card.tsx  cartas em SVG próprio (frente, verso e lugar vazio)
```

- **Motor determinístico.** `apply(state, { seat, action }, rng)` valida a intenção contra `legalActions(state, seat)` e lança `TrucoError` se ela não for permitida (fora da vez, carta que não está na mão, pedido fora de ordem…), sem alterar o estado recebido. A aleatoriedade entra só na distribuição, pelo `rng` injetado. Com `seededRng`, a mesma semente reproduz a partida inteira.
- **Fases:** `playing` (jogar, pedir truco/envido/flor, ir ao baralho) → `responding` (quero, não quero, aumentar, envido/flor primeiro) → `handOver` (`nextHand`) → `matchOver`. O truco suspenso pelo envido fica em `hand.suspended` e volta quando o envido acaba.
- **Informação oculta.** `viewFor(state, seat)` devolve só as cartas do próprio jogador; do adversário, apenas a quantidade de cartas (elas só são reveladas no fim da mão). O bot recebe essa visão, nunca o estado completo: os testes verificam que as cartas ocultas não aparecem na visão e que trocá-las não muda a decisão do bot.
- **Bot.** No nível fácil, joga quase ao acaso e só aposta com mãos muito claras. No médio, simula as chances contra mãos aleatórias (40 amostras, sem lembrar as cartas já jogadas) e considera o placar (não recusa o que daria a partida ao adversário). No difícil, lembra todas as cartas vistas e o que o adversário revelou (pontos de envido, flor), resolve o resto da mão por busca exaustiva em cada amostra (160 amostras) e blefa às vezes (cerca de 16% das mãos fracas). Em 200 partidas simuladas: médio × fácil 82%, difícil × fácil 85% e difícil × médio 59%, com cerca de 1,5 ms por decisão do nível difícil.

## 3. Preparação para multiplayer (não implementado)

O motor não depende de React, DOM ou armazenamento, e todo o estado é JSON. Por isso, o mesmo `engine.ts` pode rodar em um processo Node no servidor, sem alteração:

1. **Servidor autoritativo:** guarda `TrucoState` (em Redis, por exemplo), recebe `PlayerAction` (`{ seat, action }`) com `seq` monotônico, chama `apply`, grava os `TrucoEvent` em log append-only e envia a cada assento `viewFor(state, seat)` e os eventos. O baralho é embaralhado no servidor, com `rng` criptográfico, e a semente nunca vai ao cliente.
2. **Cliente:** implementa `TrucoTransport` sobre WebSocket (`send` envia a intenção; `subscribe` recebe a visão filtrada). A interface (`truco-game.tsx`) já fala só com essa interface, então trocar `LocalTrucoTable` por um transporte remoto não exige reescrever a mesa.
3. **Bot:** `chooseAction(view, level, rng)` pode ocupar um assento vago ou substituir um jogador desconectado no servidor, porque recebe a mesma visão filtrada.
4. **Ainda faltam:** Reverb ou outro servidor WebSocket, lobby, salas, reconexão, tempo por jogada, duplas (2×2, que exigem generalizar `Seat` e a ordem de fala) e moderação. A proposta completa de infraestrutura está na seção 9 da DESG-05, no `executed.md`.
