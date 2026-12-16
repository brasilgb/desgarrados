<?php

declare(strict_types=1);

namespace App\Support\Ads;

use Illuminate\Http\Request;

/**
 * Where ads may be shown. Nobody in Europe, the United Kingdom or Switzerland gets them, by decision of
 * the person responsible (2026-12-16): Google and the local laws ask for a certified consent platform there.
 * The country comes from a header written by the server in front of the portal (config/ads.php). When it
 * is missing or unknown, there are no ads either.
 */
final class AdCountries
{
    /** Countries of Europe, plus the territories where the rules of the European Union or the United Kingdom may apply. */
    public const BLOCKED = [
        // European Union
        'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
        // Iceland, Liechtenstein, Norway, Switzerland and the United Kingdom
        'IS', 'LI', 'NO', 'CH', 'GB', 'UK',
        // Rest of Europe
        'AD', 'AL', 'BA', 'BY', 'MC', 'MD', 'ME', 'MK', 'RS', 'RU', 'SM', 'TR', 'UA', 'VA', 'XK',
        // Territories
        'AX', 'FO', 'GF', 'GG', 'GI', 'GP', 'IM', 'JE', 'MF', 'MQ', 'RE', 'SJ', 'YT',
        // Codes some databases use for "somewhere in Europe", "somewhere in Asia", Tor and unknown
        'EU', 'AP', 'XX', 'ZZ',
    ];

    public static function configured(): bool
    {
        return filled(config('ads.country_header'));
    }

    public static function allows(Request $request): bool
    {
        if (! self::configured()) {
            return false;
        }
        $country = strtoupper(trim((string) $request->header((string) config('ads.country_header'))));

        return preg_match('/\A[A-Z]{2}\z/', $country) === 1 && ! in_array($country, self::BLOCKED, true);
    }
}
