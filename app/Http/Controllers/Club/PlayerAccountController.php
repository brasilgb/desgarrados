<?php

declare(strict_types=1);

namespace App\Http\Controllers\Club;

use App\Actions\Players\DeletePlayerAccount;
use App\Http\Controllers\Controller;
use App\Http\Requests\Club\DeletePlayerAccountRequest;
use App\Http\Requests\Club\UpdatePlayerAccountRequest;
use App\Http\Requests\Club\UpdatePlayerPasswordRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/** Private data of the player: name, e-mail, password and account deletion. */
class PlayerAccountController extends Controller
{
    public function edit(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('portal/club/account', [
            'account' => ['name' => $user->name, 'email' => $user->email, 'email_verified' => $user->hasVerifiedEmail()],
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    public function update(UpdatePlayerAccountRequest $request): RedirectResponse
    {
        $user = $request->user();
        $user->fill($request->safe()->except('current_password'));
        $emailChanged = $user->isDirty('email');
        if ($emailChanged) {
            $user->email_verified_at = null;
        }
        $user->save();

        if ($emailChanged) {
            $user->sendEmailVerificationNotification();
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $emailChanged
            ? 'Dados salvos. Confirme o novo e-mail pelo link que enviamos.'
            : 'Dados salvos.']);

        return to_route('club.account.edit');
    }

    public function updatePassword(UpdatePlayerPasswordRequest $request): RedirectResponse
    {
        $user = $request->user();
        $user->forceFill(['password' => $request->validated('password')])->save();

        // Other devices signed in with the old password are signed out.
        DB::table('sessions')->where('user_id', $user->id)->where('id', '!=', $request->session()->getId())->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Senha alterada.']);

        return to_route('club.account.edit');
    }

    public function destroy(DeletePlayerAccountRequest $request, DeletePlayerAccount $delete): RedirectResponse
    {
        $user = $request->user();
        Auth::logout();
        $delete->handle($user);

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/jogos')->with('success', 'Sua conta foi excluída.');
    }
}
