# Truco Gaúcho — regras adotadas, arquitetura e preparação para multiplayer

Página: `/jogos/truco-gaucho`. Um contra um, contra o computador, inteiramente no navegador. Com outras pessoas, individual ou em duplas (seção 4), em `docs/mesas-online.md`. Não há apostas, dinheiro nem prêmios.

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
| Envido | Só antes da primeira carta da mão (na rodada de cantos ou respondendo a um truco) e antes de qualquer truco aceito; depois, só como aumento [4]. Pontos: duas cartas do mesmo naipe somam 20 mais os valores (as figuras valem 0); sem par, vale a carta mais alta, e entre mãos só de figuras o rei ganha do cavalo e o cavalo da sota [4]. O máximo é 33 e, no empate, ganha o mão. O mão mostra primeiro, e o pé só mostra se ganhar ("são boas"). | [1], [2] |
| Pedidos de envido | Envido 2, real envido 3 e falta envido (os pontos que faltam para quem está na frente fechar a partida). A ordem é envido, envido, real envido e falta envido. | [2] |
| Envido recusado | Vale 1 no primeiro pedido; nos demais, a soma do que já estava aceito (por exemplo, envido, envido e real envido recusado = 4). **Variação não adotada:** [2] cita mesas que somam mais 1 ponto ("ponto do não quero"). | [2] |
| "O envido está primeiro" | Quem recebe um truco na primeira vaza, antes de jogar, pode responder com envido (ou flor). O envido é resolvido, e o truco volta a esperar resposta. | [2] |
| Flor (configurável) | Três cartas do mesmo naipe valem 3 pontos e anulam o envido da mão. A flor deve ser cantada antes da primeira carta: quem joga sem cantar perde o direito. Quem tem flor não pede envido (canta a flor). Se os dois tiverem flor, o segundo escolhe entre a contraflor (compara 20 mais as três cartas: o maior leva 6 e, no empate, ganha o mão) e "com flor me achico" (o primeiro leva 4). Sem a regra da flor, três cartas do mesmo naipe contam só para o envido (o melhor par). | [2] |
| Ir ao baralho | Desiste da mão e entrega ao adversário o valor atual dela. Quem passa as cartas sem ter jogado nem falado entrega 2 (envido + truco), ou 4 se o adversário tiver flor. | [2], [4] |
| Fim da partida | A partida termina assim que alguém atinge o alvo, inclusive no meio da mão, por envido ou flor. O placar para no alvo. | [4] |

**Variações deixadas de fora**, para manter as regras claras: o ponto extra do "não quero" no envido; a "contraflor ao resto"; o "pido flor" (penalidade por esconder a flor); as "malas e boas" na partida de 24; o jogo em trios e os sinais combinados entre parceiros. As duplas entraram na DESG-13 (seção 4).

### Fontes

1. Wikipédia em português, verbete "Truco", seções "Truco gaudério ou truco gaúcho" e "Truco paulista" (hierarquia das manilhas, 40 cartas, 12/24 tentos, contagem do envido, desempates). https://pt.wikipedia.org/wiki/Truco — acesso em 14/12/2026.
2. Wikipédia em inglês, verbete "Truco", seções sobre o truco argentino: jogo das vazas e "parda", truco/retruco/vale cuatro, envido (respostas, recusas, prioridade sobre o truco, "son buenas") e flor (contraflor, "con flor me achico"). https://en.wikipedia.org/wiki/Truco — acesso em 14/12/2026.
3. Bibliografia citada em [1], não consultada diretamente: TOSCANI, Simão Irineo. *Está tudo dito na lei do jogo: Truco*. Porto Alegre: Sagra, 1988.

O regulamento do MTG e o Pagat foram lidos na DESG-07 (pela cópia do Wayback Machine). A comparação está na seção 1.1.

## 1.1. Homologação contra o regulamento do MTG (DESG-07)

A referência oficial no RS é o **Regulamento de Esportes Campeiros do MTG** (atualizado em 06/04/2024), Seção II, "Jogo de Truco Cego", arts. 14 a 23 [4]. É importante notar o seguinte:

- O campeonato oficial é jogado **só em trios (3×3), em 24 tentos** (12 "malos" e 12 "buenos"), em melhor de três partidas.
- Não há regulamento oficial gaúcho para jogo individual nem em duplas.
- O 1×1 do portal é, portanto, uma **adaptação** e não segue nenhum regulamento oficial.
- O "Truco de Amostra" (art. 24, com carta virada) é outra modalidade e não foi misturado. O "truco cego" do MTG se opõe ao "de amostra", não ao jogo com sinais.
- Regras paulistas ou mineiras, como a mão de onze e o truco de 1 para 3, **não** se aplicam e não foram usadas.

| Tema | MTG 2024 [4] | Motor atual | Situação |
|---|---|---|---|
| Baralho e ordem | 40 cartas espanholas, sem 8, 9 nem vira. Espadão, bastião, 7 de espadas e 7 de ouros; depois 3, 2, ases falsos, reis, cavalos, sotas, setes falsos, 6, 5 e 4 | Igual | Conforme |
| Pardas | 1ª parda: decide a 2ª. 1ª e 2ª pardas: decide a 3ª. 3ª parda: vence quem fez a 1ª. Três pardas: vence o mão. Depois de parda, sai quem foi mão na vaza anterior | Igual. No 1×1, "quem saiu na vaza anterior" coincide sempre com o mão nos casos em que a mão continua | Conforme |
| Mão | Canta primeiro e leva os empates de envido, flor e cartas. O mão gira pela direita | Igual, alternando no 1×1 | Conforme |
| Truco | Vale 2, 3 e 4 aceito; 1, 2 e 3 recusado. O aumento exige o "quero" ("quero retruco"). Pagat [5]: só quem aceitou pode aumentar | Igual | Conforme |
| Envido: valores | Envido 2 (recusado 1), real envido 3 (recusado 1), falta envido igual ao que falta ao ponteiro. Revide recusado vale a soma das propostas anteriores (E+RE+FE recusado = 5) | Igual | Conforme |
| Envido: quando | "A primeira manifestação de ENVIDO deve ser feita antes de jogar-se a primeira carta"; depois, só como revide. A falta envido se canta "ao iniciar a volta" | Desde a DESG-07.1, cada mão abre com uma **rodada de cantos** (o mão pede envido, canta flor ou diz "passo"; depois o pé faz o mesmo), e o primeiro envido só vale antes da primeira carta da mão (na rodada ou respondendo a um truco) | Conforme (D1 aplicada) |
| Envido sem par | Canta a maior carta branca (1 a 7). Se as três forem figuras de naipes diferentes, canta "rei", "cavalo" ou "sota", nessa ordem, e o ás vence qualquer figura | Igual desde a DESG-07.1 (`envidoTiebreak`) | Conforme (D2 aplicada) |
| Envido e truco | Quem recebe o truco pode envidar antes de responder. Resolve-se o envido e depois o truco | Igual ("o envido está primeiro") | Conforme |
| Flor | Obrigatória no campeonato, vale 3 e anula o envido. Flor e flor: 6 ao maior. Contraflor 6; "com flor me achico" 4 | Igual. A flor é opcional no portal e ligada por padrão | Conforme |
| Flor: extras | Contraflor e o resto, "envido minha flor", "não há flor sem truco", "peço flor" e penalidades (flor falsa: −4; flor renegada perde flor e truco) | Na testa (1×1), a "contraflor e o resto" vale 6, o mesmo que a contraflor (art. 23, XIII d/e), então não há o que acrescentar. As penalidades não se aplicam: a flor é verificada pelo motor | Conforme no 1×1 (D3 encerrada sem mudança) |
| Ir ao baralho | "Passar as cartas" sem ter jogado carta e sem ter falado ou apostado: o adversário anota 2 (envido + truco), ou 4 se tiver flor (art. 23, VIII a). Nos demais casos, o valor da mão | Igual desde a DESG-07.1 (`foldValue`). Se o envido já foi resolvido, não entra o ponto do envido | Conforme (D4 aplicada) |
| Fim da partida e excesso | Quem chega ao alvo com a flor sai, e o truco não é jogado. "Nenhum jogador deve apostar mais tentos do que lhes faltem para sair" | Termina ao atingir o alvo, mesmo no meio da mão. Desde a DESG-07.1, o placar para no alvo, e o histórico mantém o valor ganho na mão | Conforme (D5 aplicada) |
| Partida | 24 tentos ("malos" e "buenos"), melhor de três, "Lei do Jogo" (falta envido + truco + contraflor e o resto, proposta por quem está perdendo; em 2025 a convenção aprovou usá-la a qualquer momento [6]) | 12 ou 24 pontos numa partida só, sem "Lei do Jogo" | **D6: ausente** |
| Sinais e testa | Na testa (1×1 dentro do trio) é proibido sinal: perde 1 tento. A mentira (blefe) é permitida | Não se aplica ao 1×1 contra o computador | Conforme |

**Decisão (14/12/2026): seguir o MTG.** D1 (com a rodada de cantos, escolhida pelo usuário), D2, D4 e D5 foram aplicadas na DESG-07.1. D3 foi encerrada sem mudança, porque no 1×1 o "resto" vale 6. D6 fica para a plataforma multiplayer.

Proposta original das divergências:

- **D1.** Restringir o primeiro envido a antes da primeira carta da mão (MTG) ou manter o envido do pé após a carta do mão (Argentina e Pagat)? Sugestão: adotar o MTG.
- **D2.** Adotar a hierarquia das figuras no envido sem par. Sugestão: sim, é barato e não muda o máximo de 33.
- **D3.** Implementar a "contraflor e o resto". Os demais extras (penalidades) não fazem sentido com flor verificada automaticamente. Sugestão: só o "resto", como opção.
- **D4.** Fazer o "ir ao baralho" antes da primeira carta, sem propostas, valer 2 (ou 4 com flor do adversário). Sugestão: adotar o MTG.
- **D5.** Limitar o placar ao alvo, isto é, não contar o excedente. Sugestão: limitar na exibição e no registro (o vencedor fica com 12/24) e manter o evento com o valor ganho no histórico.
- **D6.** Opção "regulamento MTG" (24 tentos, "malos"/"buenos", "Lei do Jogo", melhor de três). Sugestão: deixar para a plataforma multiplayer, como regulamento versionado (`docs/plataforma-jogos.md`, seção 9).

**Fontes da homologação** (todas acessadas em 14/12/2026):

4. MTG/RS, *Regulamento de Esportes Campeiros*, atualizado em 06/04/2024, arts. 14 a 24. O endereço oficial `https://mtg.org.br/wp-content/uploads/2024/06/Regulamento-de-Esportes-Campeiros-2024.pdf` responde 404. Foi lido na íntegra (42 p.) pelo Wayback Machine: `http://web.archive.org/web/20240901114201/https://www.mtg.org.br/wp-content/uploads/2024/06/Regulamento-de-Esportes-Campeiros-2024.pdf`.
5. Pagat, "Argentinean Truco" (inclui a variante do sul do Brasil): `https://www.pagat.com/put/truco_ar.html`. O acesso direto falhou (TLS, 403); foi lido pelo Wayback (cópia de 04/12/2026).
6. MTG, Ata nº 07/2025, 101ª Convenção, proposições 80 e 81: `https://www.mtg.org.br/wp-content/uploads/2025/05/101-ATA-No-07-5a-Sessao-plenaria-2025.pdf`. O texto consolidado do regulamento 2025 não foi encontrado.
7. Apoio, sem valor normativo:
   - TrucoHP (Porto Alegre, 2002, pelo Wayback): `https://web.archive.org/web/20040619212359/http://www.terravista.pt/Meco/5075/`.
   - Warken, *CTG, Truco e Lazer*, TCC Unisinos, 2025 (prática em trios e senhas nos CTGs).
   - Não acessíveis online: Toscani (1988) e Ghiorzi Sobrinho, *Manual do Truco Cego* (1988).

## 2. Arquitetura

```
packages/games-core/games/truco-gaucho/   (desde a DESG-09)
  types.ts        contratos JSON: estado, ações, eventos, visão por jogador
  cards.ts        baralho, força das cartas, pontos de envido e flor, nomes
  engine.ts       máquina de estados pura: newMatch, legalActions, apply, viewFor
  bot.ts          adversário virtual: recebe só PlayerView
  local-table.ts  LocalTrucoTable: motor e bot no navegador
  state.ts        validação de uma partida vinda de fora (salva)
  module.ts       adaptação ao contrato GameModule e regulamentos versionados
resources/js/lib/truco/
  storage.ts      localStorage versionado (preferências, partida, estatísticas)
  text.ts         textos em português de ações, perguntas e histórico
resources/js/components/features/games/truco/
  truco-game.tsx  mesa, ações contextuais, placar, histórico, regras, estatísticas
  truco-card.tsx  cartas em SVG próprio (frente, verso e lugar vazio)
```

- **Motor determinístico.** `apply(state, { seat, action }, rng)` valida a intenção contra `legalActions(state, seat)` e lança `TrucoError` se ela não for permitida (fora da vez, carta que não está na mão, pedido fora de ordem…), sem alterar o estado recebido. A aleatoriedade entra só na distribuição, pelo `rng` injetado. Com `seededRng`, a mesma semente reproduz a partida inteira.
- **Fases:** `playing`, que começa pela rodada de cantos (`hand.canto`: o mão e depois o pé pedem envido, cantam flor, dizem `passo` ou vão ao baralho) e segue com jogar, pedir truco/envido/flor e ir ao baralho, → `responding` (quero, não quero, aumentar, envido/flor primeiro) → `handOver` (`nextHand`) → `matchOver`. O truco suspenso pelo envido fica em `hand.suspended` e volta quando o envido acaba.
- **Informação oculta.** `viewFor(state, seat)` devolve só as cartas do próprio jogador; do adversário, apenas a quantidade de cartas (elas só são reveladas no fim da mão). O bot recebe essa visão, nunca o estado completo: os testes verificam que as cartas ocultas não aparecem na visão e que trocá-las não muda a decisão do bot.
- **Bot.** No nível fácil, joga quase ao acaso e só aposta com mãos muito claras. No médio, simula as chances contra mãos aleatórias (40 amostras, sem lembrar as cartas já jogadas) e considera o placar (não recusa o que daria a partida ao adversário). No difícil, lembra todas as cartas vistas e o que o adversário revelou (pontos de envido, flor), resolve o resto da mão por busca exaustiva em cada amostra (160 amostras) e blefa às vezes (cerca de 16% das mãos fracas). Em 200 partidas simuladas: médio × fácil 82%, difícil × fácil 85% e difícil × médio 59%, com cerca de 1,5 ms por decisão do nível difícil.

## 3. Preparação para multiplayer

Desde a DESG-09, `GameTable` (`packages/games-core/core/table.ts`) executa o motor com autoridade: valida, numera, ignora repetições e reconstrói a partida. O servidor e as mesas vieram na DESG-10. A arquitetura está em `docs/plataforma-jogos.md`, seções 3 e 13.

Nas mesas com autoridade, as cartas não jogadas continuam ocultas depois da mão. Contra o computador, elas são mostradas, como antes.

## 4. Duplas (2×2, DESG-13)

Regulamento `truco-gaucho-2x2`, versão `2024.1`. Usa o mesmo `engine.ts` do individual: o assento (0 a 3) joga, e a equipe (assento par ou ímpar) pontua. Tudo o que esta seção não cita é igual à seção 1.

**Não existe regulamento oficial gaúcho de duplas.** O MTG/RS e a CBTG tratam de trios. A base são os textos de entidades da mesma tradição que descrevem a partida de quatro ou o jogo por equipe [8], [9], [10], completados pelas regras por equipe do art. 23 do MTG/RS [4]. Onde nenhum texto decide, a escolha é do projeto e está marcada como **decisão**. A flor cantada pela mesa e o "ir ao baralho" individual foram aprovados pelo responsável do projeto em 15/12/2026.

### 4.1 Mesa, vazas e mão

| Tema | Regra adotada |
|---|---|
| Lugares | Parceiros frente a frente; as equipes se alternam. Joga-se para a direita. O mão anda um lugar a cada mão. |
| Vaza | Vale a carta mais forte de cada dupla. Quem jogou a carta vencedora abre a próxima. |
| Parceiros com cartas iguais | Não é parda: a vaza é da dupla, e abre quem jogou primeiro. |
| Parda | Só entre duplas. Abre de novo quem abriu a vaza empatada. Três pardas: vence a dupla do mão. |
| Placar | Por dupla, 12 ou 24 tentos. |

### 4.2 Decisões da dupla

| Situação | Regra |
|---|---|
| Responder truco, envido ou contraflor | **Decisão:** qualquer um dos dois responde, e a primeira resposta vale pelos dois. A segunda é recusada (`stale`) sem efeito, mesmo que chegue no mesmo instante. |
| Aumentar | Só a dupla que aceitou a última aposta, por qualquer um dos dois. Na vez de jogar, pede quem está na vez. |
| Ninguém responde | **Decisão:** o prazo é um só. O servidor responde "não quero". O aviso de inatividade conta para quem estava ausente; com os dois presentes, para o primeiro da ordem. |
| Ir ao baralho | **Decisão:** quem vai ao baralho sai da mão, e o parceiro continua sozinho. As cartas já jogadas contam. A mão termina quando os dois saem. |

### 4.3 Envido e flor

| Tema | Regra adotada |
|---|---|
| Rodada de cantos | Os quatro, do mão ao pé. |
| Envido | Vale o melhor de cada dupla. No empate, ganha quem está mais perto do mão. Os pontos são ditos na ordem, e só por quem supera o que está na mesa. |
| Flor | Cada flor da dupla vale 3. Quem joga a primeira carta sem cantar perde a flor. |
| Alguém pede envido e há flor na mesa | **Decisão:** a flor é obrigatória e vem antes, então a mesa a canta sozinha. Assim ninguém ganha um envido que não existia. |
| Flor contra flor | Aceita a contraflor, a melhor flor leva 3 por flor em jogo. "Com flor me achico" vale as flores de quem cantou mais 1 por flor de quem desiste. |

### 4.4 O que ficou de fora

- Trios, "malos e buenos", melhor de três, Lei do Jogo, "contraflor e o resto".
- Senhas. A prática existe nos trios, mas aqui toda frase é vista pelos quatro, e não há conversa entre parceiros.
- A restrição do MTG/PC [9] de que, depois de um truco antes da primeira carta, os companheiros de quem pediu não podem chamar envido. No motor, quem responde ao truco é que pode colocar o envido na frente.
- Jogar em duplas contra o computador.

### 4.5 Fontes das duplas

Acessadas em 15/12/2026. O Pagat e a cópia arquivada do MTG/RS não responderam nesta data; vale a leitura da DESG-07.

8. MTG/SC, *Regulamento Esportivo: Jogos Tradicionalistas* (cita partidas de quatro): `https://www.mtgsc.com.br/wp-content/uploads/2022/08/Regulamento-Esportivo-Jogos-Tradicionalistas-MTG-SC.pdf`.
9. MTG/PC, Anexo 05, art. 10: `https://www.mtgpc.com.br/documentos/11/20180926212658_7151.pdf`.
10. CBTG (só trios): `https://www.cbtg.com.br/documentos/10/20190326033213_6119.pdf`.

## Quando um arquivo do jogo não chega (DESG-25)

O jogo é baixado depois da página. Se um dos arquivos falhar:

1. O esqueleto continua na tela, com a altura já reservada.
2. O portal espera o site responder, baixa os arquivos de novo e recarrega a página **uma vez**.
3. Se falhar de novo, aparece "Tentar novamente". Sem resposta do site, a página não é recarregada.

A partida e as preferências ficam no `localStorage` e não se perdem. O código está em `resources/js/lib/chunk-recovery.ts` e vale para todos os jogos e ferramentas.

- **Por que recarregar:** nos três motores testados, repetir o `import()` não gera um novo pedido. No WebKit (Safari), nem a recarga gera, e por isso os arquivos são baixados antes com `cache: 'reload'`.
- **Para conferir:** `tests/e2e/publico/truco.mjs` faz 20 cargas no celular e derruba conexões de verdade em Chromium, Firefox e WebKit.
- **Ao medir com Lighthouse em container**, use `--shm-size=1g`. Com os 64 MB padrão, o Chromium perde pedidos (`ERR_INSUFFICIENT_RESOURCES`).
