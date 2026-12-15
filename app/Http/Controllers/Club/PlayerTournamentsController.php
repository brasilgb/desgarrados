<?php

declare(strict_types=1);

namespace App\Http\Controllers\Club;

use App\Http\Controllers\Controller;
use App\Models\Tournament;
use App\Models\TournamentInvitation;
use App\Support\Tournaments\TournamentViews;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Inertia\Inertia;
use Inertia\Response;

/** "Meus campeonatos": what concerns only this player. */
class PlayerTournamentsController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $player = $user->playerProfile;
        $tournaments = Tournament::query()->visible()->whereHas('members', fn ($member) => $member->where('player_profile_id', $player->id))->latest('starts_at')->latest('id')->limit(50)->get();

        return Inertia::render('portal/club/tournaments', [
            'nickname' => $player->nickname,
            'now' => now()->toIso8601String(),
            'adultDeclared' => $player->adult_declared_at !== null,
            'invitations' => TournamentInvitation::query()->where('player_profile_id', $player->id)->with(['entry.tournament', 'entry.members.profile'])->latest('id')->get()
                ->filter(fn (TournamentInvitation $invitation): bool => $invitation->entry->tournament->registrationIsOpen())->values()
                ->map(fn (TournamentInvitation $invitation): array => [
                    'id' => $invitation->id, 'from' => $invitation->entry->label(), 'tournament' => TournamentViews::card($invitation->entry->tournament), 'rulesVersion' => $invitation->entry->tournament->rules_version,
                ])->all(),
            'tournaments' => $tournaments->map(fn (Tournament $tournament): array => TournamentViews::card($tournament) + ['mine' => TournamentViews::participation($tournament, $player)])->all(),
            'achievements' => TournamentViews::achievements($player),
            'notices' => $user->notifications()->limit(20)->get()->map(fn (DatabaseNotification $notice): array => [
                'id' => $notice->id, 'title' => $notice->data['title'] ?? '', 'text' => $notice->data['text'] ?? '', 'url' => $notice->data['url'] ?? null, 'read' => $notice->read_at !== null, 'at' => $notice->created_at?->toIso8601String(),
            ])->all(),
        ]);
    }

    public function read(Request $request): RedirectResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return back();
    }
}
