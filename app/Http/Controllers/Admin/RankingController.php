<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Games\Ranking\InvalidateRankedMatch;
use App\Actions\Games\Ranking\RebuildLadder;
use App\Enums\RankingAlertStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RankingParametersRequest;
use App\Models\AdminAuditLog;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Models\PlayerRating;
use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\RankingAlert;
use App\Models\RatingLadder;
use App\Services\AdminAudit;
use App\Support\Games\GameCatalog;
use App\Support\Games\RankingSettings;
use App\Support\Games\Standings;
use App\Support\Nickname;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** "Classificação": the switch, the parameters, the ladders, the occurrences and the matches that gave points. */
class RankingController extends Controller
{
    public function index(Request $request, RankingSettings $settings, Standings $standings): Response
    {
        $this->authorize('viewAny', GameRoom::class);
        $filters = $request->validate(['format' => ['nullable', Rule::in(GameCatalog::formats(GameCatalog::TRUCO))], 'q' => ['nullable', 'string', 'max:30']]);
        $format = $filters['format'] ?? GameCatalog::INDIVIDUAL;
        $ladder = RatingLadder::of(GameCatalog::TRUCO, $format);
        $key = Nickname::key((string) ($filters['q'] ?? ''));
        $term = '%'.addcslashes($key, '%_\\').'%';
        $parameters = $settings->parameters();

        // Everybody, also who is not on the public list, with the position of who is.
        $players = PlayerRating::query()->where('player_ratings.rating_ladder_id', $ladder->id)->with('profile.user:id,is_active,email_verified_at')
            ->when($key !== '', fn (Builder $query) => $query->whereHas('profile', fn (Builder $profile) => $profile->where('nickname_key', 'like', $term)))
            ->orderByDesc('rating')->orderByDesc('won')->orderBy('id')->paginate(20, pageName: 'jogadores')->withQueryString();
        $listed = $standings->listed($ladder)->whereKey($players->pluck('id'))->pluck('id')->flip();
        $players->through(fn (PlayerRating $rating): array => [
            'id' => $rating->player_profile_id,
            'nickname' => $rating->profile->nickname,
            'position' => $listed->has($rating->id) ? $standings->listed($ladder)->where('rating', '>', $rating->rating)->count() + 1 : null,
            'outside' => match (true) {
                $listed->has($rating->id) => null,
                ! $rating->profile->user->is_active => 'Conta suspensa',
                ! $rating->profile->is_public => 'Perfil oculto',
                $rating->played < $parameters['min_matches'] => 'Faltam '.($parameters['min_matches'] - $rating->played).' partida(s)',
                default => 'E-mail não confirmado',
            },
        ] + Standings::numbers($rating));

        $matches = RankedMatch::query()->where('rating_ladder_id', $ladder->id)->with(['players', 'match.players', 'match.room:id,uuid'])
            ->when($key !== '', fn (Builder $query) => $query->whereHas('match.players', fn (Builder $player) => $player->where('nickname', 'like', '%'.addcslashes((string) $filters['q'], '%_\\').'%')))
            ->orderByDesc('id')->paginate(15, pageName: 'partidas')->withQueryString()
            ->through(fn (RankedMatch $ranked): array => [
                'id' => $ranked->id,
                'room' => $ranked->match->room->uuid,
                'ended_at' => $ranked->ended_at->toIso8601String(),
                'end_reason' => $ranked->match->end_reason?->label(),
                'actions' => $ranked->match->last_seq,
                'players' => $ranked->players->map(fn (RankedMatchPlayer $player): array => [
                    'nickname' => (string) $ranked->match->players->first(fn (GameMatchPlayer $seat): bool => $seat->seat === $player->seat)?->nickname,
                    'team' => $player->team, 'winner' => $player->team === $ranked->winner_team, 'before' => $player->rating_before, 'change' => $player->change,
                ])->all(),
                'limited' => $ranked->limited,
                'invalidated_at' => $ranked->invalidated_at?->toIso8601String(),
                'reason' => $ranked->invalidation_reason,
            ]);

        $alerts = RankingAlert::query()->where('status', RankingAlertStatus::Pending);

        return Inertia::render('admin/games/ranking', [
            'enabled' => $settings->enabled(),
            'privacyApproved' => (bool) config('legal.online_tables_approved'),
            'parameters' => $parameters,
            'filters' => ['format' => $format, 'q' => $filters['q'] ?? ''],
            'rebuiltAt' => $ladder->rebuilt_at?->toIso8601String(),
            'players' => $players,
            'matches' => $matches,
            'historyDays' => config('games.retention_days'),
            'alerts' => ['total' => (clone $alerts)->count(), 'items' => $alerts->with(['ladder', 'player:id,nickname', 'other:id,nickname', 'match.room:id,uuid'])->latest('updated_at')->latest('id')->limit(30)->get()->map(fn (RankingAlert $alert): array => [
                'id' => $alert->id,
                'kind' => $alert->kind->value,
                'label' => $alert->kind->label(),
                'format' => GameCatalog::formatLabel($alert->ladder->game, $alert->ladder->format),
                'players' => array_values(array_filter([$alert->player?->only(['id', 'nickname']), $alert->other?->only(['id', 'nickname'])])),
                'room' => $alert->match?->room->uuid,
                'details' => (object) ($alert->details ?? []),
                'occurrences' => $alert->occurrences,
                'updated_at' => $alert->updated_at?->toIso8601String(),
            ])->all()],
            'log' => AdminAuditLog::query()->where('action', 'like', 'ranking.%')->with('actor:id,name')->latest('id')->limit(10)->get()->map(fn (AdminAuditLog $entry): array => [
                'id' => $entry->id, 'action' => $entry->action, 'actor' => $entry->actor?->name, 'reason' => $entry->properties['reason'] ?? null, 'at' => $entry->created_at->toIso8601String(),
            ])->all(),
        ]);
    }

    public function toggle(Request $request, RankingSettings $settings, AdminAudit $audit): RedirectResponse
    {
        $this->authorize('configure', GameRoom::class);
        $enabled = (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        if ($enabled !== $settings->enabled()) {
            $settings->setEnabled($enabled);
            $audit->record($request->user(), $enabled ? 'ranking.enabled' : 'ranking.disabled');
        }

        return back()->with('success', $enabled ? 'Classificação ativada. As partidas públicas que terminarem agora valem pontos.' : 'Classificação desativada. Nenhuma partida vale pontos, e os pontos de antes ficam guardados.');
    }

    public function parameters(RankingParametersRequest $request, RankingSettings $settings, AdminAudit $audit): RedirectResponse
    {
        [$before, $after] = [$settings->parameters(), $request->parameters()];
        if ($before !== $after) {
            $settings->setParameters($after);
            $audit->record($request->user(), 'ranking.parameters_changed', null, ['before' => $before, 'after' => $after]);
        }

        return back()->with('success', 'Parâmetros salvos. Eles valem para as próximas partidas.');
    }

    public function rebuild(Request $request, RebuildLadder $rebuild, AdminAudit $audit): RedirectResponse
    {
        $this->authorize('configure', GameRoom::class);
        $format = $request->validate(['format' => ['required', Rule::in(GameCatalog::formats(GameCatalog::TRUCO))]])['format'];
        $result = $rebuild->handle(RatingLadder::of(GameCatalog::TRUCO, $format));
        $audit->record($request->user(), 'ranking.rebuilt', null, ['ladder' => GameCatalog::TRUCO.'/'.$format] + $result);

        return back()->with('success', "Classificação reprocessada: {$result['matches']} partida(s) lida(s), {$result['players']} pontuação(ões) corrigida(s).");
    }

    public function invalidate(Request $request, RankedMatch $ranked, InvalidateRankedMatch $invalidate): RedirectResponse
    {
        $this->authorize('configure', GameRoom::class);
        $reason = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500']], attributes: ['reason' => 'justificativa'])['reason'];

        return $invalidate->handle($ranked, $request->user(), $reason)
            ? back()->with('success', 'Resultado anulado. As partidas seguintes foram recalculadas.')
            : back()->with('error', 'Este resultado já tinha sido anulado ou saiu do histórico.');
    }

    public function review(Request $request, RankingAlert $alert, AdminAudit $audit): RedirectResponse
    {
        $this->authorize('moderateReports', GameRoom::class);
        $data = $request->validate([
            'decision' => ['required', Rule::in([RankingAlertStatus::Dismissed->value, RankingAlertStatus::Confirmed->value])],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);
        $changed = RankingAlert::query()->whereKey($alert->id)->where('status', RankingAlertStatus::Pending)
            ->update(['status' => $data['decision'], 'reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);
        if ($changed === 0) {
            return back()->with('error', 'Esta ocorrência já tinha sido analisada.');
        }
        $audit->record($request->user(), 'ranking.alert_'.$data['decision'], $alert, ['kind' => $alert->kind->value, 'reason' => $data['reason'] ?? null]);

        return back()->with('success', 'Análise registrada. Nenhuma conta nem pontuação mudou.');
    }
}
