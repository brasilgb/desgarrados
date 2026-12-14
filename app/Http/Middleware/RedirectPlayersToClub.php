<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The /settings pages use the admin layout; players manage their account inside the club instead. */
class RedirectPlayersToClub
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->isPlayer()) {
            return redirect()->route('club.account.edit');
        }

        return $next($request);
    }
}
