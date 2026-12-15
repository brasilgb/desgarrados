<?php

declare(strict_types=1);

namespace App\Http\Controllers\Games;

use App\Actions\Games\JoinPublicTable;
use App\Actions\Games\PlayerSeats;
use App\Enums\GameRoomVisibility;
use App\Enums\PlayerReportReason;
use App\Http\Controllers\Controller;
use App\Http\Requests\Games\JoinPublicTableRequest;
use App\Models\GameRoom;
use App\Models\PlayerProfile;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use App\Support\Games\GameParticipant;
use App\Support\Games\LobbyPass;
use App\Support\Games\Multiplayer;
use App\Support\Games\RankingSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The hall ("salão"): anyone may look, only player accounts sit. The list itself is not here: the game
 * server sends it to the page, because it is the one that knows who is really there.
 */
class LobbyController extends Controller
{
    /** Tables tried before giving up, when others take the seats first. */
    private const ATTEMPTS = 10;

    public function __construct(private readonly Multiplayer $multiplayer) {}

    public function show(Request $request, PlayerSeats $seats, RankingSettings $ranking): Response
    {
        $user = $request->user();
        if ($user === null) {
            redirect()->setIntendedUrl(route('games.lobby'));
        }
        $player = GameParticipant::fromRequest($request)->profile;
        $table = $player === null ? null : $seats->publicTable($player);

        return Inertia::render('portal/games/lobby', [
            'status' => $this->multiplayer->lobbyStatus(),
            'access' => GameRoomController::access($user),
            'adultDeclared' => $player?->adult_declared_at !== null,
            'myTable' => $table?->uuid,
            'ranking' => $ranking->enabled(),
            'reportReasons' => PlayerReportReason::options(),
        ]);
    }

    /** Where the page listens to the hall and, for player accounts, the pass that counts them as present. */
    public function connection(Request $request): JsonResponse
    {
        if (! $this->multiplayer->lobbyEnabled()) {
            return response()->json(['reason' => 'disabled'], 410);
        }
        $player = GameParticipant::fromRequest($request)->profile;

        return response()->json([
            'url' => $this->multiplayer->publicUrl(),
            'pass' => $player === null ? null : LobbyPass::issue($player),
            'expiresIn' => config('games.lobby_pass_seconds'),
        ])->header('Cache-Control', 'no-store');
    }

    public function join(JoinPublicTableRequest $request, GameRoom $room, JoinPublicTable $join): RedirectResponse
    {
        // A private table answers exactly as one that does not exist.
        abort_unless($room->isPublic(), 404);
        if (($closed = $this->closed()) !== null) {
            return $closed;
        }
        $player = $this->player($request);

        return $join->handle($room, $player)
            ? to_route('games.rooms.show', $room)
            : back()->with('error', 'Essa mesa acabou de ser ocupada ou encerrada. Escolha outra na lista.');
    }

    /** Quick entry: the table that waits the longest among the compatible ones. */
    public function quick(JoinPublicTableRequest $request, JoinPublicTable $join, GameServer $server): RedirectResponse
    {
        if (($closed = $this->closed()) !== null) {
            return $closed;
        }
        $player = $this->player($request);
        $waiting = $server->openTables();
        $rooms = GameRoom::query()->whereIn('uuid', $waiting)
            ->where('visibility', GameRoomVisibility::Public)
            ->where('game', $request->validated('game') ?? GameCatalog::TRUCO)
            ->when($request->validated('format'), fn ($query, string $format) => $query->where('format', $format))
            ->where(fn ($query) => $query->whereNull('created_by')->orWhere('created_by', '!=', $player->id))
            ->get()
            ->filter(fn (GameRoom $room): bool => array_intersect_assoc($request->preferences(), $room->config) === $request->preferences())
            ->sortBy(fn (GameRoom $room): int => (int) array_search($room->uuid, $waiting, true))
            ->take(self::ATTEMPTS);

        foreach ($rooms as $room) {
            if ($join->handle($room, $player)) {
                return to_route('games.rooms.show', $room);
            }
        }

        return back()->with('error', 'Nenhuma mesa livre com essas regras agora. Que tal abrir uma?');
    }

    private function closed(): ?RedirectResponse
    {
        return match ($this->multiplayer->lobbyStatus()) {
            'disabled' => back()->with('error', 'O salão está fechado no momento.'),
            'offline' => back()->with('error', 'O servidor de jogos está fora do ar. Tente de novo em instantes.'),
            default => null,
        };
    }

    private function player(Request $request): PlayerProfile
    {
        $player = $request->user()->playerProfile;
        $player->declareAdult();

        return $player;
    }
}
