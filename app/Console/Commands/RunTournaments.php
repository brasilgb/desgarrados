<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Actions\Tournaments\KeepTournamentsMoving;
use Illuminate\Console\Command;

class RunTournaments extends Command
{
    protected $signature = 'tournaments:run';

    protected $description = 'Abre as mesas dos campeonatos em andamento e aplica os prazos de presença.';

    public function handle(KeepTournamentsMoving $keep): int
    {
        $keep->handle();

        return self::SUCCESS;
    }
}
