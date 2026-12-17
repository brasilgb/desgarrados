<?php

namespace App\Http\Middleware;

use App\Http\Controllers\PortalController;
use App\Models\PortalSetting;
use App\Support\Ads\AdSettings;
use App\Support\PublicNavigation;
use App\Support\SupportPix;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'appUrl' => rtrim((string) config('app.url'), '/'),
            'flash' => ['success' => fn () => $request->session()->get('success'), 'error' => fn () => $request->session()->get('error')],
            'portalSettings' => PortalSetting::query()->whereIn('key', PortalSetting::PUBLIC_KEYS)->pluck('value', 'key'),
            'auth' => [
                'user' => $request->user()?->only(['id', 'name', 'email', 'role', 'is_active']),
                // Players see their nickname in the club box of the games page.
                'player' => fn () => $request->user()?->isPlayer() ? ['nickname' => $request->user()->playerProfile?->nickname, 'notices' => $request->user()->unreadNotifications()->count()] : null,
            ],
            'capabilities' => [
                'accessAdmin' => $request->user() ? Gate::allows('access-admin') : false,
                'manageUsers' => $request->user() ? Gate::allows('manage-users') : false,
            ],
            // Discreet "Apoie" links (footer, mobile menu, end of matches) only while the Pix is configured and on.
            'support' => fn () => ['available' => app(SupportPix::class)->available()],
            'eventFormOpen' => (bool) config('agenda.submissions.form_open'),
            // Null (the default) means that the pages have no ad, no reserved space and no Google script.
            'ads' => fn () => app(AdSettings::class)->forVisitor($request),
            // Culture pages with something to read; the menus hide the others.
            'cultureAreas' => fn () => $request->is('admin', 'admin/*') && ! $request->is('admin/publications/preview') ? [] : PortalController::cultureAreas(),
            // Main menu: the Cultura Regional sections with texts, and the areas that are only shown once they exist.
            'navigation' => fn () => $request->is('admin', 'admin/*') && ! $request->is('admin/publications/preview') ? null : PublicNavigation::forMenus(),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
