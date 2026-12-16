<?php

declare(strict_types=1);

use App\Http\Controllers\Club\PlayerAccountController;
use App\Http\Controllers\Club\PlayerMatchesController;
use App\Http\Controllers\Club\PlayerProfileController;
use App\Http\Controllers\Club\PlayerTournamentsController;
use App\Http\Controllers\Club\PublicPlayerController;
use App\Http\Controllers\Club\RegistrationController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
 * Clube Desgarrados: player accounts of the games area. Same `web` guard and Fortify flows (login,
 * logout, password reset, e-mail verification) as the rest of the site. Playing against the computer
 * never goes through here.
 */
Route::prefix('clube')->name('club.')->group(function () {
    Route::get('/', fn (Request $request) => $request->user()?->isPlayer()
        ? to_route('club.profile.edit')
        : redirect('/jogos#clube'))->name('index');

    Route::middleware('guest')->group(function () {
        Route::get('cadastro', [RegistrationController::class, 'create'])->name('register');
        Route::post('cadastro', [RegistrationController::class, 'store'])->middleware('throttle:player-registration')->name('register.store');
        Route::get('cadastro/confira-seu-email', [RegistrationController::class, 'registered'])->name('registered');
    });

    Route::get('jogadores/{nickname}', [PublicPlayerController::class, 'show'])
        ->where('nickname', '[A-Za-z0-9._-]{1,40}')
        ->middleware('throttle:60,1,club-players-show')
        ->name('players.show');

    Route::middleware(['auth', 'verified', 'player'])->group(function () {
        Route::get('perfil', [PlayerProfileController::class, 'edit'])->name('profile.edit');
        Route::patch('perfil', [PlayerProfileController::class, 'update'])->middleware('throttle:20,1,club-profile-update')->name('profile.update');
        Route::get('partidas', [PlayerMatchesController::class, 'index'])->name('matches.index');
        Route::get('campeonatos', [PlayerTournamentsController::class, 'index'])->name('tournaments.index');
        Route::post('campeonatos/avisos', [PlayerTournamentsController::class, 'read'])->middleware('throttle:30,1,club-tournaments-read')->name('tournaments.read');
        Route::get('conta', [PlayerAccountController::class, 'edit'])->name('account.edit');
        Route::patch('conta', [PlayerAccountController::class, 'update'])->middleware('throttle:10,1,club-account-update')->name('account.update');
        Route::put('conta/senha', [PlayerAccountController::class, 'updatePassword'])->middleware('throttle:6,1,club-account-password')->name('account.password');
        Route::delete('conta', [PlayerAccountController::class, 'destroy'])->middleware('throttle:6,1,club-account-destroy')->name('account.destroy');
    });
});
