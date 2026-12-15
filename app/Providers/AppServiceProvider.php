<?php

namespace App\Providers;

use App\Actions\Tournaments\RecordTournamentGame;
use App\Events\GameMatchEnded;
use App\Events\GameResultConflicted;
use App\Http\Middleware\AddRobotsHeaders;
use App\Models\GameRoom;
use App\Models\PlayerProfile;
use App\Models\Tournament;
use App\Models\User;
use App\Policies\GameRoomPolicy;
use App\Policies\PlayerProfilePolicy;
use App\Policies\TournamentPolicy;
use App\Policies\UserPolicy;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::define('access-admin', fn (User $user): bool => $user->canAccessAdmin());
        Gate::define('manage-users', fn (User $user): bool => $user->canManageUsers());
        Gate::policy(User::class, UserPolicy::class);
        Gate::policy(PlayerProfile::class, PlayerProfilePolicy::class);
        Gate::policy(GameRoom::class, GameRoomPolicy::class);
        Gate::policy(Tournament::class, TournamentPolicy::class);

        // In the transaction of the result, never in a queue.
        Event::listen(GameMatchEnded::class, [RecordTournamentGame::class, 'ended']);
        Event::listen(GameResultConflicted::class, [RecordTournamentGame::class, 'conflicted']);

        $this->configureDefaults();
        $this->configureServerSideRendering();
    }

    /**
     * Server-side rendering is for public, indexable pages. Private areas keep
     * rendering in the browser: they are never crawled and depend on browser APIs.
     */
    protected function configureServerSideRendering(): void
    {
        Inertia::withoutSsr(AddRobotsHeaders::PRIVATE_PATHS);
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(8)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
