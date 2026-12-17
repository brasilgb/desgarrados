# Minuta: pedido ao MTG para reusar os calendários

**Situação: minuta. Não foi enviada.** Quem envia é o responsável pelo portal, depois de preencher os campos entre colchetes. Até a resposta, as duas fontes ficam inativas e nenhum evento delas é publicado sozinho.

**Para:** Movimento Tradicionalista Gaúcho (MTG), pelo canal oficial indicado em https://www.mtg.org.br
**Assunto:** Autorização para divulgar os calendários oficiais no portal Desgarrados

---

Prezados,

Sou [nome completo], responsável pelo Desgarrados ([endereço do portal]), portal gratuito sobre a cultura do Rio Grande do Sul. Ele tem uma Agenda Regional, e gostaríamos de ajudar a divulgar os rodeios e eventos tradicionalistas.

Pedimos autorização para usar as informações das planilhas publicadas em https://www.mtg.org.br/calendarios-de-rodeio/ (Calendário de Rodeios e Calendário Geral), nestas condições:

1. **O que usamos:** só nome do evento, entidade, município, região e datas. Não copiamos textos, imagens, logotipos nem dados de contato de pessoas.
2. **Crédito:** cada evento cita o MTG como fonte, com link para a página oficial, e não sugere parceria ou apoio.
3. **Revisão:** uma pessoa da nossa redação confere cada evento antes de publicar.
4. **Leitura:** consulta automática de baixa frequência, no máximo [uma] por dia.
5. **Correções:** alteramos ou retiramos o que for pedido, e paramos de usar os calendários se a autorização for encerrada.
6. **Publicidade:** o portal é gratuito e hoje não tem anúncios. Poderá ter no futuro, identificados e separados da agenda.

Pedimos que nos respondam:

- Autorizam esse uso, para 2026 e para as próximas temporadas?
- Há algum crédito ou condição que preferem?
- Quando sai o calendário de 2027, e qual é o melhor endereço para acompanhá-lo?
- Há um contato para confirmar local, horário e cancelamentos?

Se preferirem que os dados não sejam usados, basta nos dizer, e nada será publicado a partir deles.

Agradecemos a atenção.

[Nome completo]
[E-mail e telefone de contato]
[Data]

---

## Depois da resposta

- **Guarde** a mensagem recebida e anote a data no registro da fonte, no painel.
- **Autorizado:** simule com `php artisan agenda:importar {fonte} --dry-run`, ative a fonte e revise cada evento. `AGENDA_AUTO_PUBLISH` continua `false`.
- **Negado ou sem resposta:** as fontes ficam inativas. Os eventos podem ser cadastrados à mão, com confirmação da entidade.
