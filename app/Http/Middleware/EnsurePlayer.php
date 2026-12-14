<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The club area belongs to player accounts; staff accounts are sent to their own panel. */
class EnsurePlayer
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null || ! $user->isPlayer() || $user->playerProfile === null) {
            return $user?->canAccessAdmin() ? redirect()->route('admin.dashboard') : redirect()->route('home');
        }

        return $next($request);
    }
}
