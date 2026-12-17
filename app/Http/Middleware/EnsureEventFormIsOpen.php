<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * "Divulgue seu evento" opens in production only when someone turns it on (AGENDA_FORMULARIO), after the
 * privacy policy and the e-mail are ready. Links already sent by e-mail keep working.
 */
class EnsureEventFormIsOpen
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless((bool) config('agenda.submissions.form_open'), 404);

        return $next($request);
    }
}
