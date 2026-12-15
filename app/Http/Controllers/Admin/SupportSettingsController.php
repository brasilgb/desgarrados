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
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** "Apoio por Pix": QR Code image, copy-and-paste code and the switch of /apoie. */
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
                'qr_url' => $support->qrUrl($settings['qr_path']),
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
            'qr_image' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:1024', 'dimensions:min_width=200,min_height=200,max_width=4000,max_height=4000'],
        ], [
            'qr_image.dimensions' => 'A imagem do QR Code precisa ter entre 200 e 4000 pixels de lado.',
            'qr_image.max' => 'A imagem do QR Code pode ter até 1 MB.',
            'qr_image.*' => 'Envie a imagem do QR Code em PNG, JPG ou WebP, com até 1 MB.',
        ]);
        $current = $support->settings();
        $code = (string) ($data['pix_code'] ?? '');
        $image = $request->file('qr_image');
        $enabled = (bool) $data['enabled'];

        // The old image would keep sending money to the previous key.
        if ($image === null && $current['qr_path'] !== '' && $current['code'] !== '' && $code !== '' && $code !== $current['code']) {
            throw ValidationException::withMessages(['qr_image' => 'O código Pix mudou. Envie também a imagem do novo QR Code, para os dois levarem à mesma conta.']);
        }
        if ($enabled && ($code === '' || ($image === null && $current['qr_path'] === ''))) {
            throw ValidationException::withMessages(['enabled' => 'Para ativar, informe o código Pix e a imagem do QR Code.']);
        }

        $path = $current['qr_path'];
        if ($image !== null) {
            $path = $image->store('support', SupportPix::DISK);
            if ($path === false) {
                throw ValidationException::withMessages(['qr_image' => 'Não foi possível armazenar a imagem. Tente novamente.']);
            }
        }

        DB::transaction(function () use ($request, $audit, $current, $code, $path, $enabled): void {
            foreach ([SupportPix::ENABLED => $enabled ? '1' : '0', SupportPix::CODE => $code, SupportPix::QR_PATH => $path] as $key => $value) {
                PortalSetting::query()->updateOrCreate(['key' => $key], ['value' => $value]);
            }
            // The code holds the Pix key (possibly a CPF or phone), so the trail says what changed, not the value.
            $changed = array_keys(array_filter(['pix_code' => $code !== $current['code'], 'qr_image' => $path !== $current['qr_path']]));
            if ($changed !== []) {
                $audit->record($request->user(), 'support.updated', null, ['changed' => $changed]);
            }
            if ($enabled !== $current['enabled']) {
                $audit->record($request->user(), $enabled ? 'support.enabled' : 'support.disabled');
            }
        });

        if ($image !== null && $current['qr_path'] !== '') {
            Storage::disk(SupportPix::DISK)->delete($current['qr_path']);
        }

        return back()->with('success', $enabled ? 'Apoio por Pix salvo e ativo em /apoie.' : 'Apoio por Pix salvo. A página /apoie está desativada.');
    }
}
