<?php

namespace App\Console\Commands;

use App\Actions\Agenda\ImportEventSource;
use App\Models\EventImport;
use App\Models\EventSource;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * Replays the exact bytes of a read (a file, or the copy kept from an earlier read) with the clock frozen,
 * and lists the decision of every row. Without --gravar nothing is written but the record of the replay.
 */
class ReplayAgendaRead extends Command
{
    protected $signature = 'agenda:reprocessar
        {fonte : Identificador (slug) da fonte, para usar as mesmas colunas e regras}
        {--arquivo= : Arquivo com os bytes a reler}
        {--leitura= : Número de uma leitura anterior, cuja cópia guardada será relida}
        {--data= : Congela o relógio nesta data e hora (fuso America/Sao_Paulo), por exemplo 2026-12-16T17:25}
        {--gravar : Aplica as decisões, como uma importação real}
        {--json= : Grava as decisões linha a linha neste arquivo JSON}';

    protected $description = 'Relê os mesmos bytes de uma fonte da agenda, com relógio congelado, e mostra a decisão de cada linha';

    public function handle(ImportEventSource $importer): int
    {
        $source = EventSource::query()->where('slug', $this->argument('fonte'))->first();
        $file = $this->option('arquivo');
        $read = $this->option('leitura');
        $body = match (true) {
            is_string($file) && $file !== '' => is_file($file) ? (string) file_get_contents($file) : null,
            is_string($read) && $read !== '' => ($path = EventImport::query()->find((int) $read)?->payload_path) !== null && Storage::disk('local')->exists($path) ? Storage::disk('local')->get($path) : null,
            default => null,
        };
        if ($source === null || $body === null) {
            $this->error($source === null ? 'Fonte não encontrada.' : 'Bytes não encontrados: informe --arquivo ou uma --leitura que ainda tenha cópia guardada.');

            return self::FAILURE;
        }
        $at = $this->option('data');
        if (is_string($at) && $at !== '') {
            Carbon::setTestNow(Carbon::parse($at, (string) config('agenda.timezone'))->utc());
        }
        $dry = ! $this->option('gravar');
        $import = EventImport::query()->create(['event_source_id' => $source->id, 'trigger' => 'replay', 'dry_run' => $dry, 'status' => 'running', 'started_at' => now(),
            'bytes' => strlen($body), 'payload_sha256' => hash('sha256', $body), ...array_fill_keys(EventImport::COUNTERS, 0)]);
        $importer->process($source, $import, ImportEventSource::adapter($source->adapter, $source->settings ?? []), $body, $source->url, $dry);
        $import->forceFill(['status' => 'success', 'finished_at' => now()])->save();

        $decisions = $import->decisions ?? [];
        $this->line('SHA-256 '.$import->payload_sha256.' · '.strlen($body).' bytes · relógio '.now(config('agenda.timezone'))->format('d/m/Y H:i').' · '.($dry ? 'simulação' : 'gravado'));
        $this->line('Arquivo: '.json_encode($import->stats, JSON_UNESCAPED_UNICODE));
        $reasons = [];
        foreach ($decisions as $decision) {
            $label = $decision['action'].($decision['reason'] ? ': '.preg_replace('/\(igual à linha \d+\)/', '(repetido)', $decision['reason']) : '');
            $reasons[$label] = ($reasons[$label] ?? 0) + 1;
        }
        arsort($reasons);
        $this->table(['Decisão', 'Itens'], array_map(fn ($label, $count) => [$label, $count], array_keys($reasons), $reasons));
        $json = $this->option('json');
        if (is_string($json) && $json !== '') {
            file_put_contents($json, json_encode(['sha256' => $import->payload_sha256, 'clock' => now()->toIso8601String(), 'dry_run' => $dry, 'stats' => $import->stats, 'decisions' => $decisions], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        }

        return self::SUCCESS;
    }
}
