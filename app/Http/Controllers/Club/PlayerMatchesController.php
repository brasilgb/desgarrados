<?php

declare(strict_types=1);

namespace App\Http\Controllers\Club;

use App\Enums\GameEndReason;
use App\Http\Controllers\Controller;
use App\Models\GameMatchPlayer;
use App\Models\RankedMatchPlayer;
use App\Support\Games\GameCatalog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The player's own ranked matches of the last days. About the others, only the nickname used at the table. */
class PlayerMatchesController extends Controller
{
    public function index(Request $request): Response
    {
        $profile = $request->user()->playerProfile;
        $since = now()->subDays(config('games.retention_days'));

        $matches = RankedMatchPlayer::query()->where('player_profile_id', $profile->id)
            ->whereHas('rankedMatch', fn (Builder $match) => $match->where('ended_at', '>', $since))
            ->with(['rankedMatch.ladder', 'rankedMatch.match.players'])
            ->orderByDesc('ranked_match_id')->paginate(20)
            ->through(function (RankedMatchPlayer $own): array {
                $ranked = $own->rankedMatch;
                $others = $ranked->match->players->where('seat', '!=', $own->seat);
                $names = fn (bool $same): array => $others->filter(fn (GameMatchPlayer $player): bool => ($player->team === $own->team) === $same)->pluck('nickname')->values()->all();

                return [
                    'id' => $own->id,
                    'ended_at' => $ranked->ended_at->toIso8601String(),
                    'format' => GameCatalog::formatLabel($ranked->ladder->game, $ranked->ladder->format),
                    'partner' => $names(true)[0] ?? null,
                    'opponents' => $names(false),
                    'won' => $own->team === $ranked->winner_team,
                    'score' => $ranked->match->score === null ? null : [$ranked->match->score[$own->team], $ranked->match->score[1 - $own->team]],
                    'note' => $ranked->match->end_reason === GameEndReason::Completed ? null : $ranked->match->end_reason?->label(),
                    'before' => $own->rating_before,
                    'change' => $own->change,
                    'status' => $ranked->invalidated_at !== null ? 'invalidated' : ($ranked->limited ? 'limited' : 'counted'),
                ];
            });

        return Inertia::render('portal/club/matches', ['nickname' => $profile->nickname, 'matches' => $matches, 'historyDays' => config('games.retention_days')]);
    }
}
