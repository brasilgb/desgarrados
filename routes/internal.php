<?php

declare(strict_types=1);

use App\Http\Controllers\Internal\GameServerController;
use Illuminate\Support\Facades\Route;

/*
 * Calls of the game server. No session, no cookies: every request is signed (VerifyGameServer). Reverse
 * proxies should also refuse /internal/* from outside.
 */
Route::get('ping', [GameServerController::class, 'ping'])->name('ping');
Route::post('tickets', [GameServerController::class, 'redeem'])->name('tickets.redeem');
Route::get('rooms', [GameServerController::class, 'active'])->name('rooms.active');
Route::get('rooms/{room}', [GameServerController::class, 'room'])->whereUuid('room')->name('rooms.show');
Route::post('states', [GameServerController::class, 'states'])->name('rooms.states');
Route::get('lobby', [GameServerController::class, 'lobby'])->name('lobby');
Route::post('abandoned', [GameServerController::class, 'abandoned'])->name('lobby.abandoned');
Route::post('start', [GameServerController::class, 'start'])->name('matches.start');
Route::post('commit', [GameServerController::class, 'commit'])->name('matches.commit');
