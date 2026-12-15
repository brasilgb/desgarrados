# Campeonatos

Eliminatórias gratuitas de Truco Gaúcho, individuais e em duplas (DESG-15). As partidas usam as mesmas mesas, o mesmo servidor e as mesmas regras de `docs/mesas-online.md`.

## Do rascunho ao campeão

| Situação | O que acontece | Quem faz |
|---|---|---|
| Rascunho | Tudo pode mudar. Só a administração vê | Administração |
| Publicado | Aparece em `/jogos/campeonatos`. As inscrições seguem as datas. O código do sorteio é fixado | Administração |
| Chaves geradas | Exige inscrições encerradas e autorização. Ninguém mais entra | Administração |
| Em andamento | Presença, mesas, W.O., resultados e avanço acontecem sozinhos | Sistema |
| Encerrado | Campeão e vice recebem a conquista | Sistema |
| Cancelado | Fecha as mesas, sem campeão. A justificativa é pública | Administração |

Suspender para os prazos e não interrompe partida em andamento. `php artisan tournaments:run` roda a cada minuto pelo agendador e cuida dos prazos: **sem o agendador, não há W.O. automático**.

## Regras

- **Inscrição:** conta de jogador ativa, e-mail confirmado, 18 anos declarados e aceite do regulamento na versão atual. Uma inscrição por pessoa em cada campeonato. A dupla só ocupa vaga depois que os dois confirmam.
- **Presença:** abre 30 minutos antes. A mesa abre quando todos confirmam, mesmo antes do horário.
- **W.O.:** quem não confirma, ou não fica pronto na mesa, dentro da tolerância. Se os dois lados faltam, ninguém avança, e o próximo adversário passa direto. Na final, não há campeão.
- **Empate:** não existe no Truco. Partida sem vencedor (falha, encerramento pela administração) não conta e é jogada de novo.
- **Falha do serviço:** se o servidor de partidas está fora ou acabou de voltar, os prazos recomeçam em vez de virar W.O.
- **Regulamento:** escrito a partir das configurações, com versão. Mudar regra ou data cria outra versão e avisa os inscritos. As antigas continuam acessíveis.
- **Correção:** antes de a rodada seguinte começar, o vencedor certo só toma o lugar. Depois, exige marcar o rejogo: os confrontos que vieram do erro são anulados, as conquistas saem, e o novo horário dá pelo menos 30 minutos de aviso.

## Sorteio: como conferir

1. Na publicação, o sistema escolhe um código de 64 caracteres e mostra o SHA-256 dele. O código só aparece com as chaves.
2. As inscrições confirmadas são numeradas de 1 a n pela ordem de confirmação e postas em fila, com posições a partir de 0.
3. Para i de n−1 até 1: j = os 13 primeiros dígitos hexadecimais de HMAC-SHA256(mensagem = i em texto, chave = código em texto), módulo i+1. Trocam-se as posições i e j.
4. A chave tem a menor potência de 2 que comporta todos. As folgas vão para os confrontos 0, 1/2, 1/4, 3/4… (o número da folga com os bits ao contrário).
5. Em ordem, cada confronto tira da fila um participante, se for de folga, ou dois.

Código: `app/Support/Tournaments/Draw.php`.

## Decisões de arquitetura

| Decisão | Motivo |
|---|---|
| Domínio próprio em `app/Actions/Tournaments`, ligado às mesas por eventos (`GameMatchEnded`, `GameResultConflicted`) | As regras do Truco não sabem que existe campeonato |
| Visibilidade `tournament` na mesa | Fora do salão, do Elo e dos limites de mesas. Só entra quem está no confronto |
| A série inteira usa a mesma mesa | Reconexão e revanche já existiam |
| Resultado gravado na transação da partida | Não há momento em que a partida acabou e a chave não sabe |
| Ordem de travas: classificação, campeonato, mesa, confronto | Evita impasse entre resultado, desistência e decisão da administração |
| Conquistas e placares em tabelas próprias | Sobrevivem à limpeza das jogadas em 30 dias |
| Jogo e formato vêm de `GameCatalog` | A Canastra entra pelo catálogo, sem mudar as chaves |

Tabelas: `tournaments` e `tournament_*` (rules, rounds, entries, members, invitations, pairings, checkins, games, incidents), `player_achievements` e `notifications`. Parâmetros em `config/games.php`, bloco `tournaments`.

## Operação

`/admin/campeonatos`: criar, publicar, encerrar inscrições, gerar chaves, iniciar, suspender, cancelar, remarcar rodada ou confronto, decidir W.O., corrigir, desclassificar e analisar ocorrências. Tudo vai para a auditoria.

Avisos são só internos, em `/clube/campeonatos`, e saem depois de 90 dias. Não há e-mail nem push: quem não abre o portal não fica sabendo do horário.
