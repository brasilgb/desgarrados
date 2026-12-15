<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\PortalSetting;
use BaconQrCode\Common\ErrorCorrectionLevel;
use BaconQrCode\Encoder\Encoder;
use BaconQrCode\Renderer\GDLibRenderer;

/**
 * The static Pix of "Apoie o Desgarrados": one permanent code without amount, set in the admin panel.
 * The QR Code is drawn from that code, so both always lead to the same account. The portal only
 * displays them; payments happen in the bank app and are never tracked here.
 */
final class SupportPix
{
    public const ENABLED = 'support_enabled';

    public const CODE = 'support_pix_code';

    /** Kept out of the settings shared with every page. */
    public const KEYS = [self::ENABLED, self::CODE];

    /** @return array{enabled: bool, code: string} */
    public function settings(): array
    {
        $values = PortalSetting::query()->whereKey(self::KEYS)->pluck('value', 'key');

        return [
            'enabled' => ($values[self::ENABLED] ?? '0') === '1',
            'code' => (string) ($values[self::CODE] ?? ''),
        ];
    }

    /** On only when the switch is on and there is a code. */
    public function available(): bool
    {
        $settings = $this->settings();

        return $settings['enabled'] && $settings['code'] !== '';
    }

    /** The version changes with the code, so browsers never show a replaced QR Code. */
    public function qrUrl(string $code): ?string
    {
        return $code === '' ? null : route('support.qr', ['v' => substr(hash('sha256', $code), 0, 8)], false);
    }

    /** PNG, which phones can save to the gallery and bank apps can read from there. */
    public function qrPng(string $code): string
    {
        // Without the ECI prefix: some bank apps cannot read it, and Pix codes are UTF-8 anyway.
        $qr = Encoder::encode($code, ErrorCorrectionLevel::M(), 'UTF-8', null, false);

        return (new GDLibRenderer(720))->render($qr);
    }
}
