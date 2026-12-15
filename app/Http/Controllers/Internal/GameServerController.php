<?php

declare(strict_types=1);

namespace App\Http\Controllers\Internal;

use App\Actions\Games\CommitMatchProgress;
use App\Actions\Games\EndGameMatch;
use App\Actions\Games\ReleaseSeat;
use App\Actions\Games\StartGameMatch;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Http\Controllers\Controller;
use App\Http\Requests\Games\CommitMatchProgressRequest;
use App\Models\GameConnectionTicket;
use App\Models\GameRoom;
use App\Support\Games\GameRoomPayload;
use App\Support\Games\LobbyTables;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** What the game server asks Laravel. Only signed requests arrive here (VerifyGameServer). */
class GameServerController extends Controller
{
    /** Proves that PHP and the database answer. */
    public function ping(): JsonResponse
    {
        DB::select('select 1');

        return response()->json(['ok' => true]);
    }

    /** Uses a connection ticket. The conditional update makes it work exactly once. */
    public function redeem(Request $request): JsonResponse
    {
        $data = $request->validate(['ticket' => ['required', 'string', 'size:64']]);
        $hash = hash('sha256', $data['ticket']);
        $used = GameConnectionTicket::query()->whereKey($hash)->whereNull('used_at')->where('expires_at', '>', now())->update(['used_at' => now()]);
        if ($used !== 1) {
            return response()->json(['reason' => 'invalid'], 403);
        }

        $ticket = GameConnectionTicket::query()->with('match.room', 'player')->find($hash);
        // Who asked for it may have left the table in this very moment.
        if ($ticket === null) {
            return response()->json(['reason' => 'invalid'], 403);
        }
        $room = $ticket->match->room;
        // A ticket belongs to one match: after a rematch, the page asks for another.
        if ($room->closed_at !== null || $room->currentMatch->id !== $ticket->game_match_id) {
            return response()->json(['reason' => 'outdated'], 403);
        }

        // The seat comes from the same reading as the rest, by person: places may change until the match starts.
        $payload = GameRoomPayload::make($room);
        $seat = array_column($payload['players'], 'seat', 'key')[$ticket->player->key()] ?? null;

        return $seat === null ? response()->json(['reason' => 'invalid'], 403) : response()->json(['seat' => $seat, 'room' => $payload]);
    }

    public function room(GameRoom $room): JsonResponse
    {
        return response()->json(['room' => GameRoomPayload::make($room)]);
    }

    /** Rooms with a match being played: what a restarted server must take back. */
    public function active(): JsonResponse
    {
        return response()->json(['rooms' => GameRoom::query()
            ->whereHas('matches', fn ($query) => $query->where('status', GameMatchStatus::Playing))
            ->orderBy('id')->pluck('uuid')]);
    }

    /** State of the rooms the server has open, so it notices what changed here while a notice was lost. */
    public function states(Request $request): JsonResponse
    {
        $data = $request->validate(['rooms' => ['present', 'array', 'max:5000'], 'rooms.*' => ['uuid']]);

        return response()->json(['rooms' => GameRoom::query()->whereIn('uuid', $data['rooms'])->with('currentMatch')->get()->map(fn (GameRoom $room): array => [
            'room' => $room->uuid,
            'match' => $room->currentMatch->uuid,
            'status' => $room->currentMatch->status->value,
        ])]);
    }

    /** The hall, asked once per change and not once per visitor. */
    public function lobby(LobbyTables $tables): JsonResponse
    {
        return response()->json($tables->snapshot());
    }

    /**
     * A public table that waits for nothing: its host left, or someone sat and never got ready. Only the
     * game server knows who is there. A match that started meanwhile is left alone.
     */
    public function abandoned(Request $request, EndGameMatch $end, ReleaseSeat $release): JsonResponse
    {
        $data = $request->validate(['room' => ['required', 'uuid'], 'visitor' => ['present', 'nullable', 'string', 'size:32']]);
        $room = GameRoom::query()->where('uuid', $data['room'])->where('visibility', GameRoomVisibility::Public)->first();
        if ($room === null || $room->currentMatch->status !== GameMatchStatus::Waiting) {
            return response()->json(['done' => false]);
        }

        return response()->json(['done' => $data['visitor'] === null ? $end->handle($room->currentMatch, GameEndReason::Expired, onlyWaiting: true) : $release->handle($room, $data['visitor'])]);
    }

    public function start(Request $request, StartGameMatch $start): JsonResponse
    {
        $data = $request->validate([
            'match' => ['required', 'uuid'],
            'rematch' => ['required', 'boolean'],
            'seed' => ['required', 'string', 'regex:/^[0-9a-f]{64}$/'],
            'first_seat' => ['required', 'integer', 'between:0,5'],
            'module_version' => ['required', 'string', 'max:20'],
            'room' => ['required', 'uuid'],
            'players' => ['sometimes', 'array', 'list', 'max:6'],
            'players.*' => ['string', 'size:32'],
        ]);
        $values = ['seed' => $data['seed'], 'first_seat' => (int) $data['first_seat'], 'module_version' => $data['module_version']];
        $problem = $data['rematch'] ? $start->rematch($data['match'], $values) : $start->start($data['match'], $values, $data['players'] ?? null);

        return $problem === null
            ? response()->json(['room' => GameRoomPayload::make(GameRoom::query()->where('uuid', $data['room'])->firstOrFail())])
            : response()->json(['reason' => $problem], 409);
    }

    public function commit(CommitMatchProgressRequest $request, CommitMatchProgress $commit): JsonResponse
    {
        return response()->json(['results' => $commit->handle($request->validated('items'))]);
    }
}
