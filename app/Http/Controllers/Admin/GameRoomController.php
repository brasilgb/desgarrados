<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Games\EndGameMatch;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Enums\PlayerReportStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CloseGameRoomRequest;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Models\PlayerReport;
use App\Services\AdminAudit;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use App\Support\Games\InternalSignature;
use App\Support\Games\Multiplayer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Mesas de jogos": numbers, state of the game server, reports of nicknames and the list of matches. It never loads actions,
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
            'visibility' => ['nullable', Rule::enum(GameRoomVisibility::class)],
            'format' => ['nullable', 'string', Rule::in(GameCatalog::formats())],
        ]);
        $counts = GameMatch::query()->toBase()->join('game_rooms', 'game_rooms.id', '=', 'game_matches.game_room_id')
            ->selectRaw('visibility, format, status, count(*) as total')->groupBy('visibility', 'format', 'status')->get();
        $count = fn (GameMatchStatus $status, ?GameRoomVisibility $kind = null): int => (int) $counts->where('status', $status->value)
            ->when($kind, fn (Collection $rows) => $rows->where('visibility', $kind->value))->sum('total');
        $active = fn (string $format): int => (int) $counts->where('format', $format)->whereIn('status', [GameMatchStatus::Waiting->value, GameMatchStatus::Playing->value])->sum('total');
        $stats = $server->stats();
        /** @var array<string, list<int>> $present Connected seats of each room, from the game server. */
        $present = (array) ($stats['present'] ?? []);

        $matches = GameMatch::query()
            ->with(['room:id,uuid,game,format,config,visibility', 'players:id,game_match_id,seat,team,nickname,is_guest'])
            ->when(filled($filters['q'] ?? null), function (Builder $query) use ($filters): void {
                $term = addcslashes((string) $filters['q'], '%_\\');
                $query->where(fn (Builder $any) => $any
                    ->whereHas('players', fn (Builder $players) => $players->where('nickname', 'like', "%{$term}%"))
                    ->orWhereHas('room', fn (Builder $room) => $room->where('uuid', 'like', "{$term}%")));
            })
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
            ->when($filters['visibility'] ?? null, fn (Builder $query, string $visibility) => $query->whereHas('room', fn (Builder $room) => $room->where('visibility', $visibility)))
            ->when($filters['format'] ?? null, fn (Builder $query, string $format) => $query->whereHas('room', fn (Builder $room) => $room->where('format', $format)))
            ->latest('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (GameMatch $match): array => [
                'id' => $match->uuid,
                'room' => $match->room->uuid,
                'game' => GameCatalog::name($match->room->game),
                'format' => GameCatalog::formatLabel($match->room->game, $match->room->format),
                'seats' => GameCatalog::seats($match->room->game, $match->room->format),
                'visibility' => $match->room->visibility->label(),
                'number' => $match->number,
                'target' => $match->room->config['target'] ?? null,
                'flor' => $match->room->config['flor'] ?? null,
                'players' => $match->players->map(fn (GameMatchPlayer $player): array => ['nickname' => $player->nickname, 'guest' => $player->is_guest, 'team' => $player->team, 'winner' => $match->winner_team === $player->team, 'left' => $match->left_seat === $player->seat, 'online' => $match->status->isActive() && in_array($player->seat, $present[$match->room->uuid] ?? [], true)])->all(),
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
                'waiting_public' => $count(GameMatchStatus::Waiting, GameRoomVisibility::Public),
                'waiting_private' => $count(GameMatchStatus::Waiting, GameRoomVisibility::Private),
                'playing_public' => $count(GameMatchStatus::Playing, GameRoomVisibility::Public),
                'playing_private' => $count(GameMatchStatus::Playing, GameRoomVisibility::Private),
                'playing_tournament' => $count(GameMatchStatus::Playing, GameRoomVisibility::Tournament),
                'finished' => $count(GameMatchStatus::Finished),
                'abandoned' => $count(GameMatchStatus::Abandoned),
                'active_individual' => $active(GameCatalog::INDIVIDUAL),
                'active_pairs' => $active(GameCatalog::PAIRS),
            ],
            'historyDays' => config('games.retention_days'),
            'reports' => $this->pendingReports(),
            'multiplayer' => ['enabled' => $multiplayer->enabled(), 'lobby' => $multiplayer->lobbySwitch(), 'configured' => InternalSignature::secret() !== null],
            'server' => $stats === null ? null : [
                'ready' => (bool) ($stats['ready'] ?? false),
                'connections' => (int) ($stats['connections'] ?? 0),
                'players' => (int) ($stats['players'] ?? 0),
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

    /** @return array{total: int, items: list<array<string, mixed>>} One line per nickname, the oldest first. */
    private function pendingReports(): array
    {
        $groups = PlayerReport::query()->where('status', PlayerReportStatus::Pending)
            ->with(['reported.user:id,is_active'])->oldest('id')->get()
            ->groupBy(fn (PlayerReport $report): string => $report->reported_id.'|'.$report->nickname_key);

        return ['total' => $groups->count(), 'items' => array_values($groups->take(20)->map(function (Collection $reports): array {
            /** @var PlayerReport $first */
            $first = $reports->first();

            return [
                'id' => $first->id,
                'nickname' => $first->nickname,
                'current' => $first->reported?->nickname,
                'player' => $first->reported_id,
                'suspended' => $first->reported !== null && ! $first->reported->user->is_active,
                'reasons' => $reports->countBy(fn (PlayerReport $report): string => $report->reason->label())->map(fn (int $total, string $label): array => ['label' => $label, 'total' => $total])->values()->all(),
                'since' => $first->created_at?->toIso8601String(),
            ];
        })->all())];
    }

    public function configureLobby(Request $request, Multiplayer $multiplayer, GameServer $server, EndGameMatch $end, AdminAudit $audit): RedirectResponse
    {
        $this->authorize('configure', GameRoom::class);
        $enabled = (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        if ($enabled !== $multiplayer->lobbySwitch()) {
            $multiplayer->setLobbyEnabled($enabled);
            $audit->record($request->user(), $enabled ? 'games.lobby_enabled' : 'games.lobby_disabled');
        }
        if (! $enabled) {
            // Nobody else can arrive at these tables: their hosts are told instead of waiting for nothing.
            GameMatch::query()->where('status', GameMatchStatus::Waiting)
                ->whereHas('room', fn (Builder $room) => $room->where('visibility', GameRoomVisibility::Public))
                ->eachById(fn (GameMatch $match) => $end->handle($match, GameEndReason::Admin, onlyWaiting: true));
        }
        $server->refresh([], lobby: true);

        return back()->with('success', $enabled ? 'Salão aberto.' : 'Salão fechado. As mesas que esperavam foram encerradas, e as partidas em andamento continuam até o fim.');
    }

    public function configure(Request $request, Multiplayer $multiplayer, GameServer $server, AdminAudit $audit): RedirectResponse
    {
        $this->authorize('configure', GameRoom::class);
        $enabled = (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        if ($enabled !== $multiplayer->enabled()) {
            $multiplayer->setEnabled($enabled);
            $audit->record($request->user(), $enabled ? 'games.multiplayer_enabled' : 'games.multiplayer_disabled');
            $server->refresh([], lobby: true);
        }

        return back()->with('success', $enabled ? 'Mesas online ativadas.' : 'Mesas online desativadas. As partidas em andamento continuam até o fim.');
    }
}
