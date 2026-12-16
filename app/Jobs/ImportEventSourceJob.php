<?php

namespace App\Jobs;

use App\Actions\Agenda\ImportEventSource;
use App\Models\EventSource;
use App\Services\Agenda\FetchFailed;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\WithoutOverlapping;
use Illuminate\Queue\SerializesModels;

/** One source, in the queue. A source that fails waits and is tried again; it never stops the others. */
class ImportEventSourceJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $timeout = 120;

    public function __construct(public readonly int $sourceId, public readonly string $trigger = 'schedule', public readonly bool $dryRun = false) {}

    /** @return list<int> seconds before the second and the third try */
    public function backoff(): array
    {
        return [120, 600];
    }

    /** @return list<object> */
    public function middleware(): array
    {
        return [(new WithoutOverlapping('agenda-source-'.$this->sourceId))->expireAfter(600)->dontRelease()];
    }

    public function handle(ImportEventSource $import): void
    {
        $source = EventSource::query()->find($this->sourceId);
        if ($source === null || (! $source->active && $this->trigger === 'schedule')) {
            return;
        }
        try {
            $import->run($source, $this->trigger, $this->dryRun);
        } catch (FetchFailed $failure) {
            // Transient (timeout, 429, 5xx, interval per domain): try again later, up to $tries.
            if ($this->attempts() < $this->tries) {
                $this->release($this->backoff()[$this->attempts() - 1] ?? 600);
            }
        }
    }
}
