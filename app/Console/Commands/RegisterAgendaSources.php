<?php

namespace App\Console\Commands;

use App\Models\EventSource;
use Illuminate\Console\Command;

/** Registers the verified sources of database/data/agenda/fontes.json. Existing ones are never changed. */
class RegisterAgendaSources extends Command
{
    protected $signature = 'agenda:fontes {--path= : Arquivo JSON (padrão: database/data/agenda/fontes.json)}';

    protected $description = 'Cadastra as fontes verificadas da Agenda Regional, inativas, sem alterar as que já existem';

    public function handle(): int
    {
        $option = $this->option('path');
        $path = is_string($option) && $option !== '' ? $option : database_path('data/agenda/fontes.json');
        $data = json_decode((string) file_get_contents($path), true, 32, JSON_THROW_ON_ERROR);
        $created = 0;
        foreach ($data['fontes'] ?? [] as $item) {
            if (EventSource::query()->where('slug', $item['slug'])->exists()) {
                continue;
            }
            EventSource::query()->create([...array_intersect_key($item, array_flip((new EventSource)->getFillable())), 'active' => false, 'auto_publish' => false]);
            $created++;
        }
        $this->info("{$created} fonte(s) cadastrada(s), inativas. Ative no painel em Agenda › Fontes.");

        return self::SUCCESS;
    }
}
