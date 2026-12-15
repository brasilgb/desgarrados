<?php

declare(strict_types=1);

namespace App\Http\Controllers\Games;

use App\Actions\Games\ChangeSeat;
use App\Actions\Games\CreateGameRoom;
use App\Actions\Games\EndGameMatch;
use App\Actions\Games\InvitePartner;
use App\Actions\Games\IssueConnectionTicket;
use App\Actions\Games\ReleaseSeat;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Enums\PlayerReportReason;
use App\Http\Controllers\Controller;
use App\Http\Requests\Games\StoreGameRoomRequest;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Models\User;
use App\Support\Games\GameCatalog;
use App\Support\Games\GameParticipant;
use App\Support\Games\Multiplayer;
use App\Support\Games\RankingSettings;
use App\Support\Tournaments\TournamentTable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Online tables, private or of the hall: opening one, the page of the table and the ticket of each connection. */
class GameRoomController extends Controller
{
    public function __construct(private readonly Multiplayer $multiplayer) {}

    public function create(Request $request): Response
    {
        $user = $request->user();
        if ($user === null) {
            redirect()->setIntendedUrl(route('games.rooms.create'));
        }

        return Inertia::render('portal/games/create-room', [
            'status' => $this->multiplayer->status(),
            'lobbyOpen' => $this->multiplayer->lobbyEnabled(),
            'access' => self::access($user),
            'adultDeclared' => $user?->playerProfile?->adult_declared_at !== null,
            'inviteMinutes' => config('games.invite_minutes'),
        ]);
    }

    /** @return 'allowed'|'guest'|'unverified'|'not_player' */
    public static function access(?User $user): string
    {
        return match (true) {
            $user?->can('create', GameRoom::class) ?? false => 'allowed',
            $user === null => 'guest',
            $user->isPlayer() && ! $user->hasVerifiedEmail() => 'unverified',
            default => 'not_player',
        };
    }

    public function store(StoreGameRoomRequest $request, CreateGameRoom $create): RedirectResponse
    {
        if ($this->multiplayer->status() !== 'available') {
            return back()->with('error', 'As mesas online estão indisponíveis agora. Tente de novo mais tarde.');
        }
        $public = $request->visibility() === GameRoomVisibility::Public;
        if ($public && ! $this->multiplayer->lobbyEnabled()) {
            return back()->with('error', 'O salão está fechado no momento. Você ainda pode abrir uma mesa privada.');
        }
        $data = $request->validated();
        $player = $request->user()->playerProfile;
        $player->declareAdult();
        $room = $create->handle($player, $data['game'], GameCatalog::config($data['game'], $data), $request->visibility(), $data['format'] ?? GameCatalog::INDIVIDUAL, (bool) ($data['partner'] ?? false));

        return to_route('games.rooms.show', $room);
    }

    public function show(Request $request, GameRoom $room, RankingSettings $ranking): Response
    {
        $seat = $this->seat($request, $room);
        $match = $room->currentMatch;

        return Inertia::render('portal/games/room', [
            'room' => [
                'uuid' => $room->uuid,
                'game' => $room->game,
                'gameName' => GameCatalog::name($room->game),
                'format' => $room->format,
                'seats' => GameCatalog::seats($room->game, $room->format),
                'config' => $room->config,
                'public' => $room->isPublic(),
                'status' => $match->status->value,
                'expiresAt' => $room->expires_at->toIso8601String(),
                'invite' => $seat->seat === 0 && $match->status === GameMatchStatus::Waiting && $room->inviteIsOpen() && $room->invite_code !== null
                    ? route('games.invites.show', $room->invite_code)
                    : null,
            ],
            'seat' => $seat->seat,
            'tournament' => TournamentTable::link($room),
            // Where to see what the match was worth, once it ends.
            'ranked' => $room->isPublic() && $ranking->enabled(),
            'reportReasons' => PlayerReportReason::options(),
        ]);
    }

    /** One ticket per connection: the page asks for another when it needs to connect again. */
    public function ticket(Request $request, GameRoom $room, IssueConnectionTicket $issue): JsonResponse
    {
        $seat = $this->seat($request, $room);
        if ($room->closed_at !== null) {
            return response()->json(['reason' => 'closed'], 410);
        }

        return response()->json(['ticket' => $issue->handle($seat), 'url' => $this->multiplayer->publicUrl()])->header('Cache-Control', 'no-store');
    }

    /**
     * Before the match starts, anyone may give the table up. A visitor only frees the seat and the others go
     * on waiting, except in a private 1×1.
     */
    public function cancel(Request $request, GameRoom $room, EndGameMatch $end, ReleaseSeat $release): RedirectResponse
    {
        $seat = $this->ownTable($request, $room);
        if ($room->currentMatch->status !== GameMatchStatus::Waiting) {
            return back()->with('error', 'A partida já começou. Para sair, use “Abandonar partida”.');
        }
        if ($seat->seat !== 0 && ReleaseSeat::keepsTheTable($room)) {
            return $release->handle($room, $seat->key())
                ? redirect($room->isPublic() ? route('games.lobby') : '/jogos/truco-gaucho')->with('success', 'Você saiu da mesa.')
                : back()->with('error', 'A partida já começou. Para sair, use “Abandonar partida”.');
        }
        if (! $end->handle($room->currentMatch, GameEndReason::Cancelled, onlyWaiting: true)) {
            return back()->with('error', 'A mesa mudou enquanto você saía. Confira a situação dela.');
        }

        return redirect($room->isPublic() ? route('games.lobby') : '/jogos/truco-gaucho')->with('success', 'Mesa cancelada.');
    }

    /** Before a match of pairs: another free seat, which is how the partner is chosen. */
    public function move(Request $request, GameRoom $room, ChangeSeat $change): RedirectResponse
    {
        $player = $this->ownTable($request, $room);
        $seat = (int) $request->validate(['seat' => ['required', 'integer', 'between:1,3']])['seat'];

        return $change->handle($room, $player, $seat) ? back() : back()->with('error', 'Esse lugar não está livre. Escolha outro.');
    }

    /** The host of a public table of pairs keeps the seat in front for a partner, or opens it to anyone. */
    public function partner(Request $request, GameRoom $room, InvitePartner $invite): RedirectResponse
    {
        abort_unless($this->ownTable($request, $room)->seat === 0, 404);
        $keep = (bool) $request->validate(['keep' => ['required', 'boolean']])['keep'];

        return $invite->handle($room, $keep) ? back() : back()->with('error', 'O lugar do parceiro já foi ocupado.');
    }

    /** Nobody cancels, leaves or changes places at a table of a championship. */
    private function ownTable(Request $request, GameRoom $room): GameMatchPlayer
    {
        $seat = $this->seat($request, $room);
        abort_if($room->isTournament(), 403, 'Esta mesa é de um campeonato.');

        return $seat;
    }

    /** A table exists only for who sits at it. */
    private function seat(Request $request, GameRoom $room): GameMatchPlayer
    {
        $seat = GameParticipant::fromRequest($request)->seatIn($room->currentMatch);
        abort_if($seat === null, 404);

        return $seat;
    }
}
