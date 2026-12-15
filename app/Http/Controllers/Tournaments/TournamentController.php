<?php

declare(strict_types=1);

namespace App\Http\Controllers\Tournaments;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Games\GameRoomController;
use App\Models\Tournament;
use App\Support\Tournaments\TournamentViews;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

/** The public pages: only championships that the administration published. */
class TournamentController extends Controller
{
    private const PAST = 30;

    public function index(): Response
    {
        $tournaments = Tournament::query()->visible()->withCount(['entries as confirmed_count' => fn ($entry) => $entry->whereNotNull('confirmed_at')])->orderBy('starts_at')->orderBy('id');
        $over = (clone $tournaments)->whereIn('status', ['finished', 'cancelled'])->reorder()->latest('finished_at')->limit(self::PAST)->with(['entries' => fn ($entry) => $entry->where('placement', 1)->with('members.profile')])->get();

        return Inertia::render('portal/tournaments/index', [
            'current' => (clone $tournaments)->whereNotIn('status', ['finished', 'cancelled'])->get()->map(TournamentViews::card(...))->all(),
            'past' => $over->map(fn (Tournament $tournament): array => TournamentViews::card($tournament) + ['champion' => $tournament->entries->first()?->label()])->all(),
        ]);
    }

    public function show(Request $request, Tournament $tournament): Response
    {
        abort_if($tournament->published_at === null, 404);
        $user = $request->user();
        $player = $user?->playerProfile;
        if ($user === null) {
            redirect()->setIntendedUrl(route('tournaments.show', $tournament));
        }

        return Inertia::render('portal/tournaments/show', [
            'tournament' => TournamentViews::page($tournament),
            'now' => now()->toIso8601String(),
            'access' => GameRoomController::access($user),
            'adultDeclared' => $player?->adult_declared_at !== null,
            'mine' => $player === null ? null : TournamentViews::participation($tournament, $player),
        ]);
    }

    /** Older versions of the rules stay readable. */
    public function rules(Tournament $tournament, int $version): HttpResponse
    {
        abort_if($tournament->published_at === null, 404);
        $rules = $tournament->rules()->where('version', $version)->firstOrFail();

        return response("{$tournament->title()} · Regulamento, versão {$rules->version}\n\n{$rules->body}\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'X-Robots-Tag' => 'noindex']);
    }
}
