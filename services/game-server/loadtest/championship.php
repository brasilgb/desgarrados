<?php

declare(strict_types=1);

/*
 * php championship.php <pairings>: championships of the same size as the load, while the other tables go on playing.
 * A third of the pairings confirms presence (the table opens at the second confirmation), a third has the table
 * opened by the scheduler, and a third loses by W.O. Then the open tables get a result. Prints the times in ms.
 */

use App\Actions\Games\CommitMatchProgress;
use App\Actions\Tournaments\ConfirmPresence;
use App\Actions\Tournaments\KeepTournamentsMoving;
use App\Actions\Tournaments\ManageTournament;
use App\Actions\Tournaments\RegisterEntry;
use App\Actions\Tournaments\SaveTournament;
use App\Enums\GameMatchStatus;
use App\Enums\PairingStatus;
use App\Models\GameMatch;
use App\Models\PlayerProfile;
use App\Models\TournamentPairing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

require __DIR__.'/bench.php';

$total = (int) ($argv[1] ?? 10);
$user = function (string $role): User {
    $name = 'c'.strtolower(Str::random(12));
    $user = (new User)->forceFill(['name' => $name, 'email' => "{$name}@bench.test", 'password' => 'unused', 'role' => $role, 'is_active' => true, 'email_verified_at' => now()]);
    $user->save();
    $role === 'player' && (new PlayerProfile)->forceFill(['user_id' => $user->id, 'nickname' => $name, 'terms_accepted_at' => now()])->save();

    return $user;
};
$timed = function (callable $work): float {
    $began = hrtime(true);
    $work();

    return (hrtime(true) - $began) / 1e6;
};
$summary = function (array $values): array {
    sort($values);

    return ['total' => count($values), 'p50' => round($values[intdiv(count($values), 2)] ?? 0, 1), 'p95' => round($values[(int) min(count($values) - 1, floor(count($values) * 0.95))] ?? 0, 1), 'max' => round(end($values) ?: 0, 1)];
};

$admin = $user('admin');
$manage = app(ManageTournament::class);
$ids = [];
// At most 128 entries, so 64 pairings, in each championship. Powers of two, so nobody goes through without playing.
for ($left = $total; $left > 0; $left -= $size) {
    $size = min(64, 2 ** (int) floor(log($left, 2)));
    $tournament = app(SaveTournament::class)->create($admin, [
        'name' => 'Carga '.Str::random(8), 'game' => 'truco-gaucho', 'format' => 'individual', 'config' => ['target' => 12, 'flor' => true], 'best_of' => 1, 'capacity' => 2 * $size,
        'round_minutes' => 60, 'tolerance_minutes' => 1, 'interval_minutes' => 10, 'registration_opens_at' => now()->subHour(), 'registration_closes_at' => now()->addHour(), 'starts_at' => now()->addHour(),
    ]);
    $manage->publish($admin, $tournament);
    for ($i = 0; $i < 2 * $size; $i++) {
        app(RegisterEntry::class)->register($tournament, $user('player')->playerProfile, (int) $tournament->refresh()->rules_version);
    }
    $manage->closeRegistration($admin, $tournament);
    $tournament->refresh()->update(['starts_at' => now()]);
    $manage->draw($admin, $tournament);
    $manage->start($admin, $tournament);
    $ids[] = $tournament->id;
}
$pairings = fn () => TournamentPairing::query()->whereIn('tournament_id', $ids)->where('round', 1)->whereColumn('home_entry_id', '!=', 'away_entry_id');
$all = $pairings()->with(['home.members.profile', 'away.members.profile'])->orderBy('id')->get()->values();
// The minute of tolerance must not end while the script prepares everything.
$pairings()->update(['deadline_at' => now()->addMinutes(10)]);
DB::table('tournament_pairings')->whereIn('id', $all->modelKeys())->update(['scheduled_at' => now()]);
$people = fn (TournamentPairing $pairing): array => [$pairing->home->members->first(), $pairing->away->members->first()];

$confirm = [];
foreach ($all->filter(fn ($pairing, int $index): bool => $index % 3 === 0) as $pairing) {
    foreach ($people($pairing) as $member) {
        $confirm[] = $timed(fn () => app(ConfirmPresence::class)->handle($pairing, $member->profile));
    }
}

$byScheduler = $all->filter(fn ($pairing, int $index): bool => $index % 3 === 1);
$byScheduler->each(fn (TournamentPairing $pairing) => $pairing->present()->sync(array_map(fn ($member): int => $member->id, $people($pairing))));
$live = fn (): int => $pairings()->where('status', PairingStatus::Live)->count();
$before = $live();
$opening = $timed(fn () => app(KeepTournamentsMoving::class)->handle());
$opened = $live() - $before;

$absent = $all->filter(fn ($pairing, int $index): bool => $index % 3 === 2);
$absent->each(fn (TournamentPairing $pairing) => $pairing->present()->sync([$people($pairing)[0]->id]));
TournamentPairing::query()->whereKey($absent->modelKeys())->update(['deadline_at' => now()->subSecond()]);
$walkover = $timed(fn () => app(KeepTournamentsMoving::class)->handle());
$walkovers = TournamentPairing::query()->whereKey($absent->modelKeys())->where('outcome', 'walkover')->whereColumn('winner_entry_id', 'home_entry_id')->count();

$results = [];
$rooms = $pairings()->where('status', PairingStatus::Live)->pluck('game_room_id');
foreach (GameMatch::query()->whereIn('game_room_id', $rooms)->get() as $match) {
    $match->update(['status' => GameMatchStatus::Playing, 'started_at' => now()]);
    $results[] = $timed(fn () => app(CommitMatchProgress::class)->handle([['match' => $match->uuid, 'finish' => ['reason' => 'completed', 'winner' => 0, 'score' => [12, 3]]]]));
}

echo json_encode([
    'championships' => count($ids), 'pairings' => $all->count(), 'confirm_ms' => $summary($confirm), 'scheduler_opening_ms' => round($opening), 'opened' => $opened.'/'.$byScheduler->count(),
    'scheduler_walkover_ms' => round($walkover), 'walkovers' => $walkovers.'/'.$absent->count(), 'result_ms' => $summary($results),
    'finished' => $pairings()->where('status', PairingStatus::Finished)->count(), 'second_round_filled' => TournamentPairing::query()->whereIn('tournament_id', $ids)->where('round', 2)->whereNotNull('home_entry_id')->count(),
    'incidents' => DB::table('tournament_incidents')->whereIn('tournament_id', $ids)->selectRaw('kind, count(*) as total')->groupBy('kind')->pluck('total', 'kind'), 'ratings_of_players' => DB::table('player_ratings')->whereIn('player_profile_id', DB::table('tournament_members')->whereIn('tournament_id', $ids)->select('player_profile_id'))->count(),
]);
