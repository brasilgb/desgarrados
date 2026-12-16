<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Tells search engines what must stay out of the index, also for responses without HTML metadata.
 *
 * Private areas get "noindex, nofollow"; public pages reached through filters, searches or other
 * query combinations get "noindex, follow" so their links are still discovered. Outside production
 * (local, homologation, staging) every response is "noindex, nofollow", in addition to robots.txt,
 * so a copy of the site that is reachable by mistake never enters the index. The automated test
 * environment is left out of that rule so the suite asserts the production policy above.
 */
class AddRobotsHeaders
{
    /** Query parameters that keep a public page canonical (mirrors resources/js/lib/seo.ts). */
    public const INDEXABLE_PARAMS = ['page'];

    /** Also excluded from server-side rendering (see AppServiceProvider). */
    public const PRIVATE_PATHS = [
        'admin', 'admin/*', 'settings', 'settings/*', 'dashboard', 'login', 'logout', 'register', 'forgot-password', 'reset-password/*',
        'two-factor-challenge', 'email/verify', 'email/verify/*', 'user/*', 'passkeys/*', '.well-known/*', 'contribua/obrigado', 'busca/*',
        'jogos/mesas/*', 'jogos/convite/*', 'internal/*', 'divulgue-seu-evento/*', 'agenda-regional/*/corrigir',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($response->headers->has('X-Robots-Tag')) {
            return $response;
        }

        if ($this->isNonPublicEnvironment() || $request->is(...self::PRIVATE_PATHS)) {
            $response->headers->set('X-Robots-Tag', 'noindex, nofollow');
        } elseif ($response->getStatusCode() >= 400 || array_diff(array_keys($request->query()), self::INDEXABLE_PARAMS) !== []) {
            $response->headers->set('X-Robots-Tag', 'noindex, follow');
        }

        return $response;
    }

    private function isNonPublicEnvironment(): bool
    {
        return ! app()->environment(['production', 'testing']);
    }
}
