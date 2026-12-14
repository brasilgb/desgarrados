<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Records "última atividade" for administrators, at most once every few minutes per account. */
class TrackLastSeen
{
    private const RESOLUTION_MINUTES = 5;

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $user = $request->user();
        if ($user !== null && $user->is_active && ($user->last_seen_at === null || $user->last_seen_at->lt(now()->subMinutes(self::RESOLUTION_MINUTES)))) {
            // A direct query: no model events, no updated_at change.
            $now = now();
            $user->newQuery()->whereKey($user->getKey())->update(['last_seen_at' => $now]);
            $user->forceFill(['last_seen_at' => $now])->syncOriginalAttribute('last_seen_at');
        }

        return $response;
    }
}
