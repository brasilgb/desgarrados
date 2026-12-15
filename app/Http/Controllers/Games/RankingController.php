<?php

declare(strict_types=1);

namespace App\Http\Controllers\Games;

use App\Http\Controllers\Controller;
use App\Models\RatingLadder;
use App\Support\Games\GameCatalog;
use App\Support\Games\RankingSettings;
use App\Support\Games\Standings;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The public classification. While it is off, the page says so and shows nobody. */
class RankingController extends Controller
{
    public function show(Request $request, RankingSettings $settings, Standings $standings): Response
    {
        $format = $request->query('modalidade');
        $format = in_array($format, GameCatalog::formats(GameCatalog::TRUCO), true) ? $format : GameCatalog::INDIVIDUAL;
        $search = $request->query('q');
        $search = is_string($search) ? mb_substr(trim($search), 0, 20) : '';
        $page = ['open' => $settings->enabled(), 'filters' => ['format' => $format, 'q' => $search]];
        if (! $page['open']) {
            return Inertia::render('portal/games/ranking', $page);
        }
        $ladder = RatingLadder::of(GameCatalog::TRUCO, $format);
        $user = $request->user();
        $player = $user?->isPlayer() ? $user->playerProfile : null;
        $parameters = $settings->parameters();

        return Inertia::render('portal/games/ranking', $page + [
            'standings' => $standings->page($ladder, $search),
            'me' => $player === null ? null : ($standings->of($ladder, $player) ?? ['nickname' => $player->nickname, 'played' => 0, 'missing' => $parameters['min_matches'], 'hidden' => ! $player->is_public, 'position' => null]),
            'rules' => ['initial' => $parameters['initial_rating'], 'minimum' => $parameters['min_matches'], 'limit' => $parameters['opponent_limit']],
        ]);
    }
}
