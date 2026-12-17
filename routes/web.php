<?php

use App\Http\Controllers\ContactMessageController;
use App\Http\Controllers\CulturalRegionController;
use App\Http\Controllers\EventSubmissionController;
use App\Http\Controllers\FlavorsController;
use App\Http\Controllers\FreeFeatureController;
use App\Http\Controllers\Games\GameInviteController;
use App\Http\Controllers\Games\GameRoomController;
use App\Http\Controllers\Games\LobbyController;
use App\Http\Controllers\Games\PlayerReportController;
use App\Http\Controllers\Games\RankingController;
use App\Http\Controllers\LegalDocumentController;
use App\Http\Controllers\MyRegionController;
use App\Http\Controllers\PortalController;
use App\Http\Controllers\ProductionGuideController;
use App\Http\Controllers\RegionalEventController;
use App\Http\Controllers\RegionalHubController;
use App\Http\Controllers\RuralCalendarController;
use App\Http\Controllers\SearchSuggestionController;
use App\Http\Controllers\SeoController;
use App\Http\Controllers\SitePageController;
use App\Http\Controllers\StoryContributionController;
use App\Http\Controllers\SupportController;
use App\Http\Controllers\Tournaments\EntryController as TournamentEntryController;
use App\Http\Controllers\Tournaments\TournamentController;
use App\Http\Middleware\EnsureEventFormIsOpen;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', [PortalController::class, 'index'])->name('home');
Route::get('/sitemap.xml', [SeoController::class, 'sitemap'])->name('sitemap');
Route::get('/robots.txt', [SeoController::class, 'robots'])->name('robots');
Route::get('/ads.txt', [SeoController::class, 'adsTxt'])->name('ads-txt');
Route::get('/nossa-terra', RegionalHubController::class)->name('nossa-terra');
Route::get('/nossa-terra/ferramentas/{slug}', [RegionalHubController::class, 'tool'])->name('regional-tools.show');
Route::get('/ferramentas', [FreeFeatureController::class, 'tools'])->name('tools.index');
Route::get('/ferramentas/{slug}', [FreeFeatureController::class, 'tool'])->name('tools.show');
Route::get('/jogos', [FreeFeatureController::class, 'games'])->name('games.index');
// Online tables (DESG-10) and the public hall (DESG-12). Declared before /jogos/{slug}.
Route::prefix('jogos')->name('games.')->group(function () {
    Route::get('salao', [LobbyController::class, 'show'])->name('lobby');
    Route::post('salao/conexao', [LobbyController::class, 'connection'])->middleware('throttle:30,1,games-lobby-connection')->name('lobby.connection');
    Route::middleware(['auth', 'verified', 'player', 'throttle:20,1,games-lobby-join'])->group(function () {
        Route::post('salao/entrada-rapida', [LobbyController::class, 'quick'])->name('lobby.quick');
        Route::post('salao/mesas/{room}', [LobbyController::class, 'join'])->whereUuid('room')->name('lobby.join');
    });
    Route::post('mesas/{room}/denuncia', [PlayerReportController::class, 'store'])->whereUuid('room')->middleware('throttle:10,10,games-reports')->name('rooms.report');
    Route::get('classificacao', [RankingController::class, 'show'])->middleware('throttle:60,1,games-ranking')->name('ranking');
    Route::get('mesas/nova', [GameRoomController::class, 'create'])->name('rooms.create');
    Route::post('mesas', [GameRoomController::class, 'store'])->middleware(['auth', 'verified', 'player', 'throttle:10,1,games-rooms-store'])->name('rooms.store');
    Route::get('mesas/{room}', [GameRoomController::class, 'show'])->whereUuid('room')->name('rooms.show');
    Route::post('mesas/{room}/conexao', [GameRoomController::class, 'ticket'])->whereUuid('room')->middleware('throttle:30,1,games-rooms-ticket')->name('rooms.ticket');
    Route::post('mesas/{room}/cancelar', [GameRoomController::class, 'cancel'])->whereUuid('room')->middleware('throttle:20,1,games-rooms-cancel')->name('rooms.cancel');
    Route::post('mesas/{room}/lugar', [GameRoomController::class, 'move'])->whereUuid('room')->middleware('throttle:20,1,games-rooms-seat')->name('rooms.seat');
    Route::post('mesas/{room}/parceiro', [GameRoomController::class, 'partner'])->whereUuid('room')->middleware('throttle:10,1,games-rooms-partner')->name('rooms.partner');
    Route::get('convite/{code}', [GameInviteController::class, 'show'])->where('code', '[A-Za-z0-9]{43}')->middleware('throttle:30,1,games-invites-show')->name('invites.show');
    Route::post('convite/{code}', [GameInviteController::class, 'join'])->where('code', '[A-Za-z0-9]{43}')->middleware('throttle:10,1,games-invites-join')->name('invites.join');
});
// Championships (DESG-15).
Route::prefix('jogos/campeonatos')->name('tournaments.')->group(function () {
    Route::get('/', [TournamentController::class, 'index'])->name('index');
    Route::middleware(['auth', 'verified', 'player', 'throttle:30,1,tournaments-player'])->group(function () {
        Route::post('convites/{invitation}/aceitar', [TournamentEntryController::class, 'accept'])->whereNumber('invitation')->name('invitations.accept');
        Route::post('convites/{invitation}/recusar', [TournamentEntryController::class, 'decline'])->whereNumber('invitation')->name('invitations.decline');
        Route::post('confrontos/{pairing}/presenca', [TournamentEntryController::class, 'present'])->whereNumber('pairing')->name('present');
        Route::post('{tournament}/inscricao', [TournamentEntryController::class, 'store'])->name('entries.store');
        Route::put('{tournament}/parceiro', [TournamentEntryController::class, 'partner'])->middleware('throttle:10,10,tournaments-partner')->name('entries.partner');
        Route::delete('{tournament}/inscricao', [TournamentEntryController::class, 'destroy'])->name('entries.destroy');
    });
    Route::get('{tournament}', [TournamentController::class, 'show'])->name('show');
    Route::get('{tournament}/regulamento/{version}', [TournamentController::class, 'rules'])->whereNumber('version')->name('rules');
});
Route::get('/jogos/{slug}', [FreeFeatureController::class, 'game'])->name('games.show');
Route::get('/busca/sugestoes', SearchSuggestionController::class)->middleware('throttle:60,1,search-suggestions')->name('search.suggestions');
Route::get('/minha-regiao', MyRegionController::class)->name('my-region');
Route::get('/calendario-rural', [RuralCalendarController::class, 'index'])->name('rural-calendar.index');
Route::get('/localidades/municipios', [RuralCalendarController::class, 'municipalities'])->name('localities.municipalities');
Route::post('/calendario-rural/localizacao', [RuralCalendarController::class, 'reverseGeocode'])->middleware('throttle:5,1,rural-calendar-reverse-geocode')->name('rural-calendar.reverse-geocode');
Route::get('/agenda-regional', [RegionalEventController::class, 'index'])->name('regional-events.index');
Route::get('/agenda-regional/{event:slug}/calendario.ics', [RegionalEventController::class, 'calendar'])->middleware('throttle:60,1,agenda-ics')->name('regional-events.calendar');
Route::get('/agenda-regional/{event:slug}', [RegionalEventController::class, 'show'])->name('regional-events.show');
Route::get('/agenda-regional/{event:slug}/corrigir', [EventSubmissionController::class, 'correct'])->middleware(EnsureEventFormIsOpen::class)->name('regional-events.correct');
Route::post('/agenda-regional/{event:slug}/corrigir', [EventSubmissionController::class, 'storeCorrection'])->middleware([EnsureEventFormIsOpen::class, 'throttle:20,1,agenda-envios'])->name('regional-events.correct.store');
// "Divulgue seu evento" (DESG-23). The finer limits, per IP and per e-mail, are in SubmitEvent.
Route::prefix('divulgue-seu-evento')->name('event-submissions.')->group(function () {
    Route::get('/', [EventSubmissionController::class, 'create'])->middleware(EnsureEventFormIsOpen::class)->name('create');
    Route::post('/', [EventSubmissionController::class, 'store'])->middleware([EnsureEventFormIsOpen::class, 'throttle:20,1,agenda-envios'])->name('store');
    Route::get('verifique-seu-email', [EventSubmissionController::class, 'pending'])->name('pending');
    Route::post('reenviar', [EventSubmissionController::class, 'resend'])->middleware('throttle:20,1,agenda-envios')->name('resend');
    Route::get('confirmar', [EventSubmissionController::class, 'confirm'])->name('confirm');
    Route::post('confirmar', [EventSubmissionController::class, 'storeConfirmation'])->middleware('throttle:20,1,agenda-confirmacao')->name('confirm.store');
    Route::get('recebido', [EventSubmissionController::class, 'received'])->name('received');
});
Route::get('/nossa-terra/producao', [ProductionGuideController::class, 'index'])->name('production-guides.index');
Route::get('/nossa-terra/producao/{guide:slug}', [ProductionGuideController::class, 'show'])->name('production-guides.show');
Route::get('/sabores-da-terra', [FlavorsController::class, 'index'])->name('flavors.index');
Route::get('/sabores-da-terra/categoria/{category}', [FlavorsController::class, 'index'])->where('category', '[a-z0-9-]+')->name('flavors.category');
Route::get('/sabores-da-terra/{slug}', [FlavorsController::class, 'show'])->where('slug', '[a-z0-9-]+')->name('flavors.show');
Route::get('/cultura-regional', [CulturalRegionController::class, 'index'])->name('cultural-region.index');
Route::get('/cultura-regional/{section}', [CulturalRegionController::class, 'index'])->where('section', '[a-z0-9-]+')->name('cultural-region.section');
Route::get('/cadernos/{slug}', [PortalController::class, 'notebook'])->name('notebook.show');
Route::get('/publicacao/{slug}', [PortalController::class, 'show'])->name('publication.show');
Route::get('/contribua', [PortalController::class, 'contribute'])->name('contribute.create');
Route::get('/contribua/obrigado', fn () => Inertia::render('portal/thanks'))->name('contribute.thanks');
Route::post('/contribua', [StoryContributionController::class, 'store'])->middleware('throttle:3,60,contribute-store')->name('contribute.store');
// Voluntary financial support by static Pix (DESG-08.1), separate from the editorial contributions above.
Route::get('/apoie', [SupportController::class, 'index'])->name('support.index');
Route::get('/apoie/qr-code', [SupportController::class, 'qrCode'])->name('support.qr');
Route::get('/colecoes/{slug}', [SitePageController::class, 'collection'])->name('collection.show');
Route::get('/ditados', [SitePageController::class, 'sayings'])->name('sayings.index');
Route::get('/sobre', [SitePageController::class, 'show'])->defaults('slug', 'sobre')->name('pages.about');
Route::get('/proposta-cultural', [SitePageController::class, 'show'])->defaults('slug', 'proposta-cultural')->name('pages.proposal');
Route::get('/direitos-autorais', [SitePageController::class, 'show'])->defaults('slug', 'direitos-autorais')->name('pages.copyright');
Route::get('/contato', [SitePageController::class, 'show'])->defaults('slug', 'contato')->name('pages.contact');
Route::post('/contato', [ContactMessageController::class, 'store'])->middleware('throttle:5,10,pages-contact-store')->name('pages.contact.store');
// The full policy is the official address; the old short page stays reachable for existing links.
Route::get('/privacidade', fn () => redirect('/politica-de-privacidade', 301))->name('pages.privacy');
Route::get('/termos-de-contribuicao', [SitePageController::class, 'show'])->defaults('slug', 'termos-de-contribuicao')->name('pages.terms');
Route::get('/termos-de-uso', [LegalDocumentController::class, 'terms'])->name('legal.terms');
Route::get('/politica-de-privacidade', [LegalDocumentController::class, 'privacy'])->name('legal.privacy');

Route::middleware(['auth', 'verified'])->group(function () {
    // Fortify's "home": each account goes to its own area after login or e-mail verification.
    Route::get('dashboard', fn (Request $request) => match (true) {
        (bool) $request->user()?->canAccessAdmin() => to_route('admin.dashboard'),
        (bool) $request->user()?->isPlayer() => to_route('club.profile.edit'),
        default => to_route('home'),
    })->name('dashboard');
});

require __DIR__.'/club.php';
require __DIR__.'/admin.php';
require __DIR__.'/settings.php';

Route::fallback(fn (Request $request) => $request->is('admin/*') || $request->is('admin')
    ? app(SitePageController::class)->adminNotFound()
    : app(SitePageController::class)->notFound());
