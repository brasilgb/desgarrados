<?php

declare(strict_types=1);

namespace App\Http\Controllers\Club;

use App\Actions\Players\RegisterPlayer;
use App\Http\Controllers\Controller;
use App\Http\Requests\Club\RegisterPlayerRequest;
use App\Support\Nickname;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/** Public sign-up for the games club, built on the same `web` guard and Fortify flows as the rest. */
class RegistrationController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('auth/register', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
            'nickname' => ['min' => Nickname::MIN, 'max' => Nickname::MAX],
        ]);
    }

    /**
     * Same answer whether the e-mail was new or already registered: the visitor is not signed in and
     * is told to check the inbox. A new account gets the verification link; an existing one a notice.
     */
    public function store(RegisterPlayerRequest $request, RegisterPlayer $register): RedirectResponse
    {
        /** @var array{name: string, nickname: string, email: string, password: string} $data */
        $data = $request->safe()->only(['name', 'nickname', 'email', 'password']);
        $register->handle($data);

        return to_route('club.registered')->with('registeredEmail', $request->validated('email'));
    }

    public function registered(): Response
    {
        return Inertia::render('auth/registered', ['email' => session('registeredEmail')]);
    }
}
