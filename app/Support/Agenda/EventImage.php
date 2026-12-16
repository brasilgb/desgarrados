<?php

namespace App\Support\Agenda;

use App\Models\RegionalEvent;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * The optional picture of an event sent by the public. It is written again from its pixels (no metadata, no
 * hidden payload), kept in private storage, and public only while its event is published.
 */
final class EventImage
{
    public const PRIVATE_FOLDER = 'agenda/envios';

    public const FOLDER = 'agenda/eventos';

    /** Checked from the header, before decoding: a small file can describe an enormous picture. */
    public const MAX_SIDE = 6000;

    public const MAX_PIXELS = 24_000_000;

    private const OUTPUT_SIDE = 1600;

    private const INVALID = 'O arquivo não é uma imagem JPEG, PNG ou WebP válida. Salve a imagem de novo ou escolha outra.';

    /** A message when the file must be refused, null when it can be decoded. */
    public static function problem(UploadedFile $file): ?string
    {
        $size = @getimagesize($file->getPathname());
        if ($size === false || ! in_array($size[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) {
            return self::INVALID;
        }
        // The decoder must see the same size this check saw: a forged header can show a small one here.
        $declared = self::declaredSize((string) file_get_contents($file->getPathname()), $size[2]);
        if ($declared !== null && $declared !== [$size[0], $size[1]]) {
            return self::INVALID;
        }
        if ($size[0] < 1 || $size[1] < 1 || $size[0] > self::MAX_SIDE || $size[1] > self::MAX_SIDE || $size[0] * $size[1] > self::MAX_PIXELS) {
            return 'A imagem tem pixels demais: use até 6.000 de lado e 24 megapixels no total.';
        }

        return null;
    }

    /** @return array{path: string, width: int, height: int}|null null when the picture cannot be read */
    public static function store(UploadedFile $file): ?array
    {
        try {
            $bytes = (string) file_get_contents($file->getPathname());
            $image = @imagecreatefromstring($bytes);
            if ($image === false) {
                return null;
            }
            $image = self::upright(self::fit($image), $file->getPathname());
            imagepalettetotruecolor($image);
            imagealphablending($image, false);
            imagesavealpha($image, true);
            ob_start();
            $written = imagewebp($image, null, 82);
            $result = (string) ob_get_clean();
        } catch (Throwable) {
            return null;
        }
        $path = self::PRIVATE_FOLDER.'/'.Str::uuid().'.webp';
        if (! $written || $result === '' || ! Storage::disk('local')->put($path, $result)) {
            return null;
        }

        return ['path' => $path, 'width' => imagesx($image), 'height' => imagesy($image)];
    }

    /** Copies the picture of a request to a new one of the event, still private: publishing moves it. */
    public static function copyForEvent(string $path): ?string
    {
        $target = self::FOLDER.'/'.Str::uuid().'.webp';

        return Storage::disk('local')->copy($path, $target) ? $target : null;
    }

    /** The file follows the event: public while it is published, private otherwise. */
    public static function syncVisibility(RegionalEvent $event): void
    {
        $path = $event->image_path;
        if ($path === null) {
            return;
        }
        [$from, $to] = $event->status === 'published' ? ['local', 'public'] : ['public', 'local'];
        $bytes = Storage::disk($from)->get($path);
        if ($bytes !== null && Storage::disk($to)->put($path, $bytes)) {
            Storage::disk($from)->delete($path);
        }
    }

    public static function delete(?string $path): void
    {
        if ($path !== null) {
            Storage::disk('local')->delete($path);
            Storage::disk('public')->delete($path);
        }
    }

    /**
     * The size in the place where the decoders read it. [0, 0] when the header is not a plain one, which
     * never matches; null for WebP, whose decoder checks the size by itself.
     *
     * @return array{0: int, 1: int}|null
     */
    private static function declaredSize(string $bytes, int $type): ?array
    {
        if ($type === IMAGETYPE_WEBP) {
            return null;
        }
        if ($type === IMAGETYPE_PNG) {
            $header = substr($bytes, 8, 8) === "\x00\x00\x00\x0DIHDR" ? unpack('Nwidth/Nheight', substr($bytes, 16, 8)) : false;

            return $header === false ? [0, 0] : [(int) $header['width'], (int) $header['height']];
        }

        $found = [0, 0];
        $frames = 0;
        $length = strlen($bytes);
        for ($at = 2; $at + 4 <= $length;) {
            if ($bytes[$at] !== "\xFF") {
                return [0, 0];
            }
            $marker = ord($bytes[$at + 1]);
            if ($marker === 0xFF) {
                $at++;

                continue;
            }
            // Start of the pixels: everything that describes them came before.
            if ($marker === 0xDA) {
                return $frames === 1 ? $found : [0, 0];
            }
            // Markers without a length have no place in a header; the readers disagree about them.
            if ($marker <= 0x01 || ($marker >= 0xD0 && $marker <= 0xD9)) {
                return [0, 0];
            }
            $size = (ord($bytes[$at + 2]) << 8) + ord($bytes[$at + 3]);
            if ($size < 2) {
                return [0, 0];
            }
            if ($marker >= 0xC0 && $marker <= 0xCF && ! in_array($marker, [0xC4, 0xC8, 0xCC], true)) {
                $frame = unpack('nheight/nwidth', substr($bytes, $at + 5, 4));
                $found = $frame === false ? [0, 0] : [(int) $frame['width'], (int) $frame['height']];
                $frames++;
            }
            $at += 2 + $size;
        }

        return [0, 0];
    }

    private static function fit(GdImage $image): GdImage
    {
        $scale = self::OUTPUT_SIDE / max(imagesx($image), imagesy($image));
        if ($scale >= 1) {
            return $image;
        }
        $smaller = imagescale($image, max(1, (int) round(imagesx($image) * $scale)), max(1, (int) round(imagesy($image) * $scale)), IMG_BICUBIC);

        return $smaller === false ? $image : $smaller;
    }

    /** The orientation is metadata too: without it, the photo of a phone would lie on its side. */
    private static function upright(GdImage $image, string $path): GdImage
    {
        $exif = function_exists('exif_read_data') ? @exif_read_data($path) : false;
        $orientation = (int) ($exif['Orientation'] ?? 1);
        $angle = match ($orientation) {
            3, 4 => 180, 5, 6 => 270, 7, 8 => 90, default => 0
        };
        $turned = $angle !== 0 ? imagerotate($image, $angle, 0) : $image;
        if ($turned === false) {
            return $image;
        }
        if (in_array($orientation, [2, 4, 5, 7], true)) {
            imageflip($turned, IMG_FLIP_HORIZONTAL);
        }

        return $turned;
    }
}
