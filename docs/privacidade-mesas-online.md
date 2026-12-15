# Mesas online: privacidade e menores de idade (proposta)

Status: **proposta da DESG-11, sem efeito**. Os textos publicados (`legal-document.tsx`) não foram alterados. Precisa de decisão do responsável pelo portal e de revisão jurídica antes de abrir as mesas ao público.

## 1. O que a aplicação guarda hoje

| Dado | Onde | Por quanto tempo | Quem vê |
|---|---|---|---|
| Apelido do jogador ou do convidado | MySQL | 30 dias depois do fim da partida | O adversário e a administração |
| Cada jogada, com horário | MySQL | 30 dias depois do fim | Ninguém pelo portal; só quem acessa o banco |
| Semente das cartas, cifrada | MySQL | 30 dias depois do fim | Ninguém |
| Totais por jogador com conta: partidas, vitórias, abandonos e tentos | MySQL | Enquanto a conta existir | Só o próprio jogador, em `/clube/perfil` |
| Cookie `desgarrados_mesa` do convidado, cifrado; no banco fica só o hash | Navegador e MySQL | 24 h no navegador; o hash sai com a partida | Ninguém |
| Sessões de reconexão e relógios | Redis | Temporário | Ninguém |
| Endereço IP, para limitar conexões | Memória do servidor de jogos | Enquanto a conexão dura | Ninguém; não vai para o log do servidor de jogos |
| Preferências da mesa: som, volume, modo silencioso e dicas | `localStorage` | Até a pessoa limpar | Só o navegador |
| Frases prontas | Não são guardadas | — | O adversário, na hora |

Não há conversa livre, áudio, vídeo, localização nem dado de pagamento nas mesas. Quem exclui a conta perde os totais, e o histórico que ainda existir fica sem ligação com a pessoa.

O servidor web e os provedores podem manter registros de acesso próprios. Os prazos deles não dependem deste código.

## 2. Texto sugerido para a Política de Privacidade

> **Mesas online de jogos.** Para jogar com outra pessoa, guardamos o apelido usado na mesa, as jogadas e o resultado. Quem entra como convidado não precisa de conta: informa só um apelido e recebe um cookie necessário, válido por 24 horas, que mantém o seu lugar. O adversário vê o apelido e as jogadas. O histórico detalhado é apagado 30 dias depois do fim da partida. Para quem tem conta, ficam apenas os totais de partidas, vitórias, abandonos e tentos, até a exclusão da conta. As frases prontas trocadas na mesa não são guardadas. Não há conversa livre, apostas nem prêmios em dinheiro.

> **Preferências da mesa.** Som, volume, modo silencioso e dicas ficam só no armazenamento local do navegador.

## 3. Menores de idade

Situação atual: o cadastro e a entrada de convidados **não perguntam a idade**. O risco é reduzido pelo desenho da mesa: só por convite, sem conversa livre, sem dados pessoais visíveis além do apelido, sem dinheiro. O apelido é livre, então alguém pode escrever nele um dado pessoal.

A LGPD (art. 14) exige que o tratamento de dados de crianças e adolescentes atenda ao seu melhor interesse e trata do consentimento de um dos pais ou do responsável para crianças. O Estatuto Digital da Criança e do Adolescente (Lei nº 15.211/2025) traz outros deveres para serviços de acesso provável por esse público. Se e como cada um se aplica aqui é pergunta para a revisão jurídica.

| Opção | Efeito |
|---|---|
| **A. Contas a partir de 18 anos, por declaração; convidado com aviso (sugerida para começar)** | Um campo no cadastro e um aviso na entrada. Simples e sem coletar data de nascimento. Declaração não é verificação. |
| B. Contas a partir de 13 ou 16 anos, com autorização do responsável | Exige registrar e conferir a autorização, o que traz mais dados pessoais. |
| C. Livre, como hoje | Nada a fazer no código. Precisa de parecer que o sustente. |

Campeonatos e rankings devem esperar essa decisão.

## 4. Decisões necessárias

1. Aprovar ou ajustar o texto da seção 2.
2. Escolher a regra de idade da seção 3.
3. Confirmar que os totais ficam até a exclusão da conta.
4. Definir o prazo dos registros de acesso do servidor web na produção.
5. Confirmar se quem já tem conta deve ser avisado da mudança na política.
