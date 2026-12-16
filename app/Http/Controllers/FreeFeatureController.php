<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\FreeFeatures;
use App\Support\Games\GameCatalog;
use App\Support\Games\TrucoAccess;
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

    public function games(TrucoAccess $truco): Response
    {
        return Inertia::render('portal/feature-directory', ['area' => 'jogos', 'truco' => $truco->current()]);
    }

    public function game(string $slug, TrucoAccess $truco): Response
    {
        abort_unless(in_array($slug, FreeFeatures::GAMES, true), 404);
        $online = in_array($slug, GameCatalog::slugs(), true) ? $truco->current() : ['onlineTables' => false, 'hall' => false, 'ranking' => false, 'tournaments' => false];

        return Inertia::render('portal/feature', ['area' => 'jogos', 'slug' => $slug, ...$online]);
    }
}
