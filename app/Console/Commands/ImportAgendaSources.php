<?php

namespace App\Console\Commands;

use App\Actions\Agenda\ImportEventSource;
use App\Jobs\ImportEventSourceJob;
use App\Models\EventSource;
use App\Services\Agenda\FetchFailed;
use Illuminate\Console\Command;

/** Imports events from the agenda sources, now or through the queue. */
class ImportAgendaSources extends Command
{
    protected $signature = 'agenda:importar
        {fonte? : Identificador (slug) de uma fonte; sem ele, todas as fontes ativas}
        {--dry-run : Lê e compara, mas não grava nenhum evento}
        {--devidas : Só coloca na fila as fontes ativas cuja próxima leitura já venceu (usado pelo agendador)}';

    protected $description = 'Importa eventos das fontes da Agenda Regional';

    public function handle(ImportEventSource $import): int
    {
        if ($this->option('devidas')) {
            $due = EventSource::query()->where('active', true)->where(fn ($query) => $query->whereNull('next_run_at')->orWhere('next_run_at', '<=', now()))->pluck('id');
            foreach ($due as $id) {
                ImportEventSourceJob::dispatch((int) $id, 'schedule');
            }
            $this->info(count($due).' fonte(s) na fila.');

            return self::SUCCESS;
        }

        $sources = EventSource::query()->when($this->argument('fonte'), fn ($query, $slug) => $query->where('slug', $slug), fn ($query) => $query->where('active', true))->orderBy('id')->get();
        if ($sources->isEmpty()) {
            $this->warn('Nenhuma fonte encontrada.');

            return self::FAILURE;
        }
        $rows = [];
        foreach ($sources as $source) {
            try {
                $run = $import->run($source, 'cli', (bool) $this->option('dry-run'));
            } catch (FetchFailed $failure) {
                $rows[] = [$source->slug, 'falha temporária', '', '', '', '', $failure->getMessage()];

                continue;
            }
            $rows[] = [$source->slug, $run->status.($run->dry_run ? ' (simulação)' : ''), $run->found, $run->created, $run->updated + $run->rescheduled + $run->cancelled, $run->duplicates, $run->error ?? ''];
        }
        $this->table(['Fonte', 'Resultado', 'Lidos', 'Novos', 'Alterados', 'Duplicidades', 'Erro'], $rows);

        return self::SUCCESS;
    }
}
