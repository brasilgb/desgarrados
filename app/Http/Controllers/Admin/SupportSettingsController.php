<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PortalSetting;
use App\Services\AdminAudit;
use App\Support\PixCode;
use App\Support\SupportPix;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** "Apoio por Pix": copy-and-paste code (the QR Code is drawn from it) and the switch of /apoie. */
class SupportSettingsController extends Controller
{
    public function edit(SupportPix $support): Response
    {
        $settings = $support->settings();

        return Inertia::render('admin/support/index', [
            'pix' => [
                'enabled' => $settings['enabled'],
                'available' => $support->available(),
                'code' => $settings['code'],
                'receiver' => PixCode::parse($settings['code'])?->receiver(),
                'qr_url' => $support->qrUrl($settings['code']),
            ],
        ]);
    }

    public function update(Request $request, SupportPix $support, AdminAudit $audit): RedirectResponse
    {
        $data = $request->validate([
            'enabled' => ['required', 'boolean'],
            'pix_code' => ['nullable', 'string', 'max:512', function (string $attribute, mixed $value, Closure $fail): void {
                if (is_string($value) && ($problem = PixCode::problem($value)) !== null) {
                    $fail($problem);
                }
            }],
        ]);
        $current = $support->settings();
        $code = (string) ($data['pix_code'] ?? '');
        $enabled = (bool) $data['enabled'];
        if ($enabled && $code === '') {
            throw ValidationException::withMessages(['enabled' => 'Para ativar, informe o código Pix.']);
        }

        DB::transaction(function () use ($request, $audit, $current, $code, $enabled): void {
            foreach ([SupportPix::ENABLED => $enabled ? '1' : '0', SupportPix::CODE => $code] as $key => $value) {
                PortalSetting::query()->updateOrCreate(['key' => $key], ['value' => $value]);
            }
            // The code holds the Pix key (possibly a CPF or phone), so the trail says what changed, not the value.
            if ($code !== $current['code']) {
                $audit->record($request->user(), 'support.updated', null, ['changed' => ['pix_code']]);
            }
            if ($enabled !== $current['enabled']) {
                $audit->record($request->user(), $enabled ? 'support.enabled' : 'support.disabled');
            }
        });

        return back()->with('success', $enabled ? 'Apoio por Pix salvo e ativo em /apoie.' : 'Apoio por Pix salvo. A página /apoie está desativada.');
    }
}
