<?php

declare(strict_types=1);

namespace App\Http\Controllers\Club;

use App\Http\Controllers\Controller;
use App\Http\Requests\Club\UpdatePlayerProfileRequest;
use App\Models\PlayerGameStat;
use App\Models\PlayerProfile;
use App\Models\TerritorialUnit;
use App\Support\BrazilianStates;
use App\Support\Games\GameCatalog;
use App\Support\Nickname;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlayerProfileController extends Controller
{
    public function edit(Request $request): Response
    {
        /** @var PlayerProfile $profile */
        $profile = $request->user()->playerProfile;
        $municipality = $profile->municipality_code ? $profile->municipality : null;

        return Inertia::render('portal/club/profile', [
            'profile' => [
                'nickname' => $profile->nickname,
                'initials' => Nickname::initials($profile->nickname),
                'joined_at' => $profile->created_at?->toDateString(),
                'state_code' => $profile->state_code,
                'municipality_code' => $profile->municipality_code ? (string) $profile->municipality_code : null,
                'municipality_name' => $municipality?->name,
                'show_location' => $profile->show_location,
                'is_public' => $profile->is_public,
                'location' => $profile->locationLabel(),
            ],
            'states' => BrazilianStates::options(),
            'municipalitiesAvailable' => TerritorialUnit::query()->where('unit_type', 'municipality')->exists(),
            'emailVerified' => $request->user()->hasVerifiedEmail(),
            'gameStats' => $profile->gameStats()->orderBy('game')->orderBy('format')->orderBy('against_guests')->get()->map(fn (PlayerGameStat $stat): array => [
                'game' => GameCatalog::name($stat->game),
                'format' => GameCatalog::formatLabel($stat->game, $stat->format),
                'against_guests' => $stat->against_guests,
                'played' => $stat->played,
                'won' => $stat->won,
                'completed' => $stat->completed,
                'abandoned' => $stat->abandoned,
                'points_for' => $stat->points_for,
                'points_against' => $stat->points_against,
            ])->all(),
            'historyDays' => config('games.retention_days'),
        ]);
    }

    public function update(UpdatePlayerProfileRequest $request): RedirectResponse
    {
        /** @var PlayerProfile $profile */
        $profile = $request->user()->playerProfile;
        $data = $request->validated();
        $profile->fill([
            'nickname' => $data['nickname'],
            'state_code' => $data['state_code'] ?? null,
            'municipality_code' => isset($data['state_code']) ? ($data['municipality_code'] ?? null) : null,
            'show_location' => (bool) $data['show_location'],
            'is_public' => (bool) $data['is_public'],
        ])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Perfil atualizado.']);

        return to_route('club.profile.edit');
    }
}
