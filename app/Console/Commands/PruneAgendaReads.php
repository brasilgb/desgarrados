<?php

namespace App\Console\Commands;

use App\Models\EventImport;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/** Deletes the copies of agenda reads older than 30 days and the per-row decisions of old runs. */
class PruneAgendaReads extends Command
{
    protected $signature = 'agenda:limpar-leituras {--dias=30}';

    protected $description = 'Apaga as cópias das leituras da agenda com mais de 30 dias (o resumo de cada leitura fica)';

    public function handle(): int
    {
        $limit = now()->subDays(max(1, (int) $this->option('dias')));
        $count = 0;
        EventImport::query()->where('started_at', '<', $limit)->where(fn ($query) => $query->whereNotNull('payload_path')->orWhereNotNull('decisions'))
            ->chunkById(200, function ($imports) use (&$count): void {
                foreach ($imports as $import) {
                    if ($import->payload_path !== null) {
                        Storage::disk('local')->delete($import->payload_path);
                    }
                    $import->forceFill(['payload_path' => null, 'decisions' => null])->save();
                    $count++;
                }
            });
        $this->info("{$count} leitura(s) antiga(s) limpas.");

        return self::SUCCESS;
    }
}
