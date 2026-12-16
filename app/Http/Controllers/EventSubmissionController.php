<?php

namespace App\Http\Controllers;

use App\Actions\Agenda\ConfirmSubmission;
use App\Actions\Agenda\SubmitEvent;
use App\Http\Requests\Agenda\StoreEventCorrectionRequest;
use App\Http\Requests\Agenda\StoreEventSubmissionRequest;
use App\Models\RegionalEvent;
use App\Services\Agenda\EventNormalizer;
use App\Support\Agenda\EventFieldRules;
use App\Support\BrazilianStates;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** "Divulgue seu evento" and "Informar correção ou cancelamento" (DESG-23): no account, with a confirmed e-mail. */
class EventSubmissionController extends Controller
{
    /** Filters of the agenda that the way back keeps. Nothing else of the address is repeated. */
    private const AGENDA_FILTERS = ['periodo', 'mes', 'municipio', 'categoria', 'q'];

    public function create(Request $request): Response
    {
        return Inertia::render('portal/event-submission/create', ['back' => $this->rememberBack($request), ...$this->options()]);
    }

    public function store(StoreEventSubmissionRequest $request, SubmitEvent $submit): RedirectResponse
    {
        if (! $request->isTrapped()) {
            $submit->store('event', EventFieldRules::clean($request->validated()), (string) $request->validated('contact_email'), (string) $request->ip(), $request->file('image'));
        }

        return to_route('event-submissions.pending');
    }

    public function correct(Request $request, RegionalEvent $event): Response
    {
        abort_unless($event->status === 'published', 404);
        $request->session()->put('agenda.volta', '/agenda-regional/'.$event->slug);

        return Inertia::render('portal/event-submission/correct', [
            'event' => ['slug' => $event->slug, ...SubmitEvent::snapshot($event)],
            ...$this->options((string) $event->category),
        ]);
    }

    public function storeCorrection(StoreEventCorrectionRequest $request, RegionalEvent $event, SubmitEvent $submit): RedirectResponse
    {
        if ($request->isTrapped()) {
            return to_route('event-submissions.pending');
        }
        $type = (string) $request->validated('type');
        $proposed = ['event_status' => 'cancelled'];
        if ($type === 'correction') {
            $current = EventFieldRules::normalized(SubmitEvent::snapshot($event));
            $sent = EventFieldRules::clean($request->validated());
            $proposed = array_filter($sent, fn ($value, string $field) => (string) $value !== (string) $current[$field], ARRAY_FILTER_USE_BOTH);
            // The municipality is one thing in three columns: they always go together.
            $place = array_flip(['municipality_code', 'municipality', 'state']);
            if (array_intersect_key($proposed, $place) !== []) {
                $proposed = [...$proposed, ...array_intersect_key($sent, $place)];
            }
            if ($proposed === []) {
                throw ValidationException::withMessages(['form' => 'Os dados estão iguais aos da agenda. Altere o que está errado antes de enviar.']);
            }
        } elseif ($event->event_status === 'cancelled') {
            throw ValidationException::withMessages(['form' => 'Este evento já aparece como cancelado na agenda.']);
        }
        $submit->store($type, $proposed, (string) $request->validated('contact_email'), (string) $request->ip(), event: $event, extra: [
            'justification' => EventNormalizer::clean((string) $request->validated('justification')), 'evidence_url' => $request->validated('evidence_url'),
        ]);

        return to_route('event-submissions.pending');
    }

    public function pending(Request $request): Response
    {
        return Inertia::render('portal/event-submission/pending', ['back' => $this->back($request), 'hours' => (int) config('agenda.submissions.token_hours'), 'resent' => (bool) $request->session()->get('reenviado')]);
    }

    /** Always the same answer: it never tells whether an address has something waiting. */
    public function resend(Request $request, SubmitEvent $submit): RedirectResponse
    {
        $data = $request->validate(['contact_email' => ['required', 'string', 'email:rfc', 'max:255'], 'website' => ['nullable', 'string']], [], EventFieldRules::attributes());
        if (blank($data['website'] ?? null)) {
            $submit->resend($data['contact_email'], (string) $request->ip());
        }

        return to_route('event-submissions.pending')->with('reenviado', true);
    }

    /** Opening the link changes nothing: e-mail scanners open links too. The token stays in the browser. */
    public function confirm(Request $request): Response
    {
        return Inertia::render('portal/event-submission/confirm', ['back' => $this->back($request), 'result' => $request->session()->get('confirmacao')]);
    }

    public function storeConfirmation(Request $request, ConfirmSubmission $confirm): RedirectResponse
    {
        $token = $request->input('token');
        $outcome = is_string($token) && preg_match('/^[A-Za-z0-9]{64}$/', $token) ? $confirm->handle($token) : ['result' => 'invalid', 'type' => null];

        return $outcome['result'] === 'confirmed'
            ? to_route('event-submissions.received')->with('envio_tipo', $outcome['type'])
            : to_route('event-submissions.confirm')->with('confirmacao', $outcome['result']);
    }

    public function received(Request $request): Response
    {
        return Inertia::render('portal/event-submission/received', ['back' => $this->back($request), 'isEvent' => in_array($request->session()->get('envio_tipo'), [null, 'event'], true)]);
    }

    /** @return array<string, mixed> */
    private function options(?string $currentCategory = null): array
    {
        $categories = EventNormalizer::categories();
        if ($currentCategory !== null && ! in_array($currentCategory, $categories, true)) {
            $categories[] = $currentCategory;
        }

        return ['categories' => $categories, 'states' => BrazilianStates::options(), 'tokenHours' => (int) config('agenda.submissions.token_hours')];
    }

    private function rememberBack(Request $request): string
    {
        $filters = array_filter($request->only(self::AGENDA_FILTERS), fn ($value) => is_string($value) && $value !== '' && mb_strlen($value) <= 120);
        $back = '/agenda-regional'.($filters !== [] ? '?'.http_build_query($filters) : '');
        $request->session()->put('agenda.volta', $back);

        return $back;
    }

    private function back(Request $request): string
    {
        return (string) $request->session()->get('agenda.volta', '/agenda-regional');
    }
}
