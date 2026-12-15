# Mesas online: privacidade e menores de idade

Status: **texto aprovado pelo responsável do projeto em 15/12/2026** e publicado na Política de Privacidade, com as partes da classificação e dos campeonatos. `LEGAL_ONLINE_TABLES_APPROVED=false` esconde a seção. Mudar o que o texto diz exige nova aprovação.

## 1. O que a aplicação guarda hoje

| Dado | Onde | Por quanto tempo | Quem vê |
|---|---|---|---|
| Apelido do jogador ou do convidado | MySQL | 30 dias depois do fim da partida | Quem está na mesa e a administração |
| Cada jogada, com horário | MySQL | 30 dias depois do fim | Ninguém pelo portal; só quem acessa o banco |
| Semente das cartas, cifrada | MySQL | 30 dias depois do fim | Ninguém |
| Totais por jogador com conta: partidas, vitórias, concluídas, abandonos e tentos | MySQL | Enquanto a conta existir | Só o próprio jogador, em `/clube/perfil` |
| Pontuação por modalidade, partidas, vitórias e derrotas na classificação | MySQL | Enquanto a conta existir | Qualquer pessoa, com a classificação ligada, o perfil visível e o mínimo de partidas |
| Pontos que cada partida somou ou tirou | MySQL | 30 dias depois do fim | O próprio jogador e a administração |
| Ocorrências suspeitas: quem, o quê e quantas vezes | MySQL | 30 dias depois da última repetição | A administração |
| Intervenções na classificação, com justificativa | MySQL (auditoria) | Sem prazo | A administração |
| Data da declaração de 18 anos | MySQL | Conta: enquanto existir. Convidado: sai com a partida | Ninguém pelo portal |
| Mesa no salão: apelido do anfitrião, modalidade, lugares ocupados, regras e situação | MySQL | Na lista enquanto existir e até 5 min depois do fim | Qualquer pessoa |
| Presença no salão: código derivado da conta | Redis | 45 s sem renovação | Ninguém; a lista mostra só o total |
| Denúncia de apelido: apelido, motivo, quem denunciou | MySQL | 30 dias depois da decisão; pendente, até a decisão | A administração, sem ver quem denunciou |
| Apelidos recusados, sem dizer de quem eram | MySQL | Sem prazo | Ninguém pelo portal |
| Cookie `desgarrados_mesa` do convidado, cifrado; no banco fica só o hash | Navegador e MySQL | 24 h no navegador; o hash sai com a partida | Ninguém |
| Sessões de reconexão e relógios | Redis | Temporário | Ninguém |
| Endereço IP, para limitar conexões | Memória do servidor de jogos | Enquanto a conexão dura | Ninguém; não vai para o log do servidor de jogos |
| Preferências da mesa: som, volume, modo silencioso e dicas | `localStorage` | Até a pessoa limpar | Só o navegador |
| Campeonatos: apelido, inscrição, parceiro, confrontos, placares e colocação | MySQL | Sem prazo; com a conta excluída, a inscrição perde a ligação com a pessoa | Qualquer pessoa, na página do campeonato, mesmo com o perfil oculto |
| Conquistas de campeonato | MySQL | Enquanto a conta existir | Qualquer pessoa, no perfil público |
| Convites de dupla, presença e aceite do regulamento | MySQL | Com o campeonato | Quem participa e a administração |
| Avisos internos de campeonato | MySQL | 90 dias | O próprio jogador |
| Ocorrências e decisões de campeonato, com justificativa | MySQL | Sem prazo | A administração; a justificativa do cancelamento é pública |
| Frases prontas | Não são guardadas | — | Quem está na mesa, na hora |

Não há conversa livre, áudio, vídeo, localização nem dado de pagamento nas mesas. Quem exclui a conta perde os totais, as denúncias recebidas são apagadas, as denúncias feitas ficam sem ligação com a pessoa e o histórico que ainda existir também.

O servidor web e os provedores podem manter registros de acesso próprios. Os prazos deles não dependem deste código.

## 2. Texto da Política de Privacidade

Está em `resources/js/components/legal/online-tables-policy.tsx`. Aparece em `/politica-de-privacidade#mesas-online`. Cobre: idade, dados da partida, lista pública, convidados, presença, prazo de 30 dias, totais, classificação, sinais de manipulação, denúncias, exclusão da conta e ausência de apostas. A parte da classificação entrou na DESG-14, e a dos campeonatos, na DESG-15.

## 3. Idade

Decidido na DESG-12: mesas com outras pessoas, só para maiores de 18 anos, por **declaração**. A conta declara uma vez; o convidado, em cada mesa. O servidor recusa quem não declarou. O jogo contra o computador não pergunta nada.

Declaração não é verificação: uma pessoa mais nova pode marcar a caixa. A Lei nº 15.211/2025 (Estatuto Digital da Criança e do Adolescente) trata de serviços de acesso provável por esse público. Se a declaração basta neste caso é pergunta para a revisão jurídica.

## 4. Decisões

| Assunto | Situação |
|---|---|
| Idade mínima e forma de declarar | Decidido: 18 anos, por declaração |
| Histórico detalhado | Decidido: 30 dias |
| Totais | Decidido: enquanto a conta existir |
| Apostas, créditos e prêmios | Decidido: não há |
| Texto da política | Aprovado em 15/12/2026 |
| Se a declaração de idade é suficiente | **Pendente: aprovação jurídica** |
| Classificação pública: quem oculta o perfil fica fora | Decidido: aprovado com o texto |
| Prazo da lista de apelidos recusados | **Pendente** |
| Prazo dos registros de acesso do servidor web | **Pendente** |
| Avisar quem já tem conta sobre a mudança | **Pendente** |
| Texto sobre campeonatos (seção 5) | Aprovado em 15/12/2026 |

## 5. Texto sobre campeonatos (DESG-15, aprovado em 15/12/2026)

> Quem se inscreve em um campeonato aceita o regulamento dele e tem o apelido, a dupla, os confrontos, os placares e a colocação exibidos na página pública do campeonato, mesmo com o perfil oculto. O resultado fica guardado sem prazo, como registro da competição. As jogadas são apagadas 30 dias depois, como nas outras mesas. Campeão e vice recebem uma conquista simbólica no perfil. Os avisos sobre convites, horários e resultados ficam só dentro do portal e são apagados em 90 dias. As partidas de campeonato não valem pontos na classificação. Quem exclui a conta perde as conquistas, e a inscrição deixa de ter ligação com a pessoa.

Está na Política de Privacidade. A página de inscrição também avisa da exposição do apelido e dos resultados, junto do aceite do regulamento.
