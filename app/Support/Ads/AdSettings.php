<?php

declare(strict_types=1);

namespace App\Support\Ads;

use App\Models\PortalSetting;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * Google AdSense: the settings of /admin/publicidade and what each visitor gets. Real ads need the
 * switch, real identifiers, the production environment, the approved privacy text, a country where ads
 * are allowed (AdCountries) and the consent of the visitor. When any of them is missing the pages receive nothing, so no Google script is loaded.
 */
final class AdSettings
{
    public const ENABLED = 'ads_enabled';

    public const PUBLISHER = 'ads_publisher_id';

    public const PLACEMENTS = 'ads_placements';

    /** Kept out of the settings shared with every page. */
    public const KEYS = [self::ENABLED, self::PUBLISHER, self::PLACEMENTS];

    /** Choice of the visitor: "granted" or "denied". Written by resources/js/lib/ads/consent.ts. */
    public const CONSENT_COOKIE = 'desgarrados_ads';

    /** Set while an administrator looks at the places, with boxes instead of ads. */
    public const PREVIEW_SESSION = 'ads_preview';

    /** Request attribute of the pages that never show ads. */
    private const WITHOUT_ADS = 'ads_not_allowed';

    /** Keeps every ad out of the page being answered. */
    public static function withoutAds(Request $request): void
    {
        $request->attributes->set(self::WITHOUT_ADS, true);
    }

    /** @return array{enabled: bool, publisher_id: string, placements: array<string, array{enabled: bool, slot: string}>} */
    public function settings(): array
    {
        $values = PortalSetting::query()->whereKey(self::KEYS)->pluck('value', 'key');
        $saved = json_decode((string) ($values[self::PLACEMENTS] ?? ''), true);
        $placements = [];
        foreach (AdPlacements::ids() as $id) {
            $placements[$id] = [
                'enabled' => (bool) ($saved[$id]['enabled'] ?? false),
                'slot' => (string) ($saved[$id]['slot'] ?? ''),
            ];
        }

        return [
            'enabled' => ($values[self::ENABLED] ?? '0') === '1',
            'publisher_id' => (string) ($values[self::PUBLISHER] ?? ''),
            'placements' => $placements,
        ];
    }

    /** @param array{enabled: bool, publisher_id: string, placements: array<string, array{enabled: bool, slot: string}>} $settings */
    public function save(array $settings): void
    {
        foreach ([
            self::ENABLED => $settings['enabled'] ? '1' : '0',
            self::PUBLISHER => $settings['publisher_id'],
            self::PLACEMENTS => json_encode($settings['placements'], JSON_THROW_ON_ERROR),
        ] as $key => $value) {
            PortalSetting::query()->updateOrCreate(['key' => $key], ['value' => $value]);
        }
    }

    /**
     * Everything real ads depend on, for the panel.
     *
     * @param  array{enabled: bool, publisher_id: string, placements: array<string, array{enabled: bool, slot: string}>}|null  $settings
     * @return list<array{label: string, done: bool}>
     */
    public function requirements(?array $settings = null): array
    {
        $settings ??= $this->settings();

        return [
            ['label' => 'Publicidade ativada', 'done' => $settings['enabled']],
            ['label' => 'ID do publicador informado', 'done' => $settings['publisher_id'] !== ''],
            ['label' => 'Ao menos um espaço ativo, com o seu identificador', 'done' => $this->slots($settings) !== []],
            ['label' => 'Texto de privacidade sobre publicidade aprovado (LEGAL_ADS_APPROVED)', 'done' => (bool) config('legal.ads_approved')],
            ['label' => 'País do visitante informado pelo servidor, para não mostrar anúncios na Europa (ADS_COUNTRY_HEADER)', 'done' => AdCountries::configured()],
            ['label' => 'Portal em produção', 'done' => app()->isProduction()],
        ];
    }

    /**
     * What the pages of this visitor need to know, or null when there is nothing to show.
     *
     * @return array{preview: bool, client: string|null, consent: string|null, placements: array<string, string>}|null
     */
    public function forVisitor(Request $request): ?array
    {
        $allowed = ! $request->attributes->getBoolean(self::WITHOUT_ADS);
        $user = $request->user();
        if ($user instanceof User && $user->can('manage-users') && $request->hasSession() && $request->session()->get(self::PREVIEW_SESSION) === true) {
            return ['preview' => true, 'client' => null, 'consent' => null, 'placements' => $allowed ? array_fill_keys(AdPlacements::ids(), '') : []];
        }

        $settings = $this->settings();
        if (! AdCountries::allows($request) || in_array(false, array_column($this->requirements($settings), 'done'), true)) {
            return null;
        }

        $choice = $request->cookie(self::CONSENT_COOKIE);
        $consent = in_array($choice, ['granted', 'denied'], true) ? $choice : null;

        return [
            'preview' => false,
            'client' => "ca-{$settings['publisher_id']}",
            'consent' => $consent,
            'placements' => $allowed && $consent === 'granted' ? $this->slots($settings) : [],
        ];
    }

    /** Line of /ads.txt. Available before any place is active, because Google checks it during the review of the site. */
    public function adsTxt(): ?string
    {
        $settings = $this->settings();

        return app()->isProduction() && $settings['enabled'] && $settings['publisher_id'] !== ''
            ? "google.com, {$settings['publisher_id']}, DIRECT, f08c47fec0942fa0\n"
            : null;
    }

    /**
     * @param  array{enabled: bool, publisher_id: string, placements: array<string, array{enabled: bool, slot: string}>}  $settings
     * @return array<string, string>
     */
    private function slots(array $settings): array
    {
        return array_map(
            fn (array $placement): string => $placement['slot'],
            array_filter($settings['placements'], fn (array $placement): bool => $placement['enabled'] && $placement['slot'] !== ''),
        );
    }
}
