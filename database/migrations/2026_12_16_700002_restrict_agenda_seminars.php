<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * DESG-23.1: the general calendar of the MTG stops leaving out every seminar. Only the settings registered
 * by agenda:fontes change, and only these two keys: the source stays inactive, and other words an
 * administrator chose stay.
 */
return new class extends Migration
{
    private const SLUG = 'mtg-calendario-geral-2026';

    private const THEMES = ['cultural', 'culturais', 'tradicionalista', 'tradicionalistas', 'tradicionalismo', 'campeiro', 'campeira', 'campeiros', 'campeiras', 'prenda', 'prendas', 'peao', 'peoes', 'pia', 'pias', 'folclore', 'nativista', 'nativistas', 'cultura gaucha'];

    public function up(): void
    {
        $this->change(function (array $settings): ?array {
            if (! in_array('seminario', (array) ($settings['exclude'] ?? []), true) || isset($settings['only_with']['seminario'])) {
                return null;
            }
            $settings['exclude'] = array_values(array_diff($settings['exclude'], ['seminario']));
            $settings['only_with']['seminario'] = self::THEMES;

            return $settings;
        });
    }

    public function down(): void
    {
        $this->change(function (array $settings): ?array {
            if (! isset($settings['only_with']['seminario'])) {
                return null;
            }
            unset($settings['only_with']['seminario']);
            if ($settings['only_with'] === []) {
                unset($settings['only_with']);
            }
            $settings['exclude'] = [...(array) ($settings['exclude'] ?? []), 'seminario'];

            return $settings;
        });
    }

    /** @param Closure(array<string, mixed>): (array<string, mixed>|null) $change */
    private function change(Closure $change): void
    {
        $source = DB::table('event_sources')->where('slug', self::SLUG)->first(['id', 'settings']);
        $settings = $source !== null ? json_decode((string) $source->settings, true) : null;
        $changed = is_array($settings) ? $change($settings) : null;
        if ($source !== null && $changed !== null) {
            DB::table('event_sources')->where('id', $source->id)->update(['settings' => json_encode($changed, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
        }
    }
};
