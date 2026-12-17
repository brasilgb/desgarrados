# Minuta de privacidade: "Divulgue seu evento"

**Situação: minuta para aprovação de Anderson. Nada foi publicado.** A Política de Privacidade do portal não mudou e ainda não fala deste formulário. Os prazos abaixo foram conferidos no código em 16/12/2026. Recomenda-se revisão por advogado.

## Texto proposto

### Acrescentar, em "Dados, finalidades e bases legais"

> **Envio de eventos, correções e cancelamentos.** O formulário "Divulgue seu evento" recebe os dados do evento, um e-mail de contato e, se você quiser, uma imagem. Para informar uma correção ou um cancelamento, pedimos também uma explicação e, se houver, um link que confirme.
>
> **O que é privado.** O e-mail de contato, a explicação e o link enviado com ela são vistos só pela redação e nunca aparecem no portal. O e-mail fica cifrado no banco de dados.
>
> **Para que usamos o e-mail.** Para enviar o link de confirmação, para avisar uma vez da decisão da redação e para tirar dúvidas sobre o envio. Não o usamos para divulgação. Sem a confirmação, a redação não recebe o envio.
>
> **O que pode ficar público.** Se a redação aprovar: nome, município, categoria, datas, horários, local, endereço, organização, descrição, entrada, link oficial e imagem. Não inclua telefone, e-mail ou outros dados de pessoas nesses campos.
>
> **Imagem.** Aceitamos JPEG, PNG ou WebP de até 5 MB. Regravamos a imagem sem os dados que a câmera costuma guardar, como localização e aparelho. Ela fica privada até a aprovação e só é pública enquanto o evento estiver publicado. Ao enviar, você declara que pode autorizar o uso.

### Acrescentar, em "Conservação, segurança e crianças e adolescentes"

> **Envios da agenda.** Um envio não confirmado é apagado, com a imagem, depois de 7 dias. O e-mail de contato é apagado 90 dias depois da decisão da redação. Enquanto um envio confirmado espera a decisão, o contato continua guardado. Os dados públicos de um evento aprovado ficam na agenda.

### Acrescentar, em "Cookies, armazenamento e registros técnicos"

> Enquanto você preenche o formulário de eventos, os dados públicos ficam guardados na aba do navegador, para não se perderem se a página recarregar. O e-mail e a imagem não ficam. O rascunho é apagado no envio ou quando você fecha a aba.

### Se a retenção proposta for aprovada (DESG-24)

Troque o parágrafo "Envios da agenda" por este:

> **Envios da agenda.** Um envio não confirmado é apagado, com a imagem, depois de 7 dias. Um envio confirmado que a redação não decidir em 30 dias também é apagado; avisamos por e-mail pelo menos 7 dias antes. Depois de uma decisão, o e-mail de contato, a explicação e os textos do pedido são apagados em 90 dias. Guardamos só dados que não identificam ninguém, como município, categoria e datas. Os dados públicos de um evento aprovado ficam na agenda. As cópias de segurança vencem em 30 dias.

O código está pronto, testado e **desligado** (`docs/retencao-agenda.md`). O prazo das cópias depende de quem cuida do servidor.

## O que o código faz hoje

| Promessa | Onde | Conferido |
| --- | --- | --- |
| Não confirmados apagados depois de 7 dias, com a imagem | `agenda:limpar-envios`, todo dia às 03:50 (`AGENDA_ABANDONADOS_DIAS=7`) | Teste automático. Como a limpeza é diária, o apagamento acontece até um dia depois do prazo |
| Contato apagado 90 dias depois da decisão | O mesmo comando (`AGENDA_CONTATO_DIAS=90`) | Teste automático. Apaga o e-mail cifrado e o código usado para reconhecê-lo |
| Pedidos confirmados **sem decisão** | **Não há prazo.** O contato e a imagem ficam até a redação decidir; só então começam os 90 dias | Teste automático |
| Um aviso por decisão, sem motivo interno | `event_submission_notices` e `SendSubmissionDecision` | Testes automáticos e ensaio |
| Contato cifrado e só para a redação | `EventSubmission` e `EventSubmissionPolicy` | Teste automático |
| Imagem sem metadados e privada até a aprovação | `EventImage` | Teste automático |

Os dois prazos dependem do agendador no ar. Sem ele, nada é apagado.

## Lacunas para você decidir

Nenhum prazo ou contato foi inventado. O que falta:

1. **Pedidos confirmados que ninguém decide:** hoje ficam sem limite. Há uma proposta pronta de 30 dias, com aviso, para aprovar.
2. **O resto do pedido depois da decisão:** dados propostos, explicação, link, motivo interno e histórico ficam sem prazo, inclusive em pedidos rejeitados. A proposta apaga tudo isso em 90 dias. Podem conter dados de pessoas, se alguém os escreveu ali.
3. **Canal e responsável:** a política ainda não traz o controlador nem o canal para pedidos dos titulares. Sem isso, a pessoa não sabe a quem pedir a exclusão.
4. **Base legal** do contato e do aviso de decisão: a minuta não afirma nenhuma.
5. **Serviço de e-mail:** o provedor escolhido recebe o endereço e o texto das mensagens. Falta dizer qual é, onde trata os dados e por quanto tempo guarda registros.
6. **Cópias de segurança e registros do servidor:** um contato apagado continua nas cópias antigas até elas vencerem, e não há prazo definido. Proposta: 30 dias.
7. **Endereço IP:** os limites contra abuso usam o IP por uma hora. No cache em banco, a linha vencida pode continuar gravada até ser substituída ou limpa. As sessões do portal também guardam o IP.
8. **Crianças e adolescentes em cartazes e fotos:** não há pergunta nem orientação própria no formulário.

## Depois da aprovação

O texto entra em `resources/js/pages/portal/legal-document.tsx`, em uma etapa própria. Até lá, o formulário não deve ser aberto ao público.
