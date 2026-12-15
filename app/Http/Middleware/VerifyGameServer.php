<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\Games\InternalSignature;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The internal game endpoints answer only to requests signed by the game server; to anyone else they do not exist. */
class VerifyGameServer
{
    public function handle(Request $request, Closure $next): Response
    {
        $secret = InternalSignature::secret();
        $valid = $secret !== null && InternalSignature::valid(
            $secret,
            $request->header(InternalSignature::TIMESTAMP_HEADER),
            $request->header(InternalSignature::SIGNATURE_HEADER),
            $request->method(),
            '/'.ltrim($request->path(), '/'),
            $request->getContent(),
        );
        abort_unless($valid, 404);

        return $next($request);
    }
}
