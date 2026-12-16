<?php

namespace App\Support;

use App\Models\Media;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Smaller WebP copies of the public pictures, for `srcset`: 480, 768 and 1280 px wide, never wider than
 * the original. Copies exist only while the original is public; a picture that goes private (copyright,
 * no published use, deleted) loses them at once. The original is never changed.
 */
final class ImageVariants
{
    public const WIDTHS = [480, 768, 1280];

    private const FOLDER = 'media/variantes';

    private const QUALITY = 78;

    /** @return array<int, string> width => public path */
    public function generate(Media $media): array
    {
        $this->remove($media);
        if (! $media->is_public || ! in_array($media->mime_type, ['image/jpeg', 'image/png', 'image/webp'], true) || ! function_exists('imagewebp')) {
            return [];
        }
        $disk = Storage::disk('public');
        if (! $disk->exists($media->path)) {
            return [];
        }

        $variants = [];
        try {
            $image = @imagecreatefromstring((string) $disk->get($media->path));
            if ($image === false) {
                return [];
            }
            $width = imagesx($image);
            $height = imagesy($image);
            foreach (self::WIDTHS as $target) {
                if ($target >= $width) {
                    continue;
                }
                $resized = imagescale($image, $target, max(1, (int) round($height * $target / $width)), IMG_BICUBIC);
                if ($resized === false) {
                    continue;
                }
                imagesavealpha($resized, true);
                ob_start();
                imagewebp($resized, null, self::QUALITY);
                $bytes = (string) ob_get_clean();
                $path = self::FOLDER.'/'.$media->id.'-'.$target.'.webp';
                if ($bytes !== '' && $disk->put($path, $bytes)) {
                    $variants[$target] = $path;
                }
            }
        } catch (Throwable $exception) {
            report($exception);
        }

        $media->forceFill(['variants' => $variants ?: null])->saveQuietly();

        return $variants;
    }

    public function remove(Media $media): void
    {
        $disk = Storage::disk('public');
        foreach (self::WIDTHS as $width) {
            $disk->delete(self::FOLDER.'/'.$media->id.'-'.$width.'.webp');
        }
        if ($media->exists && $media->getAttribute('variants') !== null) {
            $media->forceFill(['variants' => null])->saveQuietly();
        }
    }

    /**
     * `srcset` of a picture as the pages use it: the copies plus the original at its own width.
     *
     * @return array{srcset: string|null}
     */
    public static function srcset(?Media $media): array
    {
        $variants = $media?->getAttribute('variants');
        if (! $media || ! $media->is_public || ! is_array($variants) || $variants === []) {
            return ['srcset' => null];
        }
        $sources = collect($variants)->map(fn (string $path, string|int $width) => '/storage/'.$path.' '.$width.'w');
        if ($media->width) {
            $sources->push('/storage/'.$media->path.' '.$media->width.'w');
        }

        return ['srcset' => $sources->implode(', ')];
    }
}
