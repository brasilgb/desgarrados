<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\SupportPix;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** "Apoie o Desgarrados": shows the static Pix. No account, no personal data, no payment tracking. */
class SupportController extends Controller
{
    public function index(SupportPix $support): Response
    {
        $settings = $support->settings();

        return Inertia::render('portal/support/index', [
            'pix' => $support->available() ? ['code' => $settings['code'], 'qr_url' => $support->qrUrl($settings['qr_path'])] : null,
        ]);
    }

    /** Public while the support is on; administrators also see it before switching on. */
    public function qrCode(Request $request, SupportPix $support): StreamedResponse
    {
        $path = $support->settings()['qr_path'];
        abort_unless($path !== '' && ($support->available() || $request->user()?->can('manage-users')), 404);

        return Storage::disk(SupportPix::DISK)->response($path, 'qr-code-pix.'.pathinfo($path, PATHINFO_EXTENSION), [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
