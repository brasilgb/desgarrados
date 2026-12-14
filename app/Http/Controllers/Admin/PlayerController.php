<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Players\ChangePlayerStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ChangePlayerStatusRequest;
use App\Models\AdminAuditLog;
use App\Models\PlayerProfile;
use App\Models\User;
use App\Support\Nickname;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** "Jogadores": search, view, suspend and reactivate player accounts. No deletion, no score edits. */
class PlayerController extends Controller
{
    private const STATUSES = ['active', 'suspended', 'unverified'];

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', PlayerProfile::class);

        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', 'in:'.implode(',', self::STATUSES)],
            'sort' => ['nullable', 'string', 'in:recent,oldest,nickname,activity'],
        ]);

        $query = PlayerProfile::query()
            ->join('users', 'users.id', '=', 'player_profiles.user_id')
            ->where('users.role', UserRole::Player->value)
            ->select('player_profiles.*');

        if (filled($filters['q'] ?? null)) {
            $term = '%'.addcslashes((string) $filters['q'], '%_\\').'%';
            $key = Nickname::key((string) $filters['q']);
            $query->where(fn (Builder $players) => $players
                ->where('player_profiles.nickname', 'like', $term)
                ->when($key !== '', fn (Builder $q) => $q->orWhere('player_profiles.nickname_key', 'like', '%'.addcslashes($key, '%_\\').'%'))
                ->orWhere('users.name', 'like', $term)
                ->orWhere('users.email', 'like', $term));
        }

        match ($filters['status'] ?? null) {
            'active' => $query->where('users.is_active', true)->whereNotNull('users.email_verified_at'),
            'suspended' => $query->where('users.is_active', false),
            'unverified' => $query->where('users.is_active', true)->whereNull('users.email_verified_at'),
            default => null,
        };

        match ($filters['sort'] ?? 'recent') {
            'oldest' => $query->orderBy('users.created_at')->orderBy('users.id'),
            'nickname' => $query->orderBy('player_profiles.nickname_key'),
            'activity' => $query->orderByRaw('users.last_seen_at IS NULL')->orderByDesc('users.last_seen_at'),
            default => $query->orderByDesc('users.created_at')->orderByDesc('users.id'),
        };

        $players = $query->with('user:id,name,email,is_active,email_verified_at,last_seen_at,created_at')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (PlayerProfile $profile) => $this->row($profile));

        return Inertia::render('admin/players/index', [
            'players' => $players,
            'filters' => $filters + ['sort' => $filters['sort'] ?? 'recent'],
            'counts' => [
                'total' => User::query()->where('role', UserRole::Player->value)->count(),
                'suspended' => User::query()->where('role', UserRole::Player->value)->where('is_active', false)->count(),
            ],
        ]);
    }

    public function show(PlayerProfile $player): Response
    {
        $this->authorize('view', $player);
        $player->load('user', 'municipality');

        $history = AdminAuditLog::query()
            ->where('subject_type', (new User)->getMorphClass())
            ->where('subject_id', $player->user_id)
            ->with('actor:id,name')
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(fn (AdminAuditLog $entry) => [
                'id' => $entry->id,
                'action' => $entry->action,
                'actor' => $entry->actor?->name,
                'reason' => $entry->properties['reason'] ?? null,
                'at' => $entry->created_at->toIso8601String(),
            ]);

        return Inertia::render('admin/players/show', [
            'player' => $this->row($player) + [
                'location' => $player->locationLabel(),
                'show_location' => $player->show_location,
                'is_public' => $player->is_public,
                'terms_accepted_at' => $player->terms_accepted_at->toIso8601String(),
            ],
            'history' => $history,
            'canModerate' => request()->user()?->can('moderate', $player) ?? false,
        ]);
    }

    public function suspend(ChangePlayerStatusRequest $request, PlayerProfile $player, ChangePlayerStatus $status): RedirectResponse
    {
        if (! $player->user->is_active) {
            return back()->with('error', 'Esta conta já está suspensa.');
        }
        $status->suspend($request->user(), $player->user, $request->validated('reason'));

        return to_route('admin.players.show', $player)->with('success', 'Conta suspensa. As sessões abertas foram encerradas.');
    }

    public function reactivate(ChangePlayerStatusRequest $request, PlayerProfile $player, ChangePlayerStatus $status): RedirectResponse
    {
        if ($player->user->is_active) {
            return back()->with('error', 'Esta conta já está ativa.');
        }
        $status->reactivate($request->user(), $player->user, $request->validated('reason'));

        return to_route('admin.players.show', $player)->with('success', 'Conta reativada.');
    }

    /** @return array<string, mixed> */
    private function row(PlayerProfile $profile): array
    {
        $user = $profile->user;

        return [
            'id' => $profile->id,
            'nickname' => $profile->nickname,
            'initials' => Nickname::initials($profile->nickname),
            'name' => $user->name,
            'email' => $user->email,
            'status' => ! $user->is_active ? 'suspended' : ($user->email_verified_at === null ? 'unverified' : 'active'),
            'created_at' => $user->created_at?->toIso8601String(),
            'last_seen_at' => $user->last_seen_at?->toIso8601String(),
        ];
    }
}
