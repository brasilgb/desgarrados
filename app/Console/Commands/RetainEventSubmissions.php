<?php

namespace App\Console\Commands;

use App\Actions\Agenda\RetainSubmissions;
use Illuminate\Console\Command;

/** Warns, expires and anonymizes the requests of "Divulgue seu evento". Does nothing until it is turned on. */
class RetainEventSubmissions extends Command
{
    protected $signature = 'agenda:retencao {--simular : Só conta; não avisa nem apaga nada}';

    protected $description = 'Avisa e expira envios sem decisão e anonimiza os decididos, quando a política estiver aprovada';

    public function handle(RetainSubmissions $retain): int
    {
        $simulate = (bool) $this->option('simular');
        if (! $simulate && ! config('agenda.submissions.retention_enabled')) {
            $this->warn('Retenção proposta desligada (AGENDA_RETENCAO=false). Nada foi feito. Use --simular para ver o alcance.');

            return self::SUCCESS;
        }
        $total = $retain->run($simulate);
        $this->info(($simulate ? 'Simulação: ' : '')."{$total['warned']} aviso(s) de prazo, {$total['expired']} envio(s) expirado(s) e {$total['anonymized']} decidido(s) anonimizado(s).");

        return self::SUCCESS;
    }
}
