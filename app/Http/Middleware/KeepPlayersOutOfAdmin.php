<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Players never reach the admin panel. A page visit (e.g. Fortify's post-verification redirect to
 * /admin) sends them to their club profile; any other request is refused outright.
 */
class KeepPlayersOutOfAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->isPlayer()) {
            abort_unless($request->isMethod('GET') && ! $request->expectsJson(), 403);

            return redirect()->route('club.profile.edit');
        }

        return $next($request);
    }
}
