<?php

namespace App\Actions\Agenda;

use App\Models\EventImport;
use App\Models\EventSource;
use App\Models\RegionalEvent;
use App\Models\RegionalEventChange;
use App\Services\Agenda\Adapters\CsvAdapter;
use App\Services\Agenda\Adapters\IcsAdapter;
use App\Services\Agenda\Adapters\JsonLdAdapter;
use App\Services\Agenda\Adapters\RssAdapter;
use App\Services\Agenda\Adapters\SourceAdapter;
use App\Services\Agenda\EventNormalizer;
use App\Services\Agenda\ExternalEvent;
use App\Services\Agenda\FetchFailed;
use App\Services\Agenda\SafeFetcher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Reads one source and reconciles what it says with the agenda (DESG-22, DESG-22.1).
 *
 * The work has two parts. plan() decides, item by item and only reading the database, what would happen:
 * create, update, unchanged or skip (with the reason). A dry run stops there and writes nothing but its
 * own record. A real run applies exactly those decisions, so both agree for the same bytes, clock and data.
 *
 * - one run per source at a time (lock) and a minimum interval per domain;
 * - idempotent: the same feed twice creates nothing; items are matched by source + external id, or by
 *   name, date and municipality; the same item twice in one file is applied once;
 * - never deletes, cancels or unpublishes: a failing source, or an event missing from the feed, only
 *   leaves a mark for the editor (after two complete reads in a row without it);
 * - a field corrected by a person is never overwritten; on a published event the source changes nothing
 *   by itself; possible duplicates go to review; nothing is published without review unless allowed.
 */
class ImportEventSource
{
    private const DUPLICATE_SIMILARITY = 80.0;

    /** A future event absent from this many complete reads in a row is shown to the editor. */
    public const ABSENT_READS_ALERT = 2;

    public function __construct(private readonly SafeFetcher $fetcher, private readonly EventNormalizer $normalizer) {}

    /** @param array<string, mixed> $settings */
    public static function adapter(string $name, array $settings = []): SourceAdapter
    {
        return match ($name) {
            'ics' => new IcsAdapter, 'jsonld' => new JsonLdAdapter, 'rss' => new RssAdapter, 'csv' => new CsvAdapter($settings),
            default => throw new FetchFailed("Tipo de fonte desconhecido: {$name}."),
        };
    }

    /** @throws FetchFailed only when the failure is transient and the caller should try again later */
    public function run(EventSource $source, string $trigger = 'manual', bool $dryRun = false): EventImport
    {
        $import = EventImport::query()->create(['event_source_id' => $source->id, 'trigger' => $trigger, 'dry_run' => $dryRun, 'status' => 'running', 'started_at' => now(), ...array_fill_keys(EventImport::COUNTERS, 0)]);
        $lock = Cache::lock('agenda-source:'.$source->id, 600);
        if (! $lock->get()) {
            return $this->finish($import, 'skipped', error: 'Outra importação desta fonte está em andamento.');
        }

        try {
            $host = (string) parse_url($source->url, PHP_URL_HOST);
            $key = 'agenda-host:'.$host;
            if (RateLimiter::tooManyAttempts($key, 1)) {
                throw new FetchFailed('Aguardando o intervalo mínimo entre pedidos a '.$host.'.', transient: true);
            }
            RateLimiter::hit($key, (int) config('agenda.host_interval_seconds'));

            $adapter = self::adapter($source->adapter, $source->settings ?? []);
            $result = $this->fetcher->fetch($source->url, $source->timeout_seconds, $dryRun ? [] : ['etag' => $source->etag, 'last_modified' => $source->last_modified]);
            $import->forceFill(['http_status' => $result->status, 'bytes' => strlen($result->body)]);
            if ($result->notModified()) {
                if (! $dryRun) {
                    $this->repeatLastRead($source, $import);
                }
                $this->succeeded($source, $result->etag, $result->lastModified, $dryRun);

                return $this->finish($import, 'success', note: 'A fonte não mudou desde a última leitura (304).');
            }
            if ($result->contentType !== '' && ! in_array($result->contentType, $adapter->contentTypes(), true)) {
                throw new FetchFailed("Tipo de conteúdo inesperado: {$result->contentType}.");
            }
            $this->keepPayload($import, $result->body);
            $this->process($source, $import, $adapter, $result->body, $result->finalUrl, $dryRun);
            $this->succeeded($source, $result->etag, $result->lastModified, $dryRun);

            return $this->finish($import, 'success');
        } catch (FetchFailed $failure) {
            $this->failed($source, $failure->getMessage(), $dryRun);
            $this->finish($import, 'failed', error: $failure->getMessage());
            if ($failure->transient) {
                throw $failure;
            }

            return $import;
        } catch (Throwable $exception) {
            report($exception);
            $this->failed($source, 'Erro inesperado ao ler a fonte.', $dryRun);

            return $this->finish($import, 'failed', error: 'Erro inesperado ao ler a fonte: '.mb_substr(class_basename($exception).' '.$exception->getMessage(), 0, 300));
        } finally {
            $lock->release();
        }
    }

    /**
     * Parses, plans and (unless dry) applies the bytes of one read. Also used to replay saved bytes.
     */
    public function process(EventSource $source, EventImport $import, SourceAdapter $adapter, string $body, string $baseUrl, bool $dryRun): void
    {
        $max = (int) config('agenda.max_events_per_import');
        $parsed = $adapter->parse($body, $baseUrl);
        $truncated = count($parsed) > $max;
        $events = array_slice($parsed, 0, $max);
        $import->found = count($events);
        $plan = $this->plan($source, $events);

        $issues = [];
        foreach ($plan as $decision) {
            match ($decision['action']) {
                'create' => $import->created++,
                'unchanged' => $import->unchanged++,
                'update' => match ($decision['kind']) {
                    'cancelled' => $import->cancelled++, 'rescheduled' => $import->rescheduled++, default => $import->updated++,
                },
                default => $import->invalid++,
            };
            if ($decision['duplicate_of'] !== null) {
                $import->duplicates++;
            }
            foreach ($decision['problems'] as $problem) {
                $issues[] = ['title' => $decision['title'], 'problem' => $problem];
            }
            if ($decision['action'] === 'skip') {
                $issues[] = ['title' => $decision['title'], 'problem' => (string) $decision['reason']];
            }
        }
        // Absences can be judged only when the source lists its whole calendar and this read brought all of it.
        $lists = $adapter->listsEverything() && ($source->settings['complete_listing'] ?? true) !== false;
        $complete = $lists ? (! $truncated && $events !== []) : null;
        $season = $source->season();
        $previous = $this->lastRead($source, $import);
        if ($complete === true && $previous?->season === $season && $previous->found >= 4 && count($events) * 2 < $previous->found) {
            $complete = false;
            $issues[] = ['title' => '', 'problem' => 'A leitura trouxe menos da metade dos '.$previous->found.' itens da anterior: revise a fonte. Ela não conta para apontar ausências.'];
        }
        $import->forceFill([
            'complete' => $complete,
            'season' => $season,
            'stats' => [...$adapter->stats(), 'truncated' => $truncated ? 1 : 0],
            'decisions' => array_map(fn (array $decision) => array_intersect_key($decision, array_flip(['line', 'key', 'title', 'raw_date', 'action', 'kind', 'reason', 'existing_id', 'duplicate_of'])), $plan),
            'issues' => array_slice($issues, 0, 400),
        ]);
        if ($dryRun) {
            return;
        }

        DB::transaction(function () use ($source, $import, $plan, $events, $complete, $adapter): void {
            foreach ($plan as $decision) {
                // Each item in its own savepoint: one bad item is counted and skipped, the others go on.
                try {
                    DB::transaction(fn () => $this->apply($source, $import, $decision));
                } catch (Throwable $exception) {
                    // It was counted by what the plan expected: count it as what it turned out to be.
                    $counter = match ($decision['action']) {
                        'create' => 'created', 'unchanged' => 'unchanged',
                        default => in_array($decision['kind'], ['cancelled', 'rescheduled'], true) ? $decision['kind'] : 'updated',
                    };
                    $import->setAttribute($counter, $import->getAttribute($counter) - 1);
                    $import->invalid++;
                    $import->issues = [...($import->issues ?? []), ['title' => $decision['title'], 'problem' => 'Item com dados inválidos; não importado.']];
                    report($exception);
                }
            }
            if ($complete === true) {
                $this->trackAbsences($source, $import, $events, $adapter->excludedIds());
            }
        });
    }

    /**
     * What would happen to each item, only reading the database. The same for the same bytes, clock and data.
     *
     * @param  list<ExternalEvent>  $events
     * @return list<array<string, mixed>>
     */
    public function plan(EventSource $source, array $events): array
    {
        $plan = [];
        $seen = [];
        foreach ($events as $index => $event) {
            $normalized = $this->normalizer->normalize($event, $source);
            $data = $normalized['data'];
            $fingerprint = EventNormalizer::fingerprint($data['name'], $data['starts_on'], $data['municipality_code'], $data['municipality']);
            $key = $event->externalId ?? 'fp:'.$fingerprint;
            $base = ['index' => $index, 'line' => $event->line, 'key' => $key, 'title' => mb_substr((string) $data['name'], 0, 120), 'raw_date' => $event->rawDate, 'kind' => null, 'reason' => null, 'existing_id' => null, 'duplicate_of' => null, 'problems' => [], 'data' => null, 'fingerprint' => $fingerprint, 'differences' => []];

            if (isset($seen[$key])) {
                $plan[] = [...$base, 'action' => 'skip', 'reason' => 'Repetido no mesmo arquivo (igual à linha '.$seen[$key].').'];

                continue;
            }
            $seen[$key] = $event->line ?? $index + 1;
            if ($normalized['skip'] !== null || $data['starts_on'] === null) {
                $plan[] = [...$base, 'action' => 'skip', 'reason' => $normalized['skip'] ?? 'Sem data de início.'];

                continue;
            }

            $existing = RegionalEvent::query()->where('event_source_id', $source->id)
                ->where(fn ($query) => $event->externalId !== null ? $query->where('external_id', $event->externalId) : $query->where('fingerprint', $fingerprint))
                ->first(['id', 'imported_data']);
            if ($existing === null) {
                $plan[] = [...$base, 'action' => 'create', 'data' => $data, 'problems' => $normalized['problems'], 'duplicate_of' => $this->possibleDuplicate($source, $data)?->id];

                continue;
            }

            $before = $existing->imported_data ?? [];
            $differences = [];
            foreach (RegionalEvent::IMPORTED_FIELDS as $field) {
                if ((string) ($before[$field] ?? null) !== (string) ($data[$field] ?? null)) {
                    $differences[$field] = [$before[$field] ?? null, $data[$field] ?? null];
                }
            }
            $kind = null;
            if ($differences !== []) {
                $kind = ($differences['event_status'][1] ?? null) === 'cancelled' ? 'cancelled' : (isset($differences['starts_on']) ? 'rescheduled' : 'updated');
            }
            $plan[] = [...$base, 'action' => $differences === [] ? 'unchanged' : 'update', 'kind' => $kind, 'existing_id' => (int) $existing->id, 'data' => $data, 'differences' => $differences];
        }

        return $plan;
    }

    /** @param array<string, mixed> $decision */
    private function apply(EventSource $source, EventImport $import, array $decision): void
    {
        if ($decision['action'] === 'skip') {
            return;
        }
        $data = $decision['data'];
        if ($decision['action'] === 'create') {
            $complete = $decision['problems'] === [] && $decision['duplicate_of'] === null;
            $model = new RegionalEvent;
            $model->forceFill([
                ...$data,
                'slug' => $this->slug($data['name'], $data['starts_on']),
                'source_name' => $source->name,
                // Only an http(s) address checked by the normalizer; otherwise the page of the source.
                'source_url' => $data['additional_url'] ?? $source->homepage_url ?? $source->url,
                'verified_at' => now()->toDateString(),
                'status' => $complete && $source->publishesAutomatically() ? 'published' : 'review',
                'is_featured' => false,
                'event_source_id' => $source->id,
                'external_id' => str_starts_with($decision['key'], 'fp:') ? null : $decision['key'],
                'fingerprint' => $decision['fingerprint'],
                'source_season' => $source->season(),
                'last_checked_at' => now(),
                'last_seen_at' => now(),
                'duplicate_of_id' => $decision['duplicate_of'],
                'duplicate_status' => $decision['duplicate_of'] !== null ? 'suspected' : null,
                'imported_data' => $data,
                'locked_fields' => [],
            ])->save();
            RegionalEventChange::query()->create(['regional_event_id' => $model->id, 'event_import_id' => $import->id, 'kind' => 'created', 'changes' => ['problems' => $decision['problems']], 'applied' => true]);

            return;
        }

        $existing = RegionalEvent::query()->whereKey((int) $decision['existing_id'])->lockForUpdate()->firstOrFail();
        $existing->forceFill(['last_checked_at' => now(), 'last_seen_at' => now(), 'fingerprint' => $decision['fingerprint'], 'source_season' => $source->season()]);
        if ($decision['action'] === 'unchanged') {
            $existing->save();

            return;
        }
        $differences = $decision['differences'];
        $locked = $existing->locked_fields ?? [];
        // On a published event the source changes nothing by itself (a compromised or sold domain could rewrite
        // approved events): the difference waits in "Alterações detectadas" unless the source publishes on its own.
        $applied = $existing->status === 'published' && ! $source->publishesAutomatically() ? [] : array_diff_key($differences, array_flip($locked));
        foreach ($applied as $field => [, $new]) {
            $existing->setAttribute($field, $new);
        }
        if ($decision['kind'] === 'rescheduled' && isset($applied['starts_on']) && $existing->event_status === 'scheduled') {
            $existing->event_status = 'rescheduled';
        }
        $existing->imported_data = $data;
        $existing->verified_at = now()->toDateString();
        $existing->save();
        RegionalEventChange::query()->create([
            'regional_event_id' => $existing->id, 'event_import_id' => $import->id, 'kind' => $decision['kind'],
            'changes' => $differences, 'applied' => count($applied) === count($differences),
        ]);
    }

    /**
     * Future events of this source that a complete read did not bring. The comparison uses every item the
     * source listed, before any editorial filter (ended, without date, repeated). Two complete reads in a row
     * without an event raise one alert for the editor; when it comes back, the alert is resolved. Nothing
     * else happens: an event is never cancelled, unpublished or deleted for being absent.
     *
     * @param  list<ExternalEvent>  $events
     * @param  list<string>  $excludedIds
     */
    private function trackAbsences(EventSource $source, EventImport $import, array $events, array $excludedIds): void
    {
        $present = array_fill_keys($excludedIds, true);
        foreach ($events as $event) {
            $data = $this->normalizer->normalize($event, $source)['data'];
            $present[$event->externalId ?? 'fp:'.EventNormalizer::fingerprint($data['name'], $data['starts_on'], $data['municipality_code'], $data['municipality'])] = true;
        }
        foreach ($this->watched($source)->lockForUpdate()->get(['id', 'external_id', 'fingerprint', 'absent_reads', 'absent_since']) as $event) {
            $key = $event->external_id ?? 'fp:'.$event->fingerprint;
            $open = RegionalEventChange::query()->where('regional_event_id', $event->id)->where('kind', 'missing')->whereNull('resolved_at')->first();
            if (isset($present[$key])) {
                if ($event->absent_reads > 0) {
                    $event->forceFill(['absent_reads' => 0, 'absent_since' => null])->save();
                }
                if ($open !== null) {
                    $open->forceFill(['resolved_at' => now()])->save();
                    RegionalEventChange::query()->create(['regional_event_id' => $event->id, 'event_import_id' => $import->id, 'kind' => 'reappeared', 'changes' => ['missing_since' => $open->created_at?->toIso8601String()], 'applied' => true]);
                }

                continue;
            }
            $this->countAbsence($event, $import, $open !== null);
        }
    }

    /**
     * The source answered "nothing changed" (304): the calendar is the one of the last read, so what was
     * absent there is absent again. Only when that read was complete and of the same season.
     */
    private function repeatLastRead(EventSource $source, EventImport $import): void
    {
        $previous = $this->lastRead($source, $import);
        if ($previous?->complete !== true || $previous->season !== $source->season()) {
            return;
        }
        $import->forceFill(['complete' => true, 'season' => $previous->season]);
        DB::transaction(function () use ($source, $import): void {
            foreach ($this->watched($source)->where('absent_reads', '>', 0)->lockForUpdate()->get(['id', 'absent_reads', 'absent_since']) as $event) {
                $this->countAbsence($event, $import, RegionalEventChange::query()->where('regional_event_id', $event->id)->where('kind', 'missing')->whereNull('resolved_at')->exists());
            }
        });
    }

    private function countAbsence(RegionalEvent $event, EventImport $import, bool $alerted): void
    {
        $reads = $event->absent_reads + 1;
        $event->forceFill(['absent_reads' => $reads, 'absent_since' => $event->absent_since ?? now()])->save();
        if ($reads >= self::ABSENT_READS_ALERT && ! $alerted) {
            RegionalEventChange::query()->create(['regional_event_id' => $event->id, 'event_import_id' => $import->id, 'kind' => 'missing', 'changes' => ['absent_reads' => $reads], 'applied' => true]);
        }
    }

    /** @return Builder<RegionalEvent> future events of this source and season still in the agenda or in review */
    private function watched(EventSource $source): Builder
    {
        return RegionalEvent::query()->where('event_source_id', $source->id)->where('source_season', $source->season())->where('status', '!=', 'rejected')
            ->whereRaw('COALESCE(ends_on, starts_on) >= ?', [now(config('agenda.timezone'))->toDateString()]);
    }

    /** The last real read that brought content, before this one. */
    private function lastRead(EventSource $source, EventImport $import): ?EventImport
    {
        return EventImport::query()->where('event_source_id', $source->id)->where('id', '<', $import->id)->where('dry_run', false)->where('status', 'success')
            ->whereNotNull('season')->where('found', '>', 0)->latest('id')->first(['id', 'found', 'complete', 'season']);
    }

    /**
     * Same municipality, overlapping dates and a similar name, from another source, typed by a person or
     * sent by the public.
     *
     * @param  array<string, mixed>  $data
     */
    public function possibleDuplicate(?EventSource $source, array $data, ?int $ignoreId = null): ?RegionalEvent
    {
        $start = $data['starts_on'];
        $end = $data['ends_on'] ?? $start;
        $candidates = RegionalEvent::query()
            ->when($source !== null, fn ($query) => $query->where(fn ($query) => $query->whereNull('event_source_id')->orWhere('event_source_id', '!=', $source?->id)))
            ->when($ignoreId !== null, fn ($query) => $query->whereKeyNot($ignoreId))
            ->whereNotIn('status', ['rejected'])
            ->where(fn ($query) => $data['municipality_code'] !== null ? $query->where('municipality_code', $data['municipality_code'])->orWhere('municipality', $data['municipality']) : $query->where('municipality', $data['municipality']))
            ->whereDate('starts_on', '<=', $end)->whereRaw('COALESCE(ends_on, starts_on) >= ?', [$start])
            ->orderBy('id')->limit(20)->get(['id', 'name', 'organizer']);
        $name = EventNormalizer::comparable((string) $data['name']);
        foreach ($candidates as $candidate) {
            similar_text($name, EventNormalizer::comparable((string) $candidate->name), $percent);
            if ($percent >= self::DUPLICATE_SIMILARITY) {
                return $candidate;
            }
        }

        return null;
    }

    /** The bytes of each read stay in private storage with their SHA-256, to replay a read (kept 30 days). */
    private function keepPayload(EventImport $import, string $body): void
    {
        $path = 'agenda/leituras/'.$import->id.'.bin';
        Storage::disk('local')->put($path, $body);
        $import->forceFill(['payload_sha256' => hash('sha256', $body), 'payload_path' => $path]);
    }

    private function slug(string $name, string $date): string
    {
        $base = Str::limit(Str::slug($name), 150, '') ?: 'evento';
        $slug = $base;
        if (RegionalEvent::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.substr($date, 0, 4);
        }
        for ($suffix = 2; RegionalEvent::query()->where('slug', $slug)->exists(); $suffix++) {
            $slug = $base.'-'.substr($date, 0, 4).'-'.$suffix;
        }

        return $slug;
    }

    /** A dry run reads and compares only: the source record is not touched. */
    private function succeeded(EventSource $source, ?string $etag, ?string $lastModified, bool $dryRun): void
    {
        if ($dryRun) {
            return;
        }
        $source->forceFill(['last_run_at' => now(), 'consecutive_failures' => 0, 'last_error' => null, 'last_success_at' => now(),
            'next_run_at' => now()->addMinutes(max(15, $source->frequency_minutes)), 'etag' => $etag, 'last_modified' => $lastModified])->save();
    }

    private function failed(EventSource $source, string $message, bool $dryRun): void
    {
        if ($dryRun) {
            return;
        }
        $failures = $source->consecutive_failures + 1;
        // Each failure in a row waits longer before the next try, up to eight times the usual frequency.
        $source->forceFill([
            'last_run_at' => now(), 'consecutive_failures' => $failures, 'last_error' => mb_substr($message, 0, 500),
            'next_run_at' => now()->addMinutes(max(15, $source->frequency_minutes) * min(8, 2 ** ($failures - 1))),
        ])->save();
    }

    private function finish(EventImport $import, string $status, ?string $error = null, ?string $note = null): EventImport
    {
        $issues = $import->issues ?? [];
        if ($note !== null) {
            $issues[] = ['title' => '', 'problem' => $note];
        }
        $import->forceFill(['status' => $status, 'finished_at' => now(), 'error' => $error !== null ? mb_substr($error, 0, 500) : null, 'issues' => $issues ?: null])->save();

        return $import;
    }
}
