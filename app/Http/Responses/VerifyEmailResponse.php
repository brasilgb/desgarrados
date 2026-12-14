<?php

declare(strict_types=1);

namespace App\Http\Responses;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\VerifyEmailResponse as VerifyEmailResponseContract;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;

/** After the verification link: players land on their club profile, staff keep Fortify's default. */
class VerifyEmailResponse implements VerifyEmailResponseContract
{
    /** @param Request $request */
    public function toResponse($request): Response
    {
        if ($request->wantsJson()) {
            return new JsonResponse('', 204);
        }

        if ($request->user()?->isPlayer()) {
            Inertia::flash('toast', ['type' => 'success', 'message' => 'E-mail confirmado. Bem-vindo ao Clube Desgarrados!']);

            return redirect()->intended(route('club.profile.edit', absolute: false));
        }

        return redirect()->intended(Fortify::redirects('email-verification').'?verified=1');
    }
}
