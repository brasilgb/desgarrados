<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Games\IssueConnectionTicket;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Enums\PlayerReportStatus;
use App\Enums\UserRole;
use App\Models\AdminAuditLog;
use App\Models\GameConnectionTicket;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Models\PlayerReport;
use App\Models\User;
use App\Notifications\NicknameReplaced;
use App\Support\Games\GameParticipant;
use App\Support\Games\InternalSignature;
use App\Support\Games\LobbyPass;
use App\Support\Games\Multiplayer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** DESG-12: the hall, the declaration of age and the reports, seen from Laravel. */
class GamesLobbyTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'test-secret-test-secret-test-secret-00';

    private const PUBLIC = ['game' => 'truco-gaucho', 'target' => 12, 'flor' => true, 'visibility' => 'public'];

    /** @var list<string> What the game server would answer: tables whose host is there. */
    private array $open = [];

    protected function setUp(): void
    {
        parent::setUp();
        config(['games.server.secret' => self::SECRET, 'games.server.public_url' => 'ws://games.test/mesa']);
        Http::fake([
            '*/internal/stats' => Http::response(['ready' => true, 'players' => 4]),
            '*/internal/refresh' => Http::response(['ok' => true]),
            '*/internal/lobby' => fn () => Http::response(['tables' => $this->open]),
        ]);
        Http::preventStrayRequests();
        app(Multiplayer::class)->setEnabled(true);
        app(Multiplayer::class)->setLobbyEnabled(true);
    }

    private function player(string $nickname, bool $adult = true): User
    {
        return User::factory()->player(['nickname' => $nickname, 'adult_declared_at' => $adult ? now() : null])->create();
    }

    /** @param array<string, mixed> $config */
    private function table(User $host, array $config = []): GameRoom
    {
        $this->actingAs($host)->post('/jogos/mesas', [...self::PUBLIC, ...$config])->assertSessionHasNoErrors()->assertSessionMissing('error');
        $room = GameRoom::query()->latest('id')->firstOrFail();
        $this->open[] = $room->uuid;

        return $room;
    }

    /** @param array<string, mixed> $data */
    private function internal(string $method, string $path, array $data = []): TestResponse
    {
        $body = $data === [] ? '' : (string) json_encode($data);
        $timestamp = (string) now()->getTimestamp();

        return $this->call($method, $path, [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_GAMES_TIMESTAMP' => $timestamp, 'HTTP_X_GAMES_SIGNATURE' => InternalSignature::sign(self::SECRET, $timestamp, $method, $path, $body),
        ], $body);
    }

    private function start(GameRoom $room): TestResponse
    {
        return $this->internal('POST', '/internal/jogos/start', ['room' => $room->uuid, 'match' => $room->currentMatch()->first()->uuid, 'rematch' => false, 'seed' => str_repeat('ab', 32), 'first_seat' => 0, 'module_version' => '1.0.0']);
    }

    public function test_anyone_sees_the_hall_but_only_player_accounts_sit(): void
    {
        $room = $this->table($this->player('anfitriao'));
        $this->post('/logout');

        $this->get('/jogos/salao')->assertOk()->assertHeaderMissing('X-Robots-Tag')
            ->assertInertia(fn ($page) => $page->component('portal/games/lobby')->where('status', 'available')->where('access', 'guest')->where('myTable', null));
        $this->postJson('/jogos/salao/conexao')->assertOk()->assertJsonPath('pass', null)->assertJsonPath('url', 'ws://games.test/mesa');
        $this->post("/jogos/salao/mesas/{$room->uuid}", ['adult' => true])->assertRedirect('/login');
        $this->post('/jogos/salao/entrada-rapida', ['adult' => true])->assertRedirect('/login');
        $this->post('/jogos/mesas', self::PUBLIC)->assertRedirect('/login');

        $unverified = User::factory()->player(['nickname' => 'sem.email'])->create(['email_verified_at' => null]);
        $this->actingAs($unverified)->post("/jogos/salao/mesas/{$room->uuid}", ['adult' => true])->assertRedirect('/email/verify');
        $this->assertSame(1, GameMatchPlayer::query()->count());
    }

    public function test_a_public_table_has_no_invite_and_warns_the_game_server(): void
    {
        $host = $this->player('anfitriao');
        $room = $this->table($host, ['target' => 24, 'flor' => false]);

        $this->assertSame([GameRoomVisibility::Public, null, null], [$room->visibility, $room->invite_hash, $room->invite_code]);
        $this->assertFalse($room->inviteIsOpen());
        $this->actingAs($host)->get("/jogos/mesas/{$room->uuid}")->assertInertia(fn ($page) => $page->where('room.public', true)->where('room.invite', null));
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/internal/refresh') && $request['lobby'] === true);
        $this->get('/jogos/salao')->assertInertia(fn ($page) => $page->where('myTable', $room->uuid)->where('access', 'allowed'));
    }

    public function test_repeating_the_creation_returns_the_same_table_and_there_is_one_at_a_time(): void
    {
        $host = $this->player('anfitriao');
        $room = $this->table($host);
        $this->actingAs($host)->post('/jogos/mesas', self::PUBLIC)->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->actingAs($host)->post('/jogos/mesas', [...self::PUBLIC, 'target' => 24])->assertSessionHasErrors('game');
        $this->assertSame(1, GameRoom::query()->count());

        $other = $this->table($this->player('outro'));
        $this->actingAs($host)->post("/jogos/salao/mesas/{$other->uuid}")->assertSessionHasErrors('game');
        // A private table with a friend is another matter.
        $this->actingAs($host)->post('/jogos/mesas', [...self::PUBLIC, 'visibility' => 'private'])->assertSessionHasNoErrors();
        $this->assertNotNull(GameRoom::query()->latest('id')->first()?->invite_hash);
    }

    public function test_only_one_takes_the_last_seat(): void
    {
        $room = $this->table($this->player('anfitriao'));
        $first = $this->player('primeiro');
        $this->actingAs($first)->post("/jogos/salao/mesas/{$room->uuid}")->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->actingAs($first)->post("/jogos/salao/mesas/{$room->uuid}")->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->actingAs($this->player('segundo'))->post("/jogos/salao/mesas/{$room->uuid}")->assertSessionHas('error');

        $this->assertSame(['anfitriao', 'primeiro'], $room->currentMatch()->first()->players()->pluck('nickname')->all());
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/internal/refresh') && $request['rooms'] === [$room->uuid] && $request['lobby'] === true);
        $this->actingAs($this->player('terceiro'))->get("/jogos/mesas/{$room->uuid}")->assertNotFound();
    }

    public function test_private_tables_do_not_exist_for_the_hall(): void
    {
        $private = $this->table($this->player('reservado'), ['visibility' => 'private']);
        $stranger = $this->player('estranho');

        $this->actingAs($stranger)->post("/jogos/salao/mesas/{$private->uuid}")->assertNotFound();
        $this->actingAs($stranger)->post('/jogos/salao/mesas/'.Str::uuid())->assertNotFound();
        // Even if the game server named it by mistake.
        $this->actingAs($stranger)->post('/jogos/salao/entrada-rapida')->assertSessionHas('error');
        $this->actingAs($stranger)->post("/jogos/mesas/{$private->uuid}/denuncia", ['seat' => 0, 'reason' => 'offensive'])->assertNotFound();
        $this->assertSame(1, $private->currentMatch()->first()->players()->count());

        $snapshot = $this->internal('GET', '/internal/jogos/lobby')->assertOk()->assertJsonPath('tables', [])->assertJsonPath('playing', 0);
        $this->assertStringNotContainsString($private->uuid, (string) $snapshot->getContent());
    }

    public function test_quick_entry_respects_the_preferences_and_the_order(): void
    {
        $this->table($this->player('doze.com'));
        $wanted = $this->table($this->player('vinte.sem'), ['target' => 24, 'flor' => false]);
        $later = $this->table($this->player('vinte.depois'), ['target' => 24, 'flor' => false]);
        $absent = $this->table($this->player('foi.embora'), ['target' => 24]);
        $this->open = array_values(array_diff($this->open, [$absent->uuid]));

        $player = $this->player('visitante');
        $this->actingAs($player)->post('/jogos/salao/entrada-rapida', ['target' => 24, 'flor' => true])->assertSessionHas('error');
        $this->actingAs($player)->post('/jogos/salao/entrada-rapida', ['target' => 13])->assertSessionHasErrors('target');
        $this->actingAs($player)->post('/jogos/salao/entrada-rapida', ['target' => 24, 'flor' => null])->assertRedirect("/jogos/mesas/{$wanted->uuid}");
        // The first is full now: the next person goes to the second.
        $this->actingAs($this->player('outra.visita'))->post('/jogos/salao/entrada-rapida', ['target' => 24])->assertRedirect("/jogos/mesas/{$later->uuid}");
        $this->actingAs($wanted->creator->user)->post('/jogos/salao/entrada-rapida', [])->assertSessionHasErrors('game');
    }

    public function test_the_visitor_frees_the_seat_and_the_host_ends_the_table(): void
    {
        [$host, $visitor] = [$this->player('anfitriao'), $this->player('visitante')];
        $room = $this->table($host);
        $this->actingAs($visitor)->post("/jogos/salao/mesas/{$room->uuid}");
        $match = $room->currentMatch()->first();
        app(IssueConnectionTicket::class)->handle($match->players()->where('seat', 1)->first());

        $this->actingAs($visitor)->post("/jogos/mesas/{$room->uuid}/cancelar")->assertRedirect('/jogos/salao');
        $this->assertSame([1, 0, GameMatchStatus::Waiting], [$match->players()->count(), GameConnectionTicket::query()->count(), $match->refresh()->status]);
        $this->actingAs($visitor)->postJson("/jogos/mesas/{$room->uuid}/conexao")->assertNotFound();

        $this->actingAs($this->player('outro'))->post("/jogos/salao/mesas/{$room->uuid}")->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->actingAs($host)->post("/jogos/mesas/{$room->uuid}/cancelar")->assertRedirect('/jogos/salao');
        $this->assertSame(GameEndReason::Cancelled, $match->refresh()->end_reason);
    }

    public function test_the_game_server_clears_who_is_not_there_but_never_a_match_that_started(): void
    {
        $room = $this->table($this->player('anfitriao'));
        $visitor = $this->player('visitante');
        $this->actingAs($visitor)->post("/jogos/salao/mesas/{$room->uuid}");
        $abandoned = fn (GameRoom $room, ?string $key) => $this->internal('POST', '/internal/jogos/abandoned', ['room' => $room->uuid, 'visitor' => $key])->assertOk()->json('done');
        $key = GameMatchPlayer::keyOf($visitor->playerProfile->id);

        $this->assertFalse($abandoned($room, str_repeat('0', 32)), 'someone else is sitting there now');
        $this->assertTrue($abandoned($room, $key));
        $this->assertFalse($abandoned($room, $key));

        $this->actingAs($visitor)->post("/jogos/salao/mesas/{$room->uuid}");
        $this->start($room)->assertOk();
        $this->assertFalse($abandoned($room, $key));
        $this->assertFalse($abandoned($room, null));
        $this->assertSame(GameMatchStatus::Playing, $room->currentMatch()->first()->status);

        $alone = $this->table($this->player('sozinho'));
        $this->assertTrue($abandoned($alone, null));
        $this->assertSame(GameEndReason::Expired, $alone->currentMatch()->first()->end_reason);
        $private = $this->table($this->player('reservado'), ['visibility' => 'private']);
        $this->assertFalse($abandoned($private, null), 'private tables wait for the whole invite');
        $this->postJson('/internal/jogos/abandoned', ['room' => $room->uuid, 'visitor' => null])->assertNotFound();
    }

    public function test_the_snapshot_has_only_what_the_hall_shows(): void
    {
        $waiting = $this->table($this->player('esperando'));
        $playing = $this->table($this->player('jogando'), ['target' => 24]);
        $visitor = $this->player('segredo');
        $this->actingAs($visitor)->post("/jogos/salao/mesas/{$playing->uuid}");
        $this->start($playing);

        $answer = $this->internal('GET', '/internal/jogos/lobby')->assertOk()->assertJsonPath('open', true)->assertJsonPath('playing', 1)->assertJsonCount(2, 'tables')
            ->assertJsonPath('tables.0.room', $waiting->uuid)->assertJsonPath('tables.0.host', 'esperando')->assertJsonPath('tables.0.visitors', [])->assertJsonPath('tables.0.open', 1)
            ->assertJsonPath('tables.1.status', 'playing')->assertJsonPath('tables.1.visitors', [GameMatchPlayer::keyOf($visitor->playerProfile->id)])->assertJsonPath('tables.1.open', 0);
        foreach (['seed', 'segredo', '@', 'score', 'invite'] as $private) {
            $this->assertStringNotContainsString($private, (string) $answer->getContent());
        }

        $this->internal('POST', '/internal/jogos/commit', ['items' => [['match' => $playing->currentMatch()->first()->uuid, 'finish' => ['reason' => 'forfeit', 'winner' => 0, 'score' => [3, 1]]]]]);
        $this->internal('GET', '/internal/jogos/lobby')->assertJsonPath('playing', 0)->assertJsonPath('tables.1.status', 'ended');
        $this->internal('POST', '/internal/jogos/start', ['room' => $playing->uuid, 'match' => $playing->currentMatch()->first()->uuid, 'rematch' => true, 'seed' => str_repeat('cd', 32), 'first_seat' => 1, 'module_version' => '1.0.0'])->assertOk();
        $this->internal('GET', '/internal/jogos/lobby')->assertJsonCount(2, 'tables')->assertJsonPath('tables.1.status', 'playing');
        $this->travel(61)->minutes();
        $this->internal('GET', '/internal/jogos/lobby')->assertJsonCount(1, 'tables');
        $this->getJson('/internal/jogos/lobby')->assertNotFound();
    }

    public function test_the_pass_is_signed_expires_and_hides_the_account(): void
    {
        // Same vector as in services/game-server/tests/lobby.test.ts.
        $this->assertSame('627dc64f74ea6b66219b1a7535c40746d98bb87930da4742a6b0d90797237000', LobbyPass::sign(str_repeat('s', 40), str_repeat('a', 32).'.1765800000'));
        $player = $this->player('visitante');
        $pass = $this->actingAs($player)->postJson('/jogos/salao/conexao')->assertOk()->assertHeader('Cache-Control', 'no-store, private')->json('pass');
        [$key, $expires, $signature] = explode('.', $pass);
        $this->assertSame([GameMatchPlayer::keyOf($player->playerProfile->id), now()->addMinutes(10)->getTimestamp()], [$key, (int) $expires]);
        $this->assertSame(LobbyPass::sign(self::SECRET, "{$key}.{$expires}"), $signature);

        app(Multiplayer::class)->setLobbyEnabled(false);
        $this->postJson('/jogos/salao/conexao')->assertStatus(410);
    }

    public function test_online_tables_ask_for_the_declaration_of_age_once_per_account(): void
    {
        $young = $this->player('sem.declarar', adult: false);
        $public = $this->table($this->player('anfitriao'));
        foreach (['/jogos/mesas' => self::PUBLIC, "/jogos/salao/mesas/{$public->uuid}" => [], '/jogos/salao/entrada-rapida' => []] as $path => $data) {
            $this->actingAs($young)->post($path, $data)->assertSessionHasErrors('adult');
            $this->actingAs($young)->post($path, [...$data, 'adult' => false])->assertSessionHasErrors('adult');
        }
        $this->assertNull($young->playerProfile->refresh()->adult_declared_at);

        $this->actingAs($young)->get('/jogos/salao')->assertInertia(fn ($page) => $page->where('adultDeclared', false));
        $this->actingAs($young)->post("/jogos/salao/mesas/{$public->uuid}", ['adult' => true])->assertRedirect("/jogos/mesas/{$public->uuid}");
        $declared = $young->playerProfile->refresh()->adult_declared_at;
        $this->assertNotNull($declared);
        $this->assertNotNull($public->currentMatch()->first()->players()->where('seat', 1)->first()->adult_declared_at);

        $this->travel(5)->minutes();
        $this->actingAs($young)->post('/jogos/mesas', [...self::PUBLIC, 'visibility' => 'private'])->assertSessionHasNoErrors();
        $this->assertTrue($declared->equalTo($young->playerProfile->refresh()->adult_declared_at));
    }

    public function test_guests_declare_at_every_table_and_the_computer_asks_for_nothing(): void
    {
        $room = $this->table($this->player('anfitriao'), ['visibility' => 'private']);
        $this->post('/logout');
        $this->get("/jogos/convite/{$room->invite_code}")->assertInertia(fn ($page) => $page->where('adultDeclared', false));
        $this->post("/jogos/convite/{$room->invite_code}", ['nickname' => 'visita.nova'])->assertSessionHasErrors('adult');
        $this->assertSame(1, GameMatchPlayer::query()->count());
        $this->post("/jogos/convite/{$room->invite_code}", ['nickname' => 'visita.nova', 'adult' => true])->assertSessionHasNoErrors();
        $this->assertNotNull(GameMatchPlayer::query()->where('is_guest', true)->first()->adult_declared_at);
        $this->get('/jogos/truco-gaucho')->assertOk()->assertInertia(fn ($page) => $page->missing('adultDeclared'));
    }

    public function test_the_switch_closes_the_hall_and_leaves_the_rest_alone(): void
    {
        $waiting = $this->table($this->player('esperando'));
        $playing = $this->table($this->player('jogando'));
        $this->actingAs($this->player('visitante'))->post("/jogos/salao/mesas/{$playing->uuid}");
        $this->start($playing);
        $private = $this->table($this->player('reservado'), ['visibility' => 'private']);

        $editor = User::factory()->create(['role' => UserRole::Editor]);
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $this->actingAs($editor)->put('/admin/mesas/salao', ['enabled' => false])->assertForbidden();
        $this->actingAs($admin)->put('/admin/mesas/salao', ['enabled' => false])->assertSessionHas('success');
        $this->assertSame(1, AdminAuditLog::query()->where('action', 'games.lobby_disabled')->count());
        $this->assertSame([GameMatchStatus::Cancelled, GameMatchStatus::Playing, GameMatchStatus::Waiting], array_map(fn (GameRoom $room) => $room->currentMatch()->first()->status, [$waiting, $playing, $private]));

        $player = $this->player('atrasado');
        $this->actingAs($player)->get('/jogos/salao')->assertOk()->assertInertia(fn ($page) => $page->where('status', 'disabled')->missing('portalSettings.'.Multiplayer::LOBBY_ENABLED));
        $this->actingAs($player)->post('/jogos/mesas', self::PUBLIC)->assertSessionHas('error');
        $this->actingAs($player)->post('/jogos/salao/entrada-rapida')->assertSessionHas('error');
        $this->actingAs($player)->post('/jogos/mesas', [...self::PUBLIC, 'visibility' => 'private'])->assertSessionMissing('error')->assertSessionHasNoErrors();
        $this->internal('GET', '/internal/jogos/lobby')->assertJsonPath('open', false);

        // The hall needs the online tables.
        app(Multiplayer::class)->setLobbyEnabled(true);
        app(Multiplayer::class)->setEnabled(false);
        $this->assertFalse(app(Multiplayer::class)->lobbyEnabled());
    }

    public function test_reports_are_one_per_person_and_never_about_oneself(): void
    {
        $host = $this->player('nome.feio');
        $room = $this->table($host);
        $path = "/jogos/mesas/{$room->uuid}/denuncia";
        $this->post('/logout');
        $this->post($path, ['seat' => 0, 'reason' => 'offensive'])->assertNotFound();

        $this->actingAs($host)->post($path, ['seat' => 0, 'reason' => 'offensive'])->assertNotFound();
        $reporter = $this->player('denunciante');
        $this->actingAs($reporter)->post($path, ['seat' => 0])->assertSessionHasErrors('reason');
        $this->actingAs($reporter)->post($path, ['seat' => 0, 'reason' => 'porque sim'])->assertSessionHasErrors('reason');
        $this->actingAs($reporter)->post($path, ['seat' => 1, 'reason' => 'offensive'])->assertNotFound();
        foreach (['offensive', 'impersonation'] as $reason) {
            $this->actingAs($reporter)->post($path, ['seat' => 0, 'reason' => $reason])->assertSessionHas('success');
        }
        $this->assertSame(1, PlayerReport::query()->count());
        $this->assertStringNotContainsString('denunciante', (string) PlayerReport::query()->first()?->toJson());
    }

    public function test_guests_report_and_are_reported_only_at_their_own_private_table(): void
    {
        $host = $this->player('anfitriao');
        $room = $this->table($host, ['visibility' => 'private']);
        $this->post('/logout');
        $cookie = $this->post("/jogos/convite/{$room->invite_code}", ['nickname' => 'visita.feia', 'adult' => true])->getCookie(GameParticipant::COOKIE);
        $this->withCookie(GameParticipant::COOKIE, (string) $cookie->getValue())->post("/jogos/mesas/{$room->uuid}/denuncia", ['seat' => 0, 'reason' => 'offensive'])->assertSessionHas('success');
        $this->flushSession();
        $this->withCookie(GameParticipant::COOKIE, '')->actingAs($host)->post("/jogos/mesas/{$room->uuid}/denuncia", ['seat' => 1, 'reason' => 'advertising'])->assertSessionHas('success');

        $this->assertSame([[null, $host->playerProfile->id], [$host->playerProfile->id, null]], PlayerReport::query()->orderBy('id')->get()->map(fn (PlayerReport $report) => [$report->reporter_id, $report->reported_id])->all());

        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $guest = PlayerReport::query()->whereNull('reported_id')->firstOrFail();
        $this->actingAs($admin)->post("/admin/mesas/denuncias/{$guest->id}", ['decision' => 'suspended', 'reason' => 'Nome'])->assertSessionHas('error');
        $this->actingAs($admin)->post("/admin/mesas/denuncias/{$guest->id}", ['decision' => 'renamed'])->assertSessionHas('success');
        $this->assertMatchesRegularExpression('/^visita\d+$/', GameMatchPlayer::query()->where('is_guest', true)->firstOrFail()->nickname);
    }

    public function test_a_refused_nickname_leaves_the_tables_and_cannot_come_back(): void
    {
        Notification::fake();
        $host = $this->player('nome.feio');
        $room = $this->table($host);
        foreach (['um', 'dois'] as $name) {
            $this->actingAs($this->player("denunciante.{$name}"))->post("/jogos/mesas/{$room->uuid}/denuncia", ['seat' => 0, 'reason' => 'offensive']);
        }
        $editor = User::factory()->create(['role' => UserRole::Editor]);
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $report = PlayerReport::query()->firstOrFail();
        $this->actingAs($editor)->post("/admin/mesas/denuncias/{$report->id}", ['decision' => 'renamed'])->assertForbidden();
        $this->actingAs($admin)->get('/admin/mesas')->assertInertia(fn ($page) => $page->where('reports.total', 1)->where('reports.items.0.nickname', 'nome.feio')->where('reports.items.0.reasons.0.total', 2)->where('server.players', 4)->where('counts.waiting_public', 1)->missing('reports.items.0.reporter'));
        $this->actingAs($admin)->post("/admin/mesas/denuncias/{$report->id}", ['decision' => 'pending'])->assertSessionHasErrors('decision');
        $this->actingAs($admin)->post("/admin/mesas/denuncias/{$report->id}", ['decision' => 'renamed'])->assertSessionHas('success');
        $this->actingAs($admin)->post("/admin/mesas/denuncias/{$report->id}", ['decision' => 'dismissed'])->assertSessionHas('error');

        $this->assertSame(2, PlayerReport::query()->where('status', PlayerReportStatus::Renamed)->count());
        $neutral = $host->playerProfile->refresh()->nickname;
        $this->assertMatchesRegularExpression('/^vivente\d+$/', $neutral);
        $this->assertSame($neutral, $room->currentMatch()->first()->players()->first()->nickname);
        Notification::assertSentTo($host, NicknameReplaced::class);
        $log = AdminAuditLog::query()->where('action', 'games.report_renamed')->firstOrFail();
        $this->assertSame([2, $host->id], [$log->properties['reports'], $log->subject_id]);
        $this->assertStringNotContainsString('nome.feio', (string) json_encode($log->properties));

        $profile = ['show_location' => false, 'is_public' => true];
        $this->actingAs($host)->patch('/clube/perfil', ['nickname' => 'Nome-Feio', ...$profile])->assertSessionHasErrors('nickname');
        $this->actingAs($host)->patch('/clube/perfil', ['nickname' => 'nome.bonito', ...$profile])->assertSessionHasNoErrors();
    }

    public function test_suspending_from_a_report_frees_the_seat_of_a_visitor(): void
    {
        $room = $this->table($this->player('anfitriao'));
        $visitor = $this->player('visita.feia');
        $this->actingAs($visitor)->post("/jogos/salao/mesas/{$room->uuid}");
        $this->actingAs($this->player('denunciante'))->post("/jogos/mesas/{$room->uuid}/denuncia", ['seat' => 1, 'reason' => 'offensive']);
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $report = PlayerReport::query()->firstOrFail();

        $this->actingAs($admin)->post("/admin/mesas/denuncias/{$report->id}", ['decision' => 'suspended'])->assertSessionHasErrors('reason');
        $this->actingAs($admin)->post("/admin/mesas/denuncias/{$report->id}", ['decision' => 'suspended', 'reason' => 'Apelido ofensivo'])->assertSessionHas('success');

        $this->assertFalse($visitor->refresh()->is_active);
        $match = $room->currentMatch()->first();
        $this->assertSame([GameMatchStatus::Waiting, 1], [$match->status, $match->players()->count()], 'the host keeps the table');
        $this->actingAs($visitor)->post("/jogos/salao/mesas/{$room->uuid}")->assertRedirect('/login');
    }

    public function test_retention_and_account_deletion_reach_the_reports(): void
    {
        [$reported, $reporter, $other] = [$this->player('denunciado'), $this->player('denunciante'), $this->player('outro')];
        $first = $this->table($reported);
        $this->actingAs($reporter)->post("/jogos/mesas/{$first->uuid}/denuncia", ['seat' => 0, 'reason' => 'offensive']);
        $second = $this->table($other);
        $this->actingAs($reporter)->post("/jogos/mesas/{$second->uuid}/denuncia", ['seat' => 0, 'reason' => 'advertising']);
        $key = GameMatchPlayer::keyOf($reporter->playerProfile->id);

        $this->actingAs($reporter)->delete('/clube/conta', ['password' => 'password'])->assertRedirect('/jogos');
        $this->assertSame([2, 0, 0], [PlayerReport::query()->count(), PlayerReport::query()->whereNotNull('reporter_id')->count(), PlayerReport::query()->where('reporter_key', $key)->count()]);
        $this->actingAs($reported)->delete('/clube/conta', ['password' => 'password'])->assertRedirect('/jogos');
        $this->assertSame(['outro'], PlayerReport::query()->pluck('nickname')->all());

        $this->travel(40)->days();
        $this->artisan('games:prune')->assertSuccessful();
        $this->assertSame(1, PlayerReport::query()->count(), 'a report still waiting is never deleted');
        PlayerReport::query()->update(['status' => 'dismissed', 'resolved_at' => now()->subDays(29)]);
        $this->artisan('games:prune');
        $this->assertSame(1, PlayerReport::query()->count());
        $this->travel(2)->days();
        $this->artisan('games:prune');
        $this->assertSame(0, PlayerReport::query()->count());
    }
}
