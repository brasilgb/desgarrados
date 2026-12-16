<?php

namespace App\Console\Commands;

use App\Models\EventSubmission;
use App\Models\RegionalEvent;
use App\Support\Agenda\EventImage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * What the requests of the public leave behind: the ones never confirmed, pictures without an owner, and
 * the contact of requests decided long ago.
 */
class PruneEventSubmissions extends Command
{
    protected $signature = 'agenda:limpar-envios';

    protected $description = 'Apaga envios não confirmados, imagens órfãs e contatos antigos de "Divulgue seu evento"';

    public function handle(): int
    {
        $abandoned = 0;
        EventSubmission::query()->where('state', 'awaiting_email')->where('created_at', '<', now()->subDays(max(1, (int) config('agenda.submissions.abandoned_days'))))
            ->chunkById(200, function ($submissions) use (&$abandoned): void {
                foreach ($submissions as $submission) {
                    // Looked at again under a lock: the link may have been used a moment ago.
                    $path = DB::transaction(function () use ($submission): string|false|null {
                        $fresh = EventSubmission::query()->whereKey($submission->id)->where('state', 'awaiting_email')->lockForUpdate()->first();
                        $fresh?->delete();

                        return $fresh !== null ? $fresh->image_path : false;
                    });
                    if ($path !== false) {
                        EventImage::delete($path);
                        $abandoned++;
                    }
                }
            });

        $contacts = EventSubmission::query()->whereNotNull('decided_at')->where('decided_at', '<', now()->subDays(max(1, (int) config('agenda.submissions.contact_days'))))->whereNotNull('contact_hash')
            ->update(['contact_email' => null, 'contact_hash' => null]);

        $orphans = 0;
        foreach (['local' => [EventImage::PRIVATE_FOLDER, EventImage::FOLDER], 'public' => [EventImage::FOLDER]] as $name => $folders) {
            $disk = Storage::disk($name);
            foreach ($folders as $folder) {
                foreach ($disk->files($folder) as $path) {
                    // A day of margin: a request being stored has its file before its row.
                    if ($disk->lastModified($path) < now()->subDay()->getTimestamp()
                        && ! EventSubmission::query()->where('image_path', $path)->exists() && ! RegionalEvent::query()->where('image_path', $path)->exists()) {
                        $disk->delete($path);
                        $orphans++;
                    }
                }
            }
        }
        $this->info("{$abandoned} envio(s) não confirmado(s), {$orphans} imagem(ns) órfã(s) e {$contacts} contato(s) antigo(s) apagados.");

        return self::SUCCESS;
    }
}
