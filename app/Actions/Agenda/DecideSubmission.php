<?php

namespace App\Actions\Agenda;

use App\Jobs\SendSubmissionDecision;
use App\Models\EventSubmission;
use App\Models\EventSubmissionNotice;
use App\Models\RegionalEvent;
use App\Models\RegionalEventChange;
use App\Models\User;
use App\Services\Agenda\DuplicateFinder;
use App\Support\Agenda\EventImage;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * The decision of an editor about a request of the public. One at a time (two editors could approve two
 * requests for the same event), and only once: a request already decided is returned as it is.
 */
class DecideSubmission
{
    public function __construct(private readonly DuplicateFinder $duplicates) {}

    /**
     * Publishes a new event with the data the editor checked.
     *
     * @param  array<string, mixed>  $data
     */
    public function approveEvent(EventSubmission $submission, User $editor, array $data, bool $withImage, bool $distinct): EventSubmission
    {
        return $this->once($submission, function (EventSubmission $submission) use ($editor, $data, $withImage, $distinct): void {
            abort_unless($submission->type === 'event', 422);
            $similar = $distinct ? collect() : $this->duplicates->candidates($data);
            if ($similar->isNotEmpty()) {
                // With the names: after the editor changes a date or a place, they may not be on the screen.
                throw ValidationException::withMessages(['distinct' => 'Compare antes com: '.$similar->take(5)->map(fn (array $match) => '“'.$match['event']->name.'” (nº '.$match['event']->id.')')->implode(', ').'. Confirme que é outro evento, ou vincule ao existente.']);
            }
            $path = $withImage && $submission->image_path !== null ? EventImage::copyForEvent($submission->image_path) : null;
            $event = new RegionalEvent;
            $event->forceFill([
                ...$data,
                'slug' => $this->slug((string) $data['name'], (string) $data['starts_on']),
                'source_name' => 'Informado pela comunidade, revisado pela redação',
                'source_url' => $data['additional_url'],
                'verified_at' => now(config('agenda.timezone'))->toDateString(),
                'status' => 'published', 'event_status' => 'scheduled', 'origin' => 'community', 'is_featured' => false, 'updated_by' => $editor->id,
                'image_path' => $path, 'image_width' => $path !== null ? $submission->image_width : null, 'image_height' => $path !== null ? $submission->image_height : null,
            ])->save();
            $this->close($submission, 'approved', $editor, $event->id, null, ['event_id' => $event->id, 'image' => $path !== null]);
        });
    }

    /**
     * Applies the chosen fields of a correction, or the cancellation. $version is the state of the event the
     * editor had on the screen: if it changed since, nothing is applied.
     *
     * @param  list<string>  $fields
     */
    public function applyToEvent(EventSubmission $submission, User $editor, array $fields, string $version): EventSubmission
    {
        return $this->once($submission, function (EventSubmission $submission) use ($editor, $fields, $version): void {
            abort_unless($submission->type !== 'event', 422);
            $event = RegionalEvent::query()->whereKey($submission->regional_event_id)->lockForUpdate()->first();
            if ($event === null) {
                throw ValidationException::withMessages(['version' => 'O evento não existe mais. Rejeite o pedido, com o motivo.']);
            }
            $current = SubmitEvent::snapshot($event);
            if (! hash_equals(self::version($event), $version)) {
                throw ValidationException::withMessages(['version' => 'O evento mudou desde que esta página foi aberta. Confira os valores atuais, que já estão na tela, e decida de novo.']);
            }
            $proposed = $submission->type === 'cancellation' ? ['event_status' => 'cancelled'] : self::chosen($submission, $fields);
            $changes = [];
            foreach ($proposed as $field => $value) {
                if ((string) ($current[$field] ?? null) !== (string) $value) {
                    $changes[$field] = [$current[$field] ?? null, $value];
                }
            }
            if ($changes === []) {
                throw ValidationException::withMessages(['fields' => 'Nada mudaria no evento. Escolha ao menos um campo diferente, ou rejeite o pedido.']);
            }
            if (isset($changes['starts_on']) && $event->event_status === 'scheduled') {
                $changes['event_status'] = ['scheduled', 'rescheduled'];
            }
            $values = array_map(fn (array $pair) => $pair[1], $changes);
            $this->checkResult([...$current, ...$values]);
            // A decision of a person, like a manual correction: the importer will not undo it.
            $locked = $event->event_source_id !== null ? array_values(array_unique([...($event->locked_fields ?? []), ...array_intersect(array_keys($values), RegionalEvent::IMPORTED_FIELDS)])) : $event->locked_fields;
            $event->forceFill([...$values, 'locked_fields' => $locked, 'verified_at' => now(config('agenda.timezone'))->toDateString(), 'updated_by' => $editor->id])->save();
            RegionalEventChange::query()->create(['regional_event_id' => $event->id, 'kind' => $submission->type === 'cancellation' ? 'public_cancellation' : 'public_correction', 'changes' => $changes, 'applied' => true, 'reviewed_at' => now(), 'reviewed_by' => $editor->id]);
            $this->close($submission, 'approved', $editor, $event->id, null, ['changes' => $changes]);
        });
    }

    /** The event is already in the agenda: the request points to it and changes nothing there. */
    public function link(EventSubmission $submission, User $editor, int $eventId): EventSubmission
    {
        return $this->once($submission, function (EventSubmission $submission) use ($editor, $eventId): void {
            abort_unless($submission->type === 'event', 422);
            if (! RegionalEvent::query()->whereKey($eventId)->where('status', '!=', 'rejected')->exists()) {
                throw ValidationException::withMessages(['event_id' => 'Escolha um evento que exista na agenda.']);
            }
            $this->close($submission, 'linked', $editor, $eventId, null, ['event_id' => $eventId]);
        });
    }

    public function reject(EventSubmission $submission, User $editor, string $note): EventSubmission
    {
        return $this->once($submission, fn (EventSubmission $submission) => $this->close($submission, 'rejected', $editor, $submission->regional_event_id, $note));
    }

    /** Changes whenever a public field or the situation of the event changes. */
    public static function version(RegionalEvent $event): string
    {
        return hash('sha256', (string) json_encode([SubmitEvent::snapshot($event), $event->status]));
    }

    /**
     * The event as it would be: some of the fields of a correction may not make sense without the others.
     *
     * @param  array<string, mixed>  $result
     */
    private function checkResult(array $result): void
    {
        if (blank($result['name']) || blank($result['starts_on'])) {
            throw ValidationException::withMessages(['fields' => 'O evento ficaria sem nome ou sem data.']);
        }
        $end = $result['ends_on'] ?? $result['starts_on'];
        if ($end < $result['starts_on'] || ($end === $result['starts_on'] && $result['ends_at_time'] !== null && $result['starts_at_time'] !== null && $result['ends_at_time'] <= $result['starts_at_time'])) {
            throw ValidationException::withMessages(['fields' => 'Com estes campos, o evento terminaria antes de começar. Aplique também as outras datas ou horários.']);
        }
    }

    /**
     * @param  list<string>  $fields
     * @return array<string, mixed>
     */
    private static function chosen(EventSubmission $submission, array $fields): array
    {
        // The municipality is one thing in three columns.
        if (in_array('municipality', $fields, true)) {
            $fields = [...$fields, 'municipality_code', 'state'];
        }

        return array_intersect_key($submission->proposed, array_flip($fields));
    }

    /** @param Closure(EventSubmission): void $decision */
    private function once(EventSubmission $submission, Closure $decision): EventSubmission
    {
        return Cache::lock('agenda-decisao', 30)->block(10, fn (): EventSubmission => DB::transaction(function () use ($submission, $decision): EventSubmission {
            $fresh = EventSubmission::query()->whereKey($submission->id)->lockForUpdate()->firstOrFail();
            if ($fresh->state === 'review') {
                $decision($fresh);
            }

            return $fresh;
        }));
    }

    /** @param array<string, mixed>|null $details */
    private function close(EventSubmission $submission, string $state, User $editor, ?int $eventId, ?string $note, ?array $details = null): void
    {
        $image = $submission->image_path;
        $submission->forceFill(['state' => $state, 'regional_event_id' => $eventId, 'decision_note' => $note, 'decided_by' => $editor->id, 'decided_at' => now(), 'image_path' => null])->save();
        $submission->record($state, $editor->id, $details);
        DB::afterCommit(fn () => EventImage::delete($image));
        $this->tell($submission);
    }

    /**
     * Schedules the message about the decision: kept in the same transaction, queued only after it. The unique
     * key (request and decision) allows one. A queue that is down does not undo the decision: the notice stays
     * pending, and agenda:avisos queues it again.
     */
    private function tell(EventSubmission $submission): void
    {
        if ($submission->confirmed_at === null || $submission->contact_email === null) {
            return;
        }
        $notice = EventSubmissionNotice::query()->firstOrCreate(['event_submission_id' => $submission->id, 'decision' => $submission->state]);
        if (! $notice->wasRecentlyCreated) {
            return;
        }
        DB::afterCommit(function () use ($notice): void {
            try {
                SendSubmissionDecision::dispatch($notice->id);
            } catch (Throwable $exception) {
                Log::warning('Event submission decision not queued.', ['event_submission_notice_id' => $notice->id, 'exception' => $exception::class]);
            }
        });
    }

    private function slug(string $name, string $date): string
    {
        $base = Str::limit(Str::slug($name), 150, '') ?: 'evento';
        $slug = $base;
        for ($suffix = 1; RegionalEvent::query()->where('slug', $slug)->exists(); $suffix++) {
            $slug = $base.'-'.substr($date, 0, 4).($suffix > 1 ? '-'.$suffix : '');
        }

        return $slug;
    }
}
