<?php

declare(strict_types=1);

/* php seed.php <tables> [individual|duplas]: rooms with every seat taken, through the same actions the pages use. Prints their ids. */

use App\Actions\Games\CreateGameRoom;
use App\Actions\Games\JoinGameRoom;
use App\Actions\Games\JoinPublicTable;
use App\Enums\GameRoomVisibility;
use App\Models\PlayerProfile;
use App\Models\User;
use App\Support\Games\GameCatalog;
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
app(Multiplayer::class)->setLobbyEnabled(true);
$format = $argv[2] ?? GameCatalog::INDIVIDUAL;
$others = $format === GameCatalog::INDIVIDUAL ? 1 : 3;
$rooms = [];
for ($i = 0; $i < (int) ($argv[1] ?? 0); $i++) {
    // Half of the tables are in the hall; the opponents of the private ones are guests.
    $public = $i % 4 < 2;
    $room = app(CreateGameRoom::class)->handle($player()->playerProfile, 'truco-gaucho', ['target' => 24, 'flor' => $i % 2 === 0], $public ? GameRoomVisibility::Public : GameRoomVisibility::Private, $format);
    $rooms[] = $room->uuid;
    for ($guest = 1; $guest <= $others; $guest++) {
        if ($public) {
            app(JoinPublicTable::class)->handle($room, $player()->playerProfile) || throw new RuntimeException('Mesa ocupada.');

            continue;
        }
        $request = Request::create('/');
        $request->setUserResolver(fn () => null);
        app(JoinGameRoom::class)->handle($room, GameParticipant::fromRequest($request)->asGuest(), "visita{$i}_{$guest}");
    }
}
echo json_encode($rooms);
