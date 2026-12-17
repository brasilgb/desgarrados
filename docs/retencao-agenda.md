# Retenção dos envios da agenda (DESG-24)

**Situação: proposta técnica, desligada (`AGENDA_RETENCAO=false`).** Só ligue depois de aprovar o texto de `docs/proposta-privacidade-agenda.md`.

## Ciclo de um envio

| Situação | Prazo | O que acontece | Já ativo? |
| --- | --- | --- | --- |
| Não confirmado | 7 dias | Pedido e imagem apagados (`agenda:limpar-envios`) | Sim |
| Confirmado, sem decisão | Dia 23 | Um aviso por e-mail: o pedido vence em 7 dias | Não |
| Confirmado, sem decisão | Dia 30, e pelo menos 7 dias depois do aviso | Contato, textos e imagem apagados; o pedido vira "vencido" | Não |
| Decidido | 90 dias | E-mail de contato apagado (`agenda:limpar-envios`) | Sim |
| Decidido | 90 dias | Textos, explicação, link, nota interna e detalhes do histórico apagados | Não |
| Imagem sem dono | 1 dia | Arquivo apagado (`agenda:limpar-envios`) | Sim |
| Evento publicado | Sem prazo | Nunca é tocado pela retenção | — |

- **O que resta de um pedido anonimizado:** município, estado, categoria, datas, situação do evento e o histórico de ações (o quê, quem da redação e quando). O nome vira "Envio anonimizado".
- **Se o aviso não sair,** os 7 dias contam da falha definitiva. Enquanto ele espera na fila, o pedido não vence.
- **Uma decisão da redação sempre vence a corrida** com a limpeza.

## Ligar

```bash
php artisan agenda:retencao --simular   # só conta, não grava
# AGENDA_RETENCAO=true no .env; o agendador roda todo dia às 10:10
```

`AGENDA_SEM_DECISAO_DIAS` (30), `AGENDA_AVISO_PREVIO_DIAS` (7) e `AGENDA_CONTATO_DIAS` (90) mudam os prazos. Mude também o texto da política. Na primeira execução, pedidos antigos recebem o aviso antes de vencer.

## Cópias de segurança

Um dado apagado continua nas cópias antigas até elas vencerem. Nenhum prazo está definido hoje. Proposta, para sua decisão:

- **Guardar cada cópia por 30 dias** e apagar a mais velha a cada cópia nova. Assim, um contato some de todo lugar em até 120 dias depois da decisão (90 + 30).
- **Cópia feita antes de uma publicação:** o mesmo prazo. Nenhuma fica "para sempre".
- **Guardar cifrada, fora do servidor,** com acesso só de quem responde pelo portal.
- **Depois de restaurar uma cópia,** rode `agenda:limpar-envios` e `agenda:retencao` antes de abrir o portal: ela traz de volta o que já tinha sido apagado.
