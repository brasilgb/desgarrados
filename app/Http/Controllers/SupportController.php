<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\SupportPix;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

/** "Apoie o Desgarrados": shows the static Pix. No account, no personal data, no payment tracking. */
class SupportController extends Controller
{
    public function index(SupportPix $support): Response
    {
        $settings = $support->settings();

        return Inertia::render('portal/support/index', [
            'pix' => $support->available() ? ['code' => $settings['code'], 'qr_url' => $support->qrUrl($settings['code'])] : null,
        ]);
    }

    /** Public while the support is on; administrators also see it before switching on. */
    public function qrCode(Request $request, SupportPix $support): HttpResponse
    {
        $code = $support->settings()['code'];
        abort_unless($code !== '' && ($support->available() || $request->user()?->can('manage-users')), 404);

        return response($support->qrPng($code), 200, [
            'Content-Type' => 'image/png',
            'Content-Disposition' => 'inline; filename="qr-code-pix.png"',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
