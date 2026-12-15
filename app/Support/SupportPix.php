<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\PortalSetting;
use Illuminate\Support\Facades\Storage;

/**
 * The static Pix of "Apoie o Desgarrados": one permanent QR Code without amount, set in the admin
 * panel. The portal only displays it; payments happen in the bank app and are never tracked here.
 */
final class SupportPix
{
    public const ENABLED = 'support_enabled';

    public const CODE = 'support_pix_code';

    public const QR_PATH = 'support_qr_path';

    /** Kept out of the settings shared with every page. */
    public const KEYS = [self::ENABLED, self::CODE, self::QR_PATH];

    /** Private disk: the image is only served by the portal, so switching the feature off takes it down. */
    public const DISK = 'local';

    /** @return array{enabled: bool, code: string, qr_path: string} */
    public function settings(): array
    {
        $values = PortalSetting::query()->whereKey(self::KEYS)->pluck('value', 'key');
        $path = (string) ($values[self::QR_PATH] ?? '');

        return [
            'enabled' => ($values[self::ENABLED] ?? '0') === '1',
            'code' => (string) ($values[self::CODE] ?? ''),
            'qr_path' => $path !== '' && Storage::disk(self::DISK)->exists($path) ? $path : '',
        ];
    }

    /** On only when the switch is on and both the code and the image are in place. */
    public function available(): bool
    {
        $settings = $this->settings();

        return $settings['enabled'] && $settings['code'] !== '' && $settings['qr_path'] !== '';
    }

    /** The version changes with the image, so browsers never show a replaced QR Code. */
    public function qrUrl(string $path): ?string
    {
        return $path === '' ? null : route('support.qr', ['v' => substr(md5($path), 0, 8)], false);
    }
}
