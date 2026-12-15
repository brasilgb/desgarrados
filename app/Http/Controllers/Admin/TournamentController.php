<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Tournaments\DecidePairing;
use App\Actions\Tournaments\LeaveTournament;
use App\Actions\Tournaments\ManageTournament;
use App\Actions\Tournaments\SaveTournament;
use App\Enums\PairingStatus;
use App\Enums\TournamentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SaveTournamentRequest;
use App\Models\AdminAuditLog;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentIncident;
use App\Models\TournamentPairing;
use App\Services\AdminAudit;
use App\Support\Games\GameCatalog;
use App\Support\Games\Multiplayer;
use App\Support\Tournaments\Refusal;
use App\Support\Tournaments\RulesText;
use App\Support\Tournaments\TournamentViews;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** "Campeonatos" in the admin panel. The steps and their conditions belong to the actions. */
class TournamentController extends Controller
{
    private const TIMEZONE = 'America/Sao_Paulo';

    public function index(Request $request): Response
    {
        $this->authorize('manage', Tournament::class);
        $filters = $request->validate(['status' => ['nullable', Rule::enum(TournamentStatus::class)]]);

        return Inertia::render('admin/tournaments/index', [
            'filters' => $filters,
            'tournaments' => Tournament::query()->withCount(['entries as confirmed_count' => fn ($entry) => $entry->whereNotNull('confirmed_at'), 'incidents as incidents_count' => fn ($incident) => $incident->whereNull('reviewed_at')])
                ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))->latest('id')->paginate(20)->withQueryString()
                ->through(fn (Tournament $tournament): array => TournamentViews::card($tournament) + ['incidents' => (int) $tournament->getAttribute('incidents_count')]),
        ]);
    }

    public function create(): Response
    {
        $this->authorize('manage', Tournament::class);

        return $this->form(null);
    }

    public function store(SaveTournamentRequest $request, SaveTournament $save): RedirectResponse
    {
        return to_route('admin.tournaments.show', $save->create($request->user(), $request->tournament()))->with('success', 'Rascunho salvo. Confira o regulamento e publique quando estiver tudo certo.');
    }

    public function edit(Tournament $tournament): Response
    {
        $this->authorize('manage', Tournament::class);

        return $this->form($tournament);
    }

    public function update(SaveTournamentRequest $request, Tournament $tournament, SaveTournament $save): RedirectResponse
    {
        return to_route('admin.tournaments.show', $save->update($request->user(), $tournament, $request->tournament()))->with('success', 'Campeonato atualizado.');
    }

    public function show(Tournament $tournament, Multiplayer $multiplayer): Response
    {
        $this->authorize('manage', Tournament::class);
        $pairings = $tournament->pairings()->with(['present', 'room:id,uuid'])->get();

        return Inertia::render('admin/tournaments/show', [
            'tournament' => TournamentViews::page($tournament) + ['rulesPreview' => $tournament->status === TournamentStatus::Draft ? RulesText::compose($tournament) : null],
            'status' => $tournament->status->value,
            'editable' => ! $tournament->status->isOver(),
            'multiplayer' => $multiplayer->status(),
            'pending' => $tournament->entries()->where('status', 'pending')->with(['members.profile', 'invitation.profile'])->get()->map(fn (TournamentEntry $entry): array => ['id' => $entry->id, 'label' => $entry->label(), 'invited' => $entry->invitation?->profile->nickname])->all(),
            'live' => (object) $pairings->filter(fn (TournamentPairing $pairing): bool => $pairing->status->isOpen())->mapWithKeys(fn (TournamentPairing $pairing): array => [$pairing->id => [
                'deadline' => $pairing->deadline_at?->toIso8601String(), 'present' => $pairing->present->count(), 'expected' => 2 * $tournament->teamSize(), 'room' => $pairing->room === null ? null : substr($pairing->room->uuid, 0, 8),
                'playing' => $pairing->status === PairingStatus::Live && $pairing->deadline_at === null,
            ]])->all(),
            'incidents' => $tournament->incidents()->with('pairing')->latest('id')->limit(50)->get()->map(fn (TournamentIncident $incident): array => [
                'id' => $incident->id, 'label' => $incident->kind->label(), 'details' => (object) ($incident->details ?? []), 'pairing' => $incident->pairing?->only(['id', 'round', 'position']),
                'at' => $incident->created_at?->toIso8601String(), 'reviewedAt' => $incident->reviewed_at?->toIso8601String(), 'note' => $incident->note,
            ])->all(),
            'log' => AdminAuditLog::query()->where('action', 'like', 'tournaments.%')
                ->where(fn ($query) => $query->where(fn ($own) => $own->where('subject_type', $tournament->getMorphClass())->where('subject_id', $tournament->id))
                    ->orWhere(fn ($pairing) => $pairing->where('subject_type', (new TournamentPairing)->getMorphClass())->whereIn('subject_id', $pairings->modelKeys())))
                ->with('actor:id,name')->latest('id')->limit(50)->get()->map(fn (AdminAuditLog $entry): array => [
                    'id' => $entry->id, 'action' => $entry->action, 'actor' => $entry->actor?->name, 'reason' => $entry->properties['reason'] ?? null, 'at' => $entry->created_at->toIso8601String(),
                ])->all(),
        ]);
    }

    /** The steps that need no data, or only a reason. */
    public function step(Request $request, Tournament $tournament, string $step, ManageTournament $manage): RedirectResponse
    {
        $this->authorize('manage', Tournament::class);
        $admin = $request->user();
        match ($step) {
            'publicar' => $manage->publish($admin, $tournament),
            'encerrar-inscricoes' => $manage->closeRegistration($admin, $tournament),
            'gerar-chaves' => $manage->draw($admin, $tournament),
            'iniciar' => $manage->start($admin, $tournament),
            'suspender' => $manage->suspend($admin, $tournament, $this->reason($request)),
            'retomar' => $manage->resume($admin, $tournament),
            'cancelar' => $manage->cancel($admin, $tournament, $this->reason($request)),
            default => abort(404),
        };

        return back()->with('success', [
            'publicar' => 'Campeonato publicado.', 'encerrar-inscricoes' => 'Inscrições encerradas.', 'gerar-chaves' => 'Chaves geradas.', 'iniciar' => 'Campeonato iniciado.',
            'suspender' => 'Campeonato suspenso. As partidas em andamento vão até o fim.', 'retomar' => 'Campeonato retomado, com os prazos refeitos.', 'cancelar' => 'Campeonato cancelado.',
        ][$step]);
    }

    public function round(Request $request, Tournament $tournament, int $round, ManageTournament $manage): RedirectResponse
    {
        $this->authorize('manage', Tournament::class);
        $manage->rescheduleRound($request->user(), $tournament, $round, $this->moment($request));

        return back()->with('success', 'Rodada remarcada.');
    }

    public function reschedule(Request $request, TournamentPairing $pairing, DecidePairing $decide): RedirectResponse
    {
        $this->authorize('manage', Tournament::class);
        $decide->reschedule($request->user(), $pairing, $this->moment($request), $this->reason($request));

        return back()->with('success', 'Confronto remarcado. As presenças precisam ser confirmadas de novo.');
    }

    public function walkover(Request $request, TournamentPairing $pairing, DecidePairing $decide): RedirectResponse
    {
        $this->authorize('manage', Tournament::class);
        $winner = $request->validate(['winner' => ['present', 'nullable', 'integer']])['winner'];
        $decide->walkover($request->user(), $pairing, $winner === null ? null : (int) $winner, $this->reason($request));

        return back()->with('success', 'W.O. registrado.');
    }

    public function correct(Request $request, TournamentPairing $pairing, DecidePairing $decide): RedirectResponse
    {
        $this->authorize('manage', Tournament::class);
        $data = $request->validate(['winner' => ['required', 'integer'], 'replay' => ['sometimes', 'boolean']]);
        $decide->correct($request->user(), $pairing, (int) $data['winner'], $this->reason($request), (bool) ($data['replay'] ?? false));

        return back()->with('success', 'Resultado corrigido.');
    }

    public function disqualify(Request $request, TournamentEntry $entry, LeaveTournament $leave): RedirectResponse
    {
        $this->authorize('manage', Tournament::class);
        $leave->disqualify($request->user(), $entry, $this->reason($request));

        return back()->with('success', 'Inscrição retirada.');
    }

    public function review(Request $request, TournamentIncident $incident, AdminAudit $audit): RedirectResponse
    {
        $this->authorize('manage', Tournament::class);
        $note = $request->validate(['note' => ['nullable', 'string', 'max:500']])['note'] ?? null;
        if (TournamentIncident::query()->whereKey($incident->id)->whereNull('reviewed_at')->update(['reviewed_at' => now(), 'reviewed_by' => $request->user()->id, 'note' => $note]) === 1) {
            $audit->record($request->user(), 'tournaments.incident_reviewed', Tournament::query()->findOrFail($incident->tournament_id), ['incident' => $incident->id, 'kind' => $incident->kind->value, 'reason' => $note]);
        }

        return back()->with('success', 'Ocorrência analisada. Nenhum resultado mudou.');
    }

    private function reason(Request $request): string
    {
        return $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500']], attributes: ['reason' => 'justificativa'])['reason'];
    }

    private function moment(Request $request): CarbonInterface
    {
        $at = Date::createFromFormat('Y-m-d\TH:i', $request->validate(['at' => ['required', 'date_format:Y-m-d\TH:i']], attributes: ['at' => 'horário'])['at'], self::TIMEZONE)->startOfMinute()->utc();
        Refusal::when($at->isPast(), 'Escolha um horário que ainda não passou.');

        return $at;
    }

    private function form(?Tournament $tournament): Response
    {
        $local = fn (CarbonInterface $moment): string => $moment->setTimezone(self::TIMEZONE)->format('Y-m-d\TH:i');

        return Inertia::render('admin/tournaments/form', [
            'tournament' => $tournament === null ? null : $tournament->only(['slug', 'name', 'edition', 'description', 'game', 'format', 'config', 'best_of', 'capacity', 'round_minutes', 'tolerance_minutes', 'interval_minutes', 'extra_rules']) + [
                'registration_opens_at' => $local($tournament->registration_opens_at), 'registration_closes_at' => $local($tournament->registration_closes_at), 'starts_at' => $local($tournament->starts_at),
            ],
            // Null: everything can be changed.
            'editable' => $tournament === null ? null : SaveTournament::editable($tournament),
            'defaults' => config('games.tournaments'),
            'games' => array_map(fn (string $slug): array => ['value' => $slug, 'label' => GameCatalog::name($slug), 'formats' => array_map(fn (string $format): array => ['value' => $format, 'label' => GameCatalog::formatLabel($slug, $format)], GameCatalog::formats($slug))], GameCatalog::slugs()),
        ]);
    }
}
