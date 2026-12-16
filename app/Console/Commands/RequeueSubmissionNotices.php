<?php

namespace App\Console\Commands;

use App\Jobs\SendSubmissionDecision;
use App\Models\EventSubmissionNotice;
use Illuminate\Console\Command;

/**
 * The messages about decisions that did not leave. By itself it only queues again what the queue lost; what
 * failed for good, or may have left already, goes out again only when a person asks.
 */
class RequeueSubmissionNotices extends Command
{
    /** Longer than all the attempts of a job together: before it, the queue may still be working on the notice. */
    private const LOST_AFTER_HOURS = 2;

    protected $signature = 'agenda:avisos
        {--falhos : Tenta de novo os avisos que esgotaram as tentativas}
        {--incertos : Reenvia também os interrompidos no meio do envio (a pessoa pode receber duas vezes)}';

    protected $description = 'Recoloca na fila os avisos de decisão perdidos e mostra a situação de todos';

    public function handle(): int
    {
        EventSubmissionNotice::query()->where('state', 'sending')->where('claimed_at', '<', now()->subMinutes(10))->update(['state' => 'uncertain', 'updated_at' => now()]);

        $again = array_keys(array_filter(['failed' => (bool) $this->option('falhos'), 'uncertain' => (bool) $this->option('incertos')]));
        $ids = EventSubmissionNotice::query()->where(fn ($query) => $query->where('state', 'pending')->where('updated_at', '<', now()->subHours(self::LOST_AFTER_HOURS)))
            ->when($again !== [], fn ($query) => $query->orWhereIn('state', $again))->orderBy('id')->limit(500)->pluck('id');
        $queued = 0;
        foreach ($ids as $id) {
            // Checked again while it changes: the job may have just sent it.
            $changed = EventSubmissionNotice::query()->whereKey($id)->whereIn('state', ['pending', ...$again])->update(['state' => 'pending', 'updated_at' => now()]);
            if ($changed === 1) {
                SendSubmissionDecision::dispatch((int) $id);
                $queued++;
            }
        }
        $this->info("{$queued} aviso(s) recolocado(s) na fila.");
        $counts = EventSubmissionNotice::query()->toBase()->selectRaw('state, count(*) as total')->groupBy('state')->pluck('total', 'state');
        $this->table(['Situação', 'Avisos'], $counts->map(fn ($total, $state) => [EventSubmissionNotice::STATES[$state] ?? $state, $total])->values()->all());

        return self::SUCCESS;
    }
}
