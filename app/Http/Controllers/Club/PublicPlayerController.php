<?php

declare(strict_types=1);

namespace App\Http\Controllers\Club;

use App\Http\Controllers\Controller;
use App\Models\PlayerProfile;
use App\Support\Nickname;
use App\Support\Tournaments\TournamentViews;
use Inertia\Inertia;
use Inertia\Response;

/** Public card of a player: nickname, initials, join date and, if allowed, location. Nothing else. */
class PublicPlayerController extends Controller
{
    public function show(string $nickname): Response
    {
        $profile = PlayerProfile::query()
            ->where('nickname_key', Nickname::key($nickname))
            ->shown()
            ->first();

        abort_if($profile === null, 404);

        return Inertia::render('portal/club/player', [
            'achievements' => TournamentViews::achievements($profile),
            'player' => $profile->publicCard() + ['initials' => Nickname::initials($profile->nickname)],
        ]);
    }
}
