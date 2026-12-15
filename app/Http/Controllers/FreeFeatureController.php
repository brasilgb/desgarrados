<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Tournament;
use App\Support\FreeFeatures;
use App\Support\Games\GameCatalog;
use App\Support\Games\Multiplayer;
use App\Support\Games\RankingSettings;
use Inertia\Inertia;
use Inertia\Response;

/** Free tools and games: the pages and their texts live in the front end; the server only validates the address. */
class FreeFeatureController extends Controller
{
    public function tools(): Response
    {
        return Inertia::render('portal/feature-directory', ['area' => 'ferramentas', 'regionalTools' => RegionalHubController::publicTools()]);
    }

    public function tool(string $slug): Response
    {
        abort_unless(in_array($slug, FreeFeatures::TOOLS, true), 404);

        return Inertia::render('portal/feature', ['area' => 'ferramentas', 'slug' => $slug, 'regionalTools' => RegionalHubController::publicTools()]);
    }

    public function games(): Response
    {
        return Inertia::render('portal/feature-directory', ['area' => 'jogos']);
    }

    public function game(string $slug, Multiplayer $multiplayer, RankingSettings $ranking): Response
    {
        abort_unless(in_array($slug, FreeFeatures::GAMES, true), 404);

        return Inertia::render('portal/feature', ['area' => 'jogos', 'slug' => $slug, 'onlineTables' => in_array($slug, GameCatalog::slugs(), true) && $multiplayer->enabled(), 'hall' => in_array($slug, GameCatalog::slugs(), true) && $multiplayer->lobbyEnabled(), 'ranking' => in_array($slug, GameCatalog::slugs(), true) && $ranking->enabled(), 'tournaments' => in_array($slug, GameCatalog::slugs(), true) && Tournament::query()->visible()->where('game', $slug)->exists()]);
    }
}
