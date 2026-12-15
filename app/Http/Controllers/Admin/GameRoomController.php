<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Games\EndGameMatch;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CloseGameRoomRequest;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Services\AdminAudit;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use App\Support\Games\InternalSignature;
use App\Support\Games\Multiplayer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Mesas de jogos": numbers, state of the game server and the list of matches. It never loads actions,
 * events or seeds, so nothing about the cards can reach the page.
 */
class GameRoomController extends Controller
{
    public function index(Request $request, GameServer $server, Multiplayer $multiplayer): Response
    {
        $this->authorize('viewAny', GameRoom::class);

        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:60'],
            'status' => ['nullable', Rule::enum(GameMatchStatus::class)],
        ]);
        $counts = GameMatch::query()->toBase()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');
        $stats = $server->stats();

        $matches = GameMatch::query()
            ->with(['room:id,uuid,game,config', 'players:id,game_match_id,seat,nickname,is_guest'])
            ->when(filled($filters['q'] ?? null), function (Builder $query) use ($filters): void {
                $term = addcslashes((string) $filters['q'], '%_\\');
                $query->where(fn (Builder $any) => $any
                    ->whereHas('players', fn (Builder $players) => $players->where('nickname', 'like', "%{$term}%"))
                    ->orWhereHas('room', fn (Builder $room) => $room->where('uuid', 'like', "{$term}%")));
            })
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
            ->latest('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (GameMatch $match): array => [
                'id' => $match->uuid,
                'room' => $match->room->uuid,
                'game' => GameCatalog::name($match->room->game),
                'number' => $match->number,
                'target' => $match->room->config['target'] ?? null,
                'flor' => $match->room->config['flor'] ?? null,
                'players' => $match->players->map(fn (GameMatchPlayer $player): array => ['nickname' => $player->nickname, 'guest' => $player->is_guest, 'winner' => $match->winner_seat === $player->seat])->all(),
                'status' => $match->status->value,
                'status_label' => $match->status->label(),
                'end_reason' => $match->end_reason?->label(),
                'score' => $match->score,
                'created_at' => $match->created_at?->toIso8601String(),
                'last_action_at' => $match->last_action_at?->toIso8601String(),
                'ended_at' => $match->ended_at?->toIso8601String(),
                'can_close' => $match->status->isActive(),
            ]);

        return Inertia::render('admin/games/index', [
            'matches' => $matches,
            'filters' => $filters,
            'counts' => [
                'waiting' => (int) ($counts[GameMatchStatus::Waiting->value] ?? 0),
                'playing' => (int) ($counts[GameMatchStatus::Playing->value] ?? 0),
                'finished' => (int) ($counts[GameMatchStatus::Finished->value] ?? 0),
                'abandoned' => (int) ($counts[GameMatchStatus::Abandoned->value] ?? 0),
            ],
            'multiplayer' => ['enabled' => $multiplayer->enabled(), 'configured' => InternalSignature::secret() !== null],
            'server' => $stats === null ? null : [
                'ready' => (bool) ($stats['ready'] ?? false),
                'connections' => (int) ($stats['connections'] ?? 0),
                'rooms' => (int) ($stats['rooms'] ?? 0),
                'uptime' => (int) ($stats['uptime_seconds'] ?? 0),
                'memory_mb' => (int) ($stats['memory_mb'] ?? 0),
                'redis' => (bool) ($stats['redis'] ?? false),
                'portal' => (bool) ($stats['portal'] ?? false),
            ],
        ]);
    }

    public function close(CloseGameRoomRequest $request, GameRoom $room, EndGameMatch $end, AdminAudit $audit): RedirectResponse
    {
        $match = $room->currentMatch;
        if (! $end->handle($match, GameEndReason::Admin)) {
            return back()->with('error', 'Esta partida já tinha terminado.');
        }
        $audit->record($request->user(), 'games.match_closed', $match, ['room' => $room->uuid, 'previous_status' => $match->status->value, 'reason' => $request->validated('reason')]);

        return back()->with('success', 'Partida encerrada, sem vencedor.');
    }

    public function configure(Request $request, Multiplayer $multiplayer, AdminAudit $audit): RedirectResponse
    {
        $this->authorize('configure', GameRoom::class);
        $enabled = (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        if ($enabled !== $multiplayer->enabled()) {
            $multiplayer->setEnabled($enabled);
            $audit->record($request->user(), $enabled ? 'games.multiplayer_enabled' : 'games.multiplayer_disabled');
        }

        return back()->with('success', $enabled ? 'Mesas online ativadas.' : 'Mesas online desativadas. As partidas em andamento continuam até o fim.');
    }
}
