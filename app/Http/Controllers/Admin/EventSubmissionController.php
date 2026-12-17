<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Agenda\DecideSubmission;
use App\Actions\Agenda\SubmitEvent;
use App\Http\Controllers\Controller;
use App\Models\EventSubmission;
use App\Models\EventSubmissionNotice;
use App\Models\RegionalEvent;
use App\Services\Agenda\DuplicateFinder;
use App\Services\Agenda\EventNormalizer;
use App\Support\Agenda\EventFieldRules;
use App\Support\BrazilianStates;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator as ValidatorFactory;
use Illuminate\Validation\Validator;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** The requests of the public, for the editorial team: compare, correct, approve, link or reject (DESG-23). */
class EventSubmissionController extends Controller
{
    public function show(EventSubmission $submission, DuplicateFinder $duplicates): Response
    {
        Gate::authorize('view', $submission);
        $event = $submission->type !== 'event' ? $submission->event : null;
        $isNew = $submission->type === 'event';

        return Inertia::render('admin/agenda/submission', [
            'submission' => [
                ...$submission->only(['id', 'type', 'state', 'proposed', 'original', 'justification', 'evidence_url', 'decision_note']),
                'contact_email' => $submission->contact_email, 'has_image' => $submission->image_path !== null,
                'image_rights_at' => $submission->image_rights_at?->toIso8601String(), 'confirmed_at' => $submission->confirmed_at?->toIso8601String(),
                'event' => $submission->event?->only(['id', 'name', 'slug', 'status']),
            ],
            'deadline' => $submission->state === 'review' && config('agenda.submissions.retention_enabled') ? $submission->confirmed_at?->addDays((int) config('agenda.submissions.undecided_days'))->toIso8601String() : null,
            'current' => $event !== null ? SubmitEvent::snapshot($event) : null,
            'locked' => $event !== null ? ($event->locked_fields ?? []) : [],
            'version' => $event !== null ? DecideSubmission::version($event) : null,
            'duplicates' => $isNew && $submission->state === 'review' ? $duplicates->candidates($submission->proposed)->map(fn (array $match) => [
                ...$match['event']->only(['id', 'name', 'municipality', 'state', 'venue', 'organizer', 'source_name', 'status']), 'starts_on' => $match['event']->starts_on->toDateString(), 'ends_on' => $match['event']->ends_on?->toDateString(),
                'origin' => RegionalEvent::ORIGINS[$match['event']->origin] ?? $match['event']->origin, 'reasons' => array_map(fn (string $reason) => DuplicateFinder::REASONS[$reason], $match['reasons']), 'differences' => $match['differences'],
            ]) : [],
            'similarRequests' => $isNew && $submission->state === 'review' ? $this->similarRequests($submission) : [],
            'notice' => ($notice = $submission->notice) !== null ? ['text' => EventSubmissionNotice::STATES[$notice->state] ?? $notice->state, 'sent_at' => $notice->sent_at?->toIso8601String()] : null,
            'logs' => $submission->logs()->with('user:id,name')->get(['id', 'event_submission_id', 'action', 'user_id', 'created_at']),
            'labels' => ['types' => EventSubmission::TYPES, 'states' => EventSubmission::STATES, 'eventStatuses' => RegionalEvent::EVENT_STATUSES],
            'categories' => EventNormalizer::categories(),
            'states' => BrazilianStates::options(),
        ]);
    }

    /** The picture waits in private storage: only the editorial team sees it, and only through here. */
    public function image(EventSubmission $submission): StreamedResponse
    {
        Gate::authorize('view', $submission);
        abort_unless($submission->image_path !== null && Storage::disk('local')->exists($submission->image_path), 404);

        return Storage::disk('local')->response($submission->image_path, 'imagem.webp', ['Content-Type' => 'image/webp', 'Cache-Control' => 'private, no-store']);
    }

    public function approve(Request $request, EventSubmission $submission, DecideSubmission $decide): RedirectResponse
    {
        Gate::authorize('decide', $submission);
        $input = EventFieldRules::prepare($request->all());
        $validator = ValidatorFactory::make($input, [...EventFieldRules::rules(), 'with_image' => ['required', 'boolean'], 'distinct' => ['required', 'boolean']], EventFieldRules::messages(), EventFieldRules::attributes());
        $validator->after(fn (Validator $validator) => EventFieldRules::checkDates($validator, $input));
        $data = EventFieldRules::clean($validator->validate());

        return $this->answer($decide->approveEvent($submission, $request->user(), $data, $request->boolean('with_image'), $request->boolean('distinct')), 'approved', 'Evento publicado na agenda.');
    }

    public function apply(Request $request, EventSubmission $submission, DecideSubmission $decide): RedirectResponse
    {
        Gate::authorize('decide', $submission);
        $data = $request->validate(['version' => ['required', 'string', 'size:64'], 'fields' => ['array'], 'fields.*' => ['string', 'in:'.implode(',', EventSubmission::PUBLIC_FIELDS)]]);

        return $this->answer($decide->applyToEvent($submission, $request->user(), array_values($data['fields'] ?? []), $data['version']), 'approved', $submission->type === 'cancellation' ? 'Evento marcado como cancelado.' : 'Correção aplicada ao evento.');
    }

    public function link(Request $request, EventSubmission $submission, DecideSubmission $decide): RedirectResponse
    {
        Gate::authorize('decide', $submission);
        $data = $request->validate(['event_id' => ['required', 'integer']], [], ['event_id' => 'número do evento']);

        return $this->answer($decide->link($submission, $request->user(), (int) $data['event_id']), 'linked', 'Envio vinculado ao evento existente. Nada mudou no evento.');
    }

    public function reject(Request $request, EventSubmission $submission, DecideSubmission $decide): RedirectResponse
    {
        Gate::authorize('decide', $submission);
        $data = $request->validate(['note' => ['required', 'string', 'min:3', 'max:2000']], [], ['note' => 'motivo interno']);

        return $this->answer($decide->reject($submission, $request->user(), $data['note']), 'rejected', 'Envio rejeitado. O motivo fica só no painel.');
    }

    /** Two clicks, or two editors, end in one decision: the second one is told what was decided. */
    private function answer(EventSubmission $result, string $wanted, string $message): RedirectResponse
    {
        $redirect = to_route('admin.event-submissions.show', $result);

        return $result->state === $wanted
            ? $redirect->with('success', $message)
            : $redirect->with('error', 'Este envio já tinha sido decidido: '.mb_strtolower(EventSubmission::STATES[$result->state] ?? $result->state).'.');
    }

    /** @return list<array<string, mixed>> other requests in review for the same place and day */
    private function similarRequests(EventSubmission $submission): array
    {
        $proposed = $submission->proposed;

        $end = $proposed['ends_on'] ?? $proposed['starts_on'];

        // Municipality and first day in the database; the texts only of what is left.
        return array_values(EventSubmission::query()->where('state', 'review')->where('type', 'event')->whereKeyNot($submission->id)
            ->where('proposed->municipality_code', (int) $proposed['municipality_code'])->where('proposed->starts_on', '<=', $end)
            ->latest('confirmed_at')->limit(200)->get(['id', 'proposed'])
            ->filter(fn (EventSubmission $other) => ($other->proposed['ends_on'] ?? $other->proposed['starts_on']) >= $proposed['starts_on'])
            ->map(fn (EventSubmission $other) => ['id' => $other->id, 'name' => $other->proposed['name'], 'starts_on' => $other->proposed['starts_on'], 'reasons' => array_map(fn (string $reason) => DuplicateFinder::REASONS[$reason], DuplicateFinder::reasons($proposed, $other->proposed)), 'differences' => DuplicateFinder::differences($proposed, $other->proposed)])
            ->filter(fn (array $other) => $other['reasons'] !== [])->all());
    }
}
