<?php

declare(strict_types=1);

/* php seed.php <tables>: rooms with both seats taken, through the same actions the pages use. Prints their ids. */

use App\Actions\Games\CreateGameRoom;
use App\Actions\Games\JoinGameRoom;
use App\Models\PlayerProfile;
use App\Models\User;
use App\Support\Games\GameParticipant;
use App\Support\Games\Multiplayer;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

require __DIR__.'/bench.php';

$player = function (): User {
    $name = 'b'.strtolower(Str::random(12));
    $user = (new User)->forceFill(['name' => $name, 'email' => "{$name}@bench.test", 'password' => 'unused', 'role' => 'player', 'is_active' => true, 'email_verified_at' => now()]);
    $user->save();
    (new PlayerProfile)->forceFill(['user_id' => $user->id, 'nickname' => $name, 'terms_accepted_at' => now()])->save();

    return $user;
};

app(Multiplayer::class)->setEnabled(true);
$rooms = [];
for ($i = 0; $i < (int) ($argv[1] ?? 0); $i++) {
    $room = app(CreateGameRoom::class)->handle($player()->playerProfile, 'truco-gaucho', ['target' => 24, 'flor' => $i % 2 === 0]);
    // Half of the opponents are guests.
    $rival = $i % 4 < 2 ? $player() : null;
    $request = Request::create('/');
    $request->setUserResolver(fn () => $rival);
    $participant = GameParticipant::fromRequest($request);
    app(JoinGameRoom::class)->handle($room, $rival ? $participant : $participant->asGuest(), $rival ? null : "visita{$i}");
    $rooms[] = $room->uuid;
}
echo json_encode($rooms);
