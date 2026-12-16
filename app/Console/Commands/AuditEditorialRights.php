<?php

namespace App\Console\Commands;

use App\Services\RightsAudit;
use Illuminate\Console\Command;

class AuditEditorialRights extends Command
{
    protected $signature = 'desgarrados:auditoria-autoral
        {--aplicar : Faz a cópia de segurança e tira do portal o que não tem comprovação}
        {--relatorio= : Grava o inventário completo em JSON neste caminho}';

    protected $description = 'Confere os direitos autorais de publicações e arquivos. Sem --aplicar, só mostra o que aconteceria.';

    public function handle(RightsAudit $audit): int
    {
        $apply = (bool) $this->option('aplicar');
        $report = $audit->run($apply);

        $rows = [];
        foreach (['Publicações' => $report['publications'], 'Arquivos' => $report['media']] as $label => $items) {
            $decisions = array_count_values(array_column($items, 'decision'));
            $rows[] = [$label, count($items), $decisions['mantida'] ?? 0, $decisions['retirada'] ?? 0, $decisions['sem comprovação'] ?? 0];
        }
        $this->table(['', 'Auditados', 'Mantidos', 'Retirados', 'Sem comprovação'], $rows);
        foreach ([...$report['publications'], ...$report['media']] as $item) {
            if ($item['decision'] !== 'mantida' && $item['was_public']) {
                $this->warn(($item['title'] ?? $item['file'])." — {$item['decision']}. {$item['rights_evidence']}");
            }
        }
        $this->line('Também inventariados: '.implode(', ', array_map(fn (string $name, int $total) => "{$total} {$name}", array_keys($report['others']), $report['others'])).'.');

        $path = $this->option('relatorio');
        if (is_string($path) && $path !== '') {
            file_put_contents($path, json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
        }
        $this->info($apply ? "Auditoria aplicada. Cópia de segurança em storage/app/private/{$report['backup']}." : 'Simulação: nada mudou. Use --aplicar para retirar do portal o que não tem comprovação.');

        return self::SUCCESS;
    }
}
