<?php

use App\Console\Commands\PruneGameData;
use App\Console\Commands\RunTournaments;
use App\Console\Commands\SyncRegionalIntegrations;
use App\Console\Commands\SyncScheduledMediaVisibility;
use App\Http\Controllers\SitePageController;
use App\Http\Middleware\AddRobotsHeaders;
use App\Http\Middleware\AddSecurityHeaders;
use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\EnsurePlayer;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\KeepPlayersOutOfAdmin;
use App\Http\Middleware\RedirectPlayersToClub;
use App\Http\Middleware\TrackLastSeen;
use App\Http\Middleware\VerifyGameServer;
use App\Support\Ads\AdSettings;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Support\Facades\Route;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: fn () => Route::middleware([VerifyGameServer::class, SubstituteBindings::class])
            ->prefix('internal/jogos')->name('internal.games.')->group(base_path('routes/internal.php')),
    )
    ->withCommands([SyncRegionalIntegrations::class, SyncScheduledMediaVisibility::class, PruneGameData::class, RunTournaments::class])
    ->withSchedule(function (Schedule $schedule): void {
        $schedule->command('campeira:sync ibge_locations')->monthlyOn(1, '02:00')->withoutOverlapping();
        $schedule->command('campeira:sync brasilapi_holidays')->yearlyOn(1, 1, '02:30')->withoutOverlapping();
        $schedule->command('media:sync-scheduled-visibility')->everyMinute()->withoutOverlapping();
        $schedule->command('tournaments:run')->everyMinute()->withoutOverlapping(5);
        $schedule->command('games:prune')->everyTenMinutes()->withoutOverlapping(30);
        // Agenda Regional (DESG-22): each source has its own frequency; this only queues the ones that are due.
        $schedule->command('agenda:importar --devidas')->everyFiveMinutes()->withoutOverlapping(10);
        $schedule->command('agenda:limpar-leituras')->dailyAt('03:40')->withoutOverlapping();
        $schedule->command('agenda:avisos')->hourlyAt(20)->withoutOverlapping();
        $schedule->command('agenda:limpar-envios')->dailyAt('03:50')->withoutOverlapping();
        // Does nothing while AGENDA_RETENCAO is false. By day: it writes to people.
        $schedule->command('agenda:retencao')->timezone('America/Sao_Paulo')->dailyAt('10:10')->withoutOverlapping();
    })
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state', AdSettings::CONSENT_COOKIE]);

        $middleware->append(AddSecurityHeaders::class);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            EnsureAccountIsActive::class,
            TrackLastSeen::class,
            // Nginx refuses a response with more than 4 KB of headers unless told otherwise. The page repeats the whole list.
            AddLinkHeadersForPreloadedAssets::using(6),
            AddRobotsHeaders::class,
        ]);

        $middleware->alias([
            'active' => EnsureAccountIsActive::class,
            'player' => EnsurePlayer::class,
            'players-to-club' => RedirectPlayersToClub::class,
            'players-out-of-admin' => KeepPlayersOutOfAdmin::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // The private contact of a public form does not go back to the session when something else is wrong.
        $exceptions->dontFlash(['contact_email', 'token']);

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->is('internal/*') || $request->expectsJson(),
        );

        // abort(404) and missing models should show the styled portal/admin page, not the bare framework error.
        $exceptions->render(function (NotFoundHttpException $exception, Request $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                return null;
            }

            return $request->is('admin') || $request->is('admin/*')
                ? app(SitePageController::class)->adminNotFound()
                : app(SitePageController::class)->notFound();
        });
        $exceptions->render(fn (HttpException $exception, Request $request) => $exception->getStatusCode() === 410 && ! $request->expectsJson() ? app(SitePageController::class)->gone() : null);
    })->create();
