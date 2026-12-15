<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\PairingStatus;
use App\Enums\TournamentStatus;
use App\Models\PlayerProfile;
use App\Models\Tournament;
use App\Models\TournamentMember;
use App\Models\TournamentPairing;
use App\Support\Tournaments\Refusal;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/** "Estou aqui". The table opens as soon as everybody of both sides has said so. */
final class ConfirmPresence
{
    public function __construct(private readonly Bracket $bracket) {}

    /** @return string|null Table to go to, when it is open. */
    public function handle(TournamentPairing $pairing, PlayerProfile $player): ?string
    {
        return DB::transaction(function () use ($pairing, $player): ?string {
            $tournament = Tournament::lock($pairing->tournament_id);
            $pairing = TournamentPairing::query()->whereKey($pairing->id)->lockForUpdate()->firstOrFail();
            $member = TournamentMember::query()->where('tournament_id', $tournament->id)->where('player_profile_id', $player->id)->whereIn('tournament_entry_id', array_filter([$pairing->home_entry_id, $pairing->away_entry_id]))->first();
            abort_if($member === null, 404);
            if ($pairing->status === PairingStatus::Live) {
                return $pairing->room?->uuid;
            }
            Refusal::when($tournament->status !== TournamentStatus::Running || $pairing->status !== PairingStatus::Scheduled, 'Este confronto não está esperando presença.');
            Refusal::when($tournament->suspended_at !== null, 'O campeonato está suspenso. Os prazos estão parados.');
            Refusal::when(now()->lt(self::opensAt($pairing)), 'A confirmação de presença ainda não abriu.');
            Refusal::when($pairing->deadline_at === null || $pairing->deadline_at->isPast(), 'O prazo da presença terminou.');

            $pairing->present()->syncWithoutDetaching([$member->id]);
            if (! $pairing->load('present', 'home.members', 'away.members')->isPresent()) {
                return null;
            }
            $this->bracket->openTable($tournament, $pairing);

            return $pairing->refresh()->room?->uuid;
        }, 3);
    }

    public static function opensAt(TournamentPairing $pairing): CarbonInterface
    {
        return ($pairing->scheduled_at ?? now())->subMinutes(config('games.tournaments.checkin_minutes'));
    }
}
