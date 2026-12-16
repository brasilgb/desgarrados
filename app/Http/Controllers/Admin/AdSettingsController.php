<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AdminAudit;
use App\Support\Ads\AdPlacements;
use App\Support\Ads\AdSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** "Publicidade": only identifiers and switches. The ad code is fixed in the front end, so no script or HTML comes from here. */
class AdSettingsController extends Controller
{
    public function edit(Request $request, AdSettings $ads): Response
    {
        $settings = $ads->settings();

        return Inertia::render('admin/ads/index', [
            'settings' => ['enabled' => $settings['enabled'], 'publisher_id' => $settings['publisher_id']],
            'placements' => array_map(
                fn (string $id): array => ['id' => $id, ...AdPlacements::ALL[$id], ...$settings['placements'][$id]],
                AdPlacements::ids(),
            ),
            'requirements' => $ads->requirements($settings),
            'preview' => $request->session()->get(AdSettings::PREVIEW_SESSION) === true,
        ]);
    }

    public function update(Request $request, AdSettings $ads, AdminAudit $audit): RedirectResponse
    {
        $request->merge(['publisher_id' => preg_replace('/^ca-(?=pub-)/', '', trim($request->string('publisher_id')->toString()))]);
        $data = $request->validate([
            'enabled' => ['required', 'boolean'],
            'publisher_id' => ['nullable', 'string', 'regex:/\Apub-\d{16}\z/'],
            'placements' => ['required', 'array:'.implode(',', AdPlacements::ids())],
            'placements.*.enabled' => ['required', 'boolean'],
            'placements.*.slot' => ['nullable', 'string', 'regex:/\A\d{10}\z/', 'required_if_accepted:placements.*.enabled'],
        ], [
            'publisher_id.regex' => 'Use o formato pub- seguido de 16 números, como aparece na conta do AdSense.',
            'placements.*.slot.regex' => 'O identificador do bloco tem 10 números.',
            'placements.*.slot.required_if_accepted' => 'Para ativar este espaço, informe o identificador do bloco.',
        ]);
        $current = $ads->settings();
        $next = ['enabled' => (bool) $data['enabled'], 'publisher_id' => (string) ($data['publisher_id'] ?? ''), 'placements' => $current['placements']];
        foreach ($data['placements'] as $id => $placement) {
            $next['placements'][$id] = ['enabled' => (bool) $placement['enabled'], 'slot' => (string) ($placement['slot'] ?? '')];
        }
        if ($next['enabled'] && $next['publisher_id'] === '') {
            throw ValidationException::withMessages(['enabled' => 'Para ativar, informe o ID do publicador.']);
        }

        DB::transaction(function () use ($request, $ads, $audit, $current, $next): void {
            $ads->save($next);
            $changed = [
                ...($next['publisher_id'] !== $current['publisher_id'] ? ['publisher_id'] : []),
                ...array_keys(array_filter($next['placements'], fn (array $placement, string $id): bool => $placement !== $current['placements'][$id], ARRAY_FILTER_USE_BOTH)),
            ];
            if ($changed !== []) {
                $audit->record($request->user(), 'ads.updated', null, ['changed' => $changed]);
            }
            if ($next['enabled'] !== $current['enabled']) {
                $audit->record($request->user(), $next['enabled'] ? 'ads.enabled' : 'ads.disabled');
            }
        });

        return back()->with('success', 'Configurações de publicidade salvas.');
    }

    /** Boxes in the place of the ads, only in the session of this administrator. */
    public function preview(Request $request): RedirectResponse
    {
        $active = (bool) $request->validate(['active' => ['required', 'boolean']])['active'];
        $request->session()->put(AdSettings::PREVIEW_SESSION, $active);

        return back()->with('success', $active ? 'Prévia ligada: abra o portal neste navegador para ver os espaços.' : 'Prévia desligada.');
    }
}
