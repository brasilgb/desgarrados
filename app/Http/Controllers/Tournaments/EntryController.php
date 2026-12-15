<?php

declare(strict_types=1);

namespace App\Http\Controllers\Tournaments;

use App\Actions\Tournaments\ConfirmPresence;
use App\Actions\Tournaments\LeaveTournament;
use App\Actions\Tournaments\RegisterEntry;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tournaments\RegisterEntryRequest;
use App\Models\Tournament;
use App\Models\TournamentInvitation;
use App\Models\TournamentPairing;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** What a player does in a championship. The routes already ask for a player account with a confirmed e-mail. */
class EntryController extends Controller
{
    public function store(RegisterEntryRequest $request, Tournament $tournament, RegisterEntry $register): RedirectResponse
    {
        abort_if($tournament->published_at === null, 404);
        $register->register($tournament, $request->user()->playerProfile, (int) $request->validated('rules_version'), $request->validated('partner'));

        return back()->with('success', $tournament->teamSize() > 1 ? 'Convite enviado. A inscrição vale quando o seu parceiro confirmar.' : 'Inscrição confirmada.');
    }

    public function partner(Request $request, Tournament $tournament, RegisterEntry $register): RedirectResponse
    {
        abort_if($tournament->published_at === null, 404);
        $register->changePartner($tournament, $request->user()->playerProfile, $request->validate(['partner' => ['required', 'string', 'max:40']], ['partner.required' => 'Informe o apelido do parceiro.'])['partner']);

        return back()->with('success', 'Convite enviado.');
    }

    public function destroy(Request $request, Tournament $tournament, LeaveTournament $leave): RedirectResponse
    {
        return $leave->player($tournament, $request->user()->playerProfile)
            ? back()->with('success', 'Você saiu do campeonato.')
            : back()->with('error', 'Você já não estava neste campeonato.');
    }

    public function accept(RegisterEntryRequest $request, TournamentInvitation $invitation, RegisterEntry $register): RedirectResponse
    {
        $this->own($request, $invitation);
        $register->accept($invitation, $request->user()->playerProfile, (int) $request->validated('rules_version'));

        return back()->with('success', 'Dupla confirmada. Boa sorte!');
    }

    public function decline(Request $request, TournamentInvitation $invitation, RegisterEntry $register): RedirectResponse
    {
        $this->own($request, $invitation);
        $register->decline($invitation);

        return back()->with('success', 'Convite recusado.');
    }

    public function present(Request $request, TournamentPairing $pairing, ConfirmPresence $confirm): RedirectResponse
    {
        $room = $confirm->handle($pairing, $request->user()->playerProfile);

        return $room === null ? back()->with('success', 'Presença confirmada. A mesa abre quando todos confirmarem.') : to_route('games.rooms.show', $room);
    }

    private function own(Request $request, TournamentInvitation $invitation): void
    {
        abort_if($invitation->player_profile_id !== $request->user()->playerProfile->id, 404);
    }
}
