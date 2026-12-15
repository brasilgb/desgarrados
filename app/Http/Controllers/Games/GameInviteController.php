<?php

declare(strict_types=1);

namespace App\Http\Controllers\Games;

use App\Actions\Games\JoinGameRoom;
use App\Actions\Games\JoinPublicTable;
use App\Http\Controllers\Controller;
use App\Http\Requests\Games\JoinGameRoomRequest;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Support\Games\GameCatalog;
use App\Support\Games\GameParticipant;
use App\Support\Games\Multiplayer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * The invite link. Opening it never takes the seat (messaging apps open links to build previews): only
 * the confirmation does. Unknown, used and expired invites look the same.
 */
class GameInviteController extends Controller
{
    public function __construct(private readonly Multiplayer $multiplayer, private readonly JoinPublicTable $joinPublic) {}

    public function show(Request $request, string $code): Response
    {
        $room = $this->find($code);
        $participant = GameParticipant::fromRequest($request);
        if ($room !== null && $participant->seatIn($room->currentMatch) !== null) {
            return to_route('games.rooms.show', $room);
        }
        $open = $room !== null && $room->inviteIsOpen();
        if ($open && $request->user() === null) {
            redirect()->setIntendedUrl(route('games.invites.show', $code));
        }

        $response = Inertia::render('portal/games/invite', [
            'invite' => $open ? [
                'code' => $code,
                'gameName' => GameCatalog::name($room->game),
                'format' => $room->format,
                'partner' => $room->isPublic(),
                'config' => $room->config,
                'players' => $room->currentMatch->players->map(fn (GameMatchPlayer $player): array => ['seat' => $player->seat, 'nickname' => $player->nickname])->all(),
                'freeSeats' => $room->isPublic() ? [GameCatalog::PARTNER_SEAT] : $room->freeSeats($room->currentMatch),
                'host' => $room->currentMatch->players->first()?->nickname,
                'expiresAt' => $room->expires_at->toIso8601String(),
            ] : null,
            'status' => $this->multiplayer->status(),
            'access' => GameRoomController::access($request->user()),
            'nickname' => $participant->profile?->nickname,
            'adultDeclared' => $participant->profile?->adult_declared_at !== null,
        ])->toResponse($request);
        // The address is the key of the table: it must not leak to other sites nor stay in caches.
        $response->headers->set('Referrer-Policy', 'no-referrer');
        $response->headers->set('Cache-Control', 'no-store, private');

        return $response;
    }

    public function join(JoinGameRoomRequest $request, string $code, JoinGameRoom $join): RedirectResponse
    {
        if ($this->multiplayer->status() !== 'available') {
            return back()->with('error', 'As mesas online estão indisponíveis agora. Tente de novo em instantes.');
        }
        $room = $this->find($code);
        if ($room === null) {
            return back()->withErrors(['invite' => 'Este convite não vale mais. Peça um novo a quem convidou.']);
        }

        $participant = GameParticipant::fromRequest($request);
        if ($participant->profile === null) {
            $participant = $participant->asGuest();
        }
        if ($room->isPublic()) {
            return $this->joinAsPartner($request, $room);
        }
        $participant->profile?->declareAdult();
        $seat = $request->validated('seat');
        $join->handle($room, $participant, $request->validated('nickname'), $seat === null ? null : (int) $seat);
        if ($participant->profile === null) {
            Cookie::queue($participant->cookie());
        }

        return to_route('games.rooms.show', $room);
    }

    /** The seat the host of a public table kept. The table is of the hall, so it asks for a player account, like the others of it. */
    private function joinAsPartner(JoinGameRoomRequest $request, GameRoom $room): RedirectResponse
    {
        if ($request->user()?->can('create', GameRoom::class) !== true) {
            return back()->withErrors(['invite' => 'Esta mesa é do salão: entre com uma conta de jogador com e-mail confirmado para ocupar o lugar.']);
        }
        if ($this->multiplayer->lobbyStatus() !== 'available') {
            return back()->with('error', 'O salão está fechado no momento.');
        }
        $player = $request->user()->playerProfile;
        $player->declareAdult();

        return $this->joinPublic->handle($room, $player, invited: true)
            ? to_route('games.rooms.show', $room)
            : back()->withErrors(['invite' => 'Este convite não vale mais. Peça um novo a quem convidou.']);
    }

    private function find(string $code): ?GameRoom
    {
        return GameRoom::query()->where('invite_hash', hash('sha256', $code))->first();
    }
}
