# Mesas online: privacidade e menores de idade (proposta)

Status: **preparado na DESG-12, aguardando aprovação jurídica**. O texto publicado não mudou. A seção nova está pronta no código e só aparece com `LEGAL_ONLINE_TABLES_APPROVED=true`. Não abra as mesas ao público antes dessa aprovação.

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
| Frases prontas | Não são guardadas | — | Quem está na mesa, na hora |

Não há conversa livre, áudio, vídeo, localização nem dado de pagamento nas mesas. Quem exclui a conta perde os totais, as denúncias recebidas são apagadas, as denúncias feitas ficam sem ligação com a pessoa e o histórico que ainda existir também.

O servidor web e os provedores podem manter registros de acesso próprios. Os prazos deles não dependem deste código.

## 2. Texto preparado para a Política de Privacidade

Está em `resources/js/components/legal/online-tables-policy.tsx`. Para ler como ficará, ligue `LEGAL_ONLINE_TABLES_APPROVED=true` só no ambiente local e abra `/politica-de-privacidade#mesas-online`. Cobre: idade, dados da partida, lista pública, convidados, presença, prazo de 30 dias, totais, classificação, sinais de manipulação, denúncias, exclusão da conta e ausência de apostas. A parte da classificação entrou na DESG-14 e também precisa de aprovação.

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
| Texto da política | **Pendente: aprovação jurídica** |
| Se a declaração de idade é suficiente | **Pendente: aprovação jurídica** |
| Classificação pública: quem oculta o perfil fica fora | Adotado na DESG-14; **pendente: aprovação jurídica** |
| Prazo da lista de apelidos recusados | **Pendente** |
| Prazo dos registros de acesso do servidor web | **Pendente** |
| Avisar quem já tem conta sobre a mudança | **Pendente** |
