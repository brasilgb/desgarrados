<?php

declare(strict_types=1);

namespace App\Http\Responses;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse as TwoFactorLoginResponseContract;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sends each account to its own area after signing in: players to the club, everyone else to
 * Fortify's home (the panel), as before. An "intended" admin address left in the session is dropped for accounts that cannot
 * open the panel.
 */
class LoginResponse implements LoginResponseContract, TwoFactorLoginResponseContract
{
    /** @param Request $request */
    public function toResponse($request): Response
    {
        if ($request->wantsJson()) {
            return new JsonResponse(['two_factor' => false]);
        }

        $user = $request->user();
        $intended = (string) $request->session()->get('url.intended', '');
        $path = '/'.ltrim((string) parse_url($intended, PHP_URL_PATH), '/');
        if ($intended !== '' && ($path === '/admin' || str_starts_with($path, '/admin/')) && ! $user?->canAccessAdmin()) {
            $request->session()->forget('url.intended');
        }

        return redirect()->intended($user?->isPlayer()
            ? route('club.profile.edit', absolute: false)
            : Fortify::redirects('login'));
    }
}
