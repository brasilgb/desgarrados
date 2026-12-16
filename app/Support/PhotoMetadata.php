<?php

declare(strict_types=1);

namespace App\Support;

use RuntimeException;

/** Writes a photo again without what cameras and phones store in it, such as the place where it was taken. */
final class PhotoMetadata
{
    public static function strip(string $bytes, string $mimeType): string
    {
        $writer = match ($mimeType) {
            'image/jpeg' => 'imagejpeg', 'image/png' => 'imagepng', 'image/webp' => 'imagewebp', default => ''
        };
        $image = $writer !== '' && function_exists($writer) ? @imagecreatefromstring($bytes) : false;
        if ($image === false) {
            throw new RuntimeException("The image could not be read again ({$mimeType}).");
        }
        if ($mimeType === 'image/jpeg') {
            $image = self::upright($image, $bytes);
        } else {
            imagepalettetotruecolor($image);
            imagealphablending($image, false);
            imagesavealpha($image, true);
        }

        ob_start();
        $written = $mimeType === 'image/png' ? imagepng($image) : $writer($image, null, 90);
        $result = (string) ob_get_clean();
        if (! $written || $result === '') {
            throw new RuntimeException("The image could not be written again ({$mimeType}).");
        }

        return $result;
    }

    /** The orientation is metadata too: without it, the photo of a phone would lie on its side. */
    private static function upright(\GdImage $image, string $bytes): \GdImage
    {
        $exif = function_exists('exif_read_data') ? @exif_read_data('data://image/jpeg;base64,'.base64_encode($bytes)) : false;
        $orientation = (int) ($exif['Orientation'] ?? 1);
        $angle = match ($orientation) {
            3, 4 => 180, 5, 6 => 270, 7, 8 => 90, default => 0
        };
        $turned = $angle ? imagerotate($image, $angle, 0) : $image;
        if ($turned === false) {
            return $image;
        }
        if (in_array($orientation, [2, 4, 5, 7], true)) {
            imageflip($turned, IMG_FLIP_HORIZONTAL);
        }

        return $turned;
    }
}
