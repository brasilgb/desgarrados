/**
 * Section of the privacy policy about the online tables. Prepared in DESG-12 and shown only when
 * LEGAL_ONLINE_TABLES_APPROVED is on, which waits for the legal review (docs/privacidade-mesas-online.md).
 */
export default function OnlineTablesPolicy() {
    return <section id="mesas-online" className="space-y-3 rounded-2xl border border-[#ded5c5] bg-white p-5 text-sm leading-6">
        <h2 className="font-serif text-xl font-bold text-[#31453b]">Mesas online de jogos</h2>
        <p>As mesas com outras pessoas são só para maiores de 18 anos. Antes de sentar, a pessoa declara que tem 18 anos ou mais, e guardamos a data dessa declaração. Não pedimos data de nascimento nem documento. Jogar contra o computador não exige declaração nem conta.</p>
        <p>Para a partida acontecer, guardamos o apelido usado na mesa, as jogadas e o resultado. Quem está na mesa vê o apelido e as jogadas. Quem abre uma mesa no salão tem o apelido, a modalidade, os lugares ocupados, as regras escolhidas e a situação da mesa exibidos na lista pública enquanto ela existir e por até cinco minutos depois do fim. Quem senta em mesa de outra pessoa não aparece na lista. Mesas privadas nunca aparecem.</p>
        <p>Quem entra por convite não precisa de conta: informa só um apelido e recebe um cookie necessário, válido por 24 horas, que mantém o seu lugar. A presença no salão é um sinal temporário, que some em menos de um minuto depois que a pessoa sai.</p>
        <p>O histórico detalhado das partidas é apagado 30 dias depois do fim. Para quem tem conta, ficam só os totais de partidas, vitórias, concluídas, abandonos e tentos, enquanto a conta existir. As frases prontas trocadas na mesa não são guardadas.</p>
        <p>As partidas públicas do salão entre pessoas com conta valem pontos na classificação, quando ela está aberta. A classificação é pública e mostra apelido, posição, pontos, partidas, vitórias, derrotas e aproveitamento, por modalidade. Só aparece quem jogou o mínimo de partidas e deixa o perfil visível: ocultando o perfil, a pessoa sai da lista e continua podendo jogar. Os pontos são calculados automaticamente a partir dos resultados e não valem dinheiro nem prêmio.</p>
        <p>Para calcular os pontos, guardamos quanto cada partida somou ou tirou de cada jogador. Esse detalhe, com parceiro e adversários, só aparece para a própria pessoa e para a administração, e é apagado depois de 30 dias. A pontuação e os totais ficam enquanto a conta existir.</p>
        <p>Para proteger a classificação, o sistema anota sinais de manipulação, como muitas partidas seguidas entre as mesmas pessoas, abandonos repetidos e jogadas irregulares. Uma pessoa da administração analisa cada caso, e nenhuma conta é punida automaticamente. Um resultado pode ser anulado, com justificativa registrada. Essas anotações são apagadas em 30 dias; o registro da decisão fica na auditoria.</p>
        <p>Apelidos podem ser denunciados. Guardamos o apelido, o motivo e um código que impede denúncias repetidas. A pessoa denunciada não fica sabendo quem denunciou. A denúncia é apagada 30 dias depois da decisão. Um apelido recusado pela administração fica numa lista, sem ligação com a conta, para não voltar a ser usado.</p>
        <p>Quem exclui a conta perde os totais, a pontuação e as denúncias recebidas, e o histórico que ainda existir deixa de ter ligação com a pessoa. Nas mesas não há conversa livre, apostas, créditos que valham dinheiro nem prêmios, e o apoio financeiro ao portal não muda nada no jogo.</p>
    </section>;
}
