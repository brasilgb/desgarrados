Olá!

@if ($isEvent)
Recebemos neste endereço o envio de um evento para a Agenda Regional.
@else
Recebemos neste endereço uma informação sobre um evento da Agenda Regional.
@endif
Para que a redação possa analisar, abra o link e toque em "Confirmar":

{!! $link !!}

O link vale por {{ $hours }} horas e só pode ser usado uma vez. O envio é gratuito, e a publicação depende da análise da redação.

Não foi você? Ignore esta mensagem: sem a confirmação, nada é analisado e os dados são apagados.
