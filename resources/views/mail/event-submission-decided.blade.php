Olá!

Você escreveu para a Agenda Regional sobre: {!! $name !!}

@switch($decision)
@case('event.approved')
A redação analisou e aprovou o seu evento. {{ $public ? 'Ele está na agenda.' : 'Neste momento, a página dele não está aberta ao público.' }}
@break
@case('event.linked')
{{ $public ? 'Este evento já estava na agenda. Juntamos o seu envio ao que já existe, sem criar outra página.' : 'A redação já tinha um registro deste evento e juntou o seu envio a ele. Neste momento, não há página aberta ao público.' }}
@break
@case('correction.approved')
A redação conferiu a sua correção e atualizou o evento. Pode ser que só uma parte do que você enviou tenha sido usada.
@break
@case('cancellation.approved')
A redação conferiu a informação e marcou o evento como cancelado.
@break
@case('event.rejected')
A redação analisou o seu envio e decidiu não publicar o evento na agenda.
@break
@default
A redação analisou a sua informação e decidiu não mudar o evento por causa dela.
@endswitch
@if ($link)

Veja a página:
{!! $link !!}
@endif

Obrigado por ajudar a agenda. Esta é uma mensagem automática, enviada uma só vez, porque este e-mail foi confirmado no envio.
