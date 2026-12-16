<?php

namespace App\Console\Commands;

use App\Models\Media;
use App\Support\ImageVariants;
use Illuminate\Console\Command;

/** Makes the responsive copies of the public pictures that do not have them yet (or of all, with --todas). */
class GenerateImageVariants extends Command
{
    protected $signature = 'media:variantes {--todas : Refaz também as cópias que já existem}';

    protected $description = 'Gera as cópias WebP de 480, 768 e 1280 px das imagens públicas';

    public function handle(ImageVariants $variants): int
    {
        $made = 0;
        $query = Media::query()->where('is_public', true)->whereIn('mime_type', ['image/jpeg', 'image/png', 'image/webp'])
            ->when(! $this->option('todas'), fn ($query) => $query->whereNull('variants'));
        foreach ($query->lazyById(50) as $media) {
            $made += count($variants->generate($media));
        }
        // Copies of pictures that are no longer public must not stay behind.
        foreach (Media::query()->where('is_public', false)->whereNotNull('variants')->lazyById(50) as $media) {
            $variants->remove($media);
        }
        $this->info("{$made} cópias geradas.");

        return self::SUCCESS;
    }
}
