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
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Throwable;

/**
 * Reads one source and reconciles what it says with the agenda (DESG-22).
 *
 * - one run per source at a time (lock) and a minimum interval per domain;
 * - idempotent: the same feed twice changes nothing; events are matched by source + external id, or by
 *   name, date and municipality when the source has no id;
 * - never deletes: a failing source or an event missing from the feed leaves the agenda as it was;
 * - a field corrected by a person is never overwritten; the difference is recorded for review;
 * - possible duplicates across sources go to review, never merged automatically;
 * - nothing is published without review unless the source publishes automatically (off by default);
 * - a dry run does all of it inside a transaction that is rolled back, and keeps only the run record.
 */
class ImportEventSource
{
    private const DUPLICATE_SIMILARITY = 80.0;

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
                $this->succeeded($source, $result->etag, $result->lastModified, $dryRun);

                return $this->finish($import, 'success', error: null, note: 'A fonte não mudou desde a última leitura (304).');
            }
            if ($result->contentType !== '' && ! in_array($result->contentType, $adapter->contentTypes(), true)) {
                throw new FetchFailed("Tipo de conteúdo inesperado: {$result->contentType}.");
            }
            $events = array_slice($adapter->parse($result->body, $result->finalUrl), 0, (int) config('agenda.max_events_per_import'));
            $import->found = count($events);

            $issues = [];
            DB::beginTransaction();
            try {
                foreach ($events as $event) {
                    // Each item in its own savepoint: one bad item is counted and skipped, the others go on.
                    try {
                        DB::transaction(fn () => $this->reconcile($source, $import, $event, $issues));
                    } catch (Throwable $exception) {
                        $import->invalid++;
                        $issues[] = ['title' => mb_substr(EventNormalizer::clean($event->title), 0, 120), 'problem' => 'Item com dados inválidos; não importado.'];
                        report($exception);
                    }
                }
                $dryRun ? DB::rollBack() : DB::commit();
            } catch (Throwable $exception) {
                DB::rollBack();
                throw $exception;
            }
            $import->issues = array_slice($issues, 0, 50);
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

    /** @param list<array{title: string, problem: string}> $issues */
    private function reconcile(EventSource $source, EventImport $import, ExternalEvent $event, array &$issues): void
    {
        $normalized = $this->normalizer->normalize($event, $source);
        $data = $normalized['data'];
        if ($normalized['skip'] !== null || $data['starts_on'] === null) {
            $import->invalid++;
            $issues[] = ['title' => mb_substr($event->title, 0, 120), 'problem' => $normalized['skip'] ?? 'Sem data de início.'];

            return;
        }
        $fingerprint = EventNormalizer::fingerprint($data['name'], $data['starts_on'], $data['municipality_code'], $data['municipality']);
        $existing = RegionalEvent::query()->where('event_source_id', $source->id)
            ->where(fn ($query) => $event->externalId !== null ? $query->where('external_id', $event->externalId) : $query->where('fingerprint', $fingerprint))
            ->lockForUpdate()->first();

        if ($existing === null) {
            $this->create($source, $import, $event, $data, $fingerprint, $normalized['problems'], $issues);

            return;
        }

        $before = $existing->imported_data ?? [];
        $locked = $existing->locked_fields ?? [];
        $differences = [];
        foreach (RegionalEvent::IMPORTED_FIELDS as $field) {
            $old = $before[$field] ?? null;
            $new = $data[$field] ?? null;
            if ((string) $old !== (string) $new) {
                $differences[$field] = [$old, $new];
            }
        }
        $existing->forceFill(['last_checked_at' => now(), 'last_seen_at' => now(), 'fingerprint' => $fingerprint]);
        if ($differences === []) {
            $existing->save();
            $import->unchanged++;

            return;
        }

        // On a published event the source changes nothing by itself (a compromised or sold domain could rewrite
        // approved events): the difference waits in "Alterações detectadas" unless the source publishes on its own.
        $applied = $existing->status === 'published' && ! $source->publishesAutomatically() ? [] : array_diff_key($differences, array_flip($locked));
        foreach ($applied as $field => [, $new]) {
            $existing->setAttribute($field, $new);
        }
        $kind = 'updated';
        if (($differences['event_status'][1] ?? null) === 'cancelled') {
            $kind = 'cancelled';
            $import->cancelled++;
        } elseif (isset($differences['starts_on'])) {
            $kind = 'rescheduled';
            $import->rescheduled++;
            if (isset($applied['starts_on']) && $existing->event_status === 'scheduled') {
                $existing->event_status = 'rescheduled';
            }
        } else {
            $import->updated++;
        }
        $existing->imported_data = $data;
        $existing->verified_at = now()->toDateString();
        $existing->save();
        RegionalEventChange::query()->create([
            'regional_event_id' => $existing->id, 'event_import_id' => $import->id, 'kind' => $kind,
            'changes' => $differences, 'applied' => count($applied) === count($differences),
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  list<string>  $problems
     * @param  list<array{title: string, problem: string}>  $issues
     */
    private function create(EventSource $source, EventImport $import, ExternalEvent $event, array $data, string $fingerprint, array $problems, array &$issues): void
    {
        $duplicate = $this->possibleDuplicate($source, $data);
        $complete = $problems === [] && $duplicate === null;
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
            'external_id' => $event->externalId,
            'fingerprint' => $fingerprint,
            'last_checked_at' => now(),
            'last_seen_at' => now(),
            'duplicate_of_id' => $duplicate?->id,
            'duplicate_status' => $duplicate ? 'suspected' : null,
            'imported_data' => $data,
            'locked_fields' => [],
        ])->save();
        RegionalEventChange::query()->create(['regional_event_id' => $model->id, 'event_import_id' => $import->id, 'kind' => 'created', 'changes' => ['problems' => $problems], 'applied' => true]);
        $import->created++;
        if ($duplicate) {
            $import->duplicates++;
        }
        foreach ($problems as $problem) {
            $issues[] = ['title' => mb_substr($data['name'], 0, 120), 'problem' => $problem];
        }
    }

    /**
     * Same municipality, overlapping dates and a similar name, from another source or typed by a person.
     *
     * @param  array<string, mixed>  $data
     */
    private function possibleDuplicate(EventSource $source, array $data): ?RegionalEvent
    {
        $start = $data['starts_on'];
        $end = $data['ends_on'] ?? $start;
        $candidates = RegionalEvent::query()
            ->where(fn ($query) => $query->whereNull('event_source_id')->orWhere('event_source_id', '!=', $source->id))
            ->whereNotIn('status', ['rejected'])
            ->where(fn ($query) => $data['municipality_code'] !== null ? $query->where('municipality_code', $data['municipality_code'])->orWhere('municipality', $data['municipality']) : $query->where('municipality', $data['municipality']))
            ->whereDate('starts_on', '<=', $end)->whereRaw('COALESCE(ends_on, starts_on) >= ?', [$start])
            ->limit(20)->get(['id', 'name', 'organizer']);
        $name = EventNormalizer::comparable($data['name']);
        foreach ($candidates as $candidate) {
            similar_text($name, EventNormalizer::comparable((string) $candidate->name), $percent);
            if ($percent >= self::DUPLICATE_SIMILARITY) {
                return $candidate;
            }
        }

        return null;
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

    private function succeeded(EventSource $source, ?string $etag, ?string $lastModified, bool $dryRun): void
    {
        $values = ['last_run_at' => now(), 'consecutive_failures' => 0, 'last_error' => null];
        if (! $dryRun) {
            $values += ['last_success_at' => now(), 'next_run_at' => now()->addMinutes(max(15, $source->frequency_minutes)), 'etag' => $etag, 'last_modified' => $lastModified];
        }
        $source->forceFill($values)->save();
    }

    private function failed(EventSource $source, string $message, bool $dryRun): void
    {
        if ($dryRun) {
            $source->forceFill(['last_run_at' => now()])->save();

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
