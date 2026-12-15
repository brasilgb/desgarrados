<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Games\IssueConnectionTicket;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\UserRole;
use App\Models\AdminAuditLog;
use App\Models\GameConnectionTicket;
use App\Models\GameMatch;
use App\Models\GameMatchEvent;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Models\PlayerProfile;
use App\Models\PortalSetting;
use App\Models\User;
use App\Support\Games\GameParticipant;
use App\Support\Games\InternalSignature;
use App\Support\Games\Multiplayer;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use LogicException;
use Tests\TestCase;

/** DESG-10: private online tables, seen from Laravel. The game server has its own tests. */
class OnlineGamesTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'test-secret-test-secret-test-secret-00';

    private const CONFIG = ['game' => 'truco-gaucho', 'target' => 12, 'flor' => true];

    protected function setUp(): void
    {
        parent::setUp();
        config(['games.server.secret' => self::SECRET, 'games.server.public_url' => 'ws://games.test/mesa']);
        Http::fake(['*/internal/stats' => Http::response(['ready' => true, 'connections' => 3, 'rooms' => 2, 'redis' => true, 'portal' => true]), '*/internal/refresh' => Http::response(['ok' => true])]);
        Http::preventStrayRequests();
        app(Multiplayer::class)->setEnabled(true);
    }

    private function player(string $nickname, array $user = []): User
    {
        return User::factory()->player(['nickname' => $nickname, 'adult_declared_at' => now()])->create($user);
    }

    private function openRoom(User $host, array $config = []): GameRoom
    {
        $this->actingAs($host)->post('/jogos/mesas', [...self::CONFIG, ...$config])->assertSessionHasNoErrors();

        return GameRoom::query()->latest('id')->firstOrFail();
    }

    /** Room with both seats taken by players. */
    private function fullRoom(?User $host = null, ?User $rival = null): GameRoom
    {
        $host ??= $this->player('dono.da.mesa');
        $rival ??= $this->player('visitante');
        $room = $this->openRoom($host);
        $this->actingAs($rival)->post("/jogos/convite/{$room->invite_code}")->assertRedirect("/jogos/mesas/{$room->uuid}");

        return $room->refresh();
    }

    private function internal(string $method, string $path, array $data = [], array $override = []): TestResponse
    {
        $body = $data === [] ? '' : (string) json_encode($data);
        $timestamp = (string) ($override['timestamp'] ?? now()->getTimestamp());
        $signature = InternalSignature::sign($override['secret'] ?? self::SECRET, $timestamp, $method, $path, $override['signed_body'] ?? $body);

        return $this->call($method, $path, [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_GAMES_TIMESTAMP' => $timestamp, 'HTTP_X_GAMES_SIGNATURE' => $signature,
        ], $body);
    }

    private function start(GameRoom $room, bool $rematch = false): TestResponse
    {
        return $this->internal('POST', '/internal/jogos/start', [
            'room' => $room->uuid, 'match' => $room->currentMatch()->first()->uuid, 'rematch' => $rematch,
            'seed' => str_repeat($rematch ? 'cd' : 'ab', 32), 'first_seat' => 0, 'module_version' => '1.0.0',
        ]);
    }

    private function entry(int $seq, array $overrides = []): array
    {
        return ['seq' => $seq, 'seat' => ($seq + 1) % 2, 'action_id' => "a{$seq}", 'automatic' => false, 'action' => ['type' => 'passo'], 'events' => [['type' => 'passed', 'seat' => 0]], ...$overrides];
    }

    /** @return list<string> */
    private function commit(GameMatch $match, ?array $entry, ?array $finish = null): array
    {
        return $this->internal('POST', '/internal/jogos/commit', ['items' => [array_filter(['match' => $match->uuid, 'entry' => $entry, 'finish' => $finish])]])->assertOk()->json('results');
    }

    public function test_only_active_verified_players_open_rooms(): void
    {
        $this->post('/jogos/mesas', self::CONFIG)->assertRedirect('/login');
        $this->get('/jogos/mesas/nova')->assertInertia(fn ($page) => $page->component('portal/games/create-room')->where('access', 'guest')->where('status', 'available'));

        $unverified = $this->player('sem.email', ['email_verified_at' => null]);
        $this->actingAs($unverified)->post('/jogos/mesas', self::CONFIG)->assertRedirect('/email/verify');
        $this->actingAs($unverified)->get('/jogos/mesas/nova')->assertInertia(fn ($page) => $page->where('access', 'unverified'));

        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $this->actingAs($admin)->post('/jogos/mesas', self::CONFIG)->assertRedirect('/admin');
        $this->actingAs($this->player('suspenso', ['is_active' => false]))->post('/jogos/mesas', self::CONFIG)->assertRedirect('/login');
        $this->assertSame(0, GameRoom::query()->count());
    }

    public function test_room_keeps_rules_and_a_hashed_expiring_invite(): void
    {
        $room = $this->openRoom($this->player('dono.da.mesa'), ['target' => 24, 'flor' => false]);

        // By key: MySQL keeps JSON objects in an order of its own.
        $this->assertSame(['flor' => false, 'target' => 24], collect($room->config)->sortKeys()->all());
        $this->assertSame(['truco-gaucho-1x1', '2024.1', 'individual'], [$room->rules_id, $room->rules_version, $room->format]);
        $this->assertSame(43, strlen((string) $room->invite_code));
        $raw = DB::table('game_rooms')->first();
        $this->assertStringNotContainsString((string) $room->invite_code, (string) json_encode($raw));
        $this->assertTrue($room->expires_at->between(now()->addMinutes(59), now()->addMinutes(61)));

        $this->get("/jogos/mesas/{$room->uuid}")->assertOk()->assertHeader('X-Robots-Tag', 'noindex, nofollow')->assertInertia(fn ($page) => $page
            ->component('portal/games/room')->where('seat', 0)->where('room.invite', route('games.invites.show', $room->invite_code)));
    }

    public function test_room_configuration_is_validated_and_limited_per_player(): void
    {
        $host = $this->player('dono.da.mesa');
        $this->actingAs($host)->post('/jogos/mesas', ['game' => 'truco-gaucho', 'target' => 13, 'flor' => 'talvez'])->assertSessionHasErrors(['target', 'flor']);
        $this->actingAs($host)->post('/jogos/mesas', ['game' => 'poquer'])->assertSessionHasErrors('game');

        foreach (range(1, 3) as $ignored) {
            $this->openRoom($host);
        }
        $this->actingAs($host)->post('/jogos/mesas', self::CONFIG)->assertSessionHasErrors('game');
        $this->assertSame(3, GameRoom::query()->count());
    }

    public function test_guest_sits_with_a_nickname_and_a_temporary_session(): void
    {
        $room = $this->openRoom($this->player('dono.da.mesa'));
        $this->post('/logout');
        $code = $room->invite_code;

        $this->get("/jogos/convite/{$code}")->assertOk()->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertInertia(fn ($page) => $page->component('portal/games/invite')->where('invite.host', 'dono.da.mesa')->where('nickname', null));
        $this->assertSame(1, GameMatchPlayer::query()->count(), 'opening the link takes no seat');

        foreach (['', 'ab', 'admin', 'dono.da.mesa', '<b>oi</b>'] as $nickname) {
            $this->post("/jogos/convite/{$code}", ['nickname' => $nickname])->assertSessionHasErrors('nickname');
        }
        $response = $this->post("/jogos/convite/{$code}", ['nickname' => 'tio.do.mate', 'adult' => true])->assertRedirect("/jogos/mesas/{$room->uuid}");
        $cookie = $response->getCookie(GameParticipant::COOKIE);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('lax', $cookie->getSameSite());

        $seat = GameMatchPlayer::query()->where('seat', 1)->firstOrFail();
        $this->assertTrue($seat->is_guest);
        $this->assertSame(hash('sha256', (string) $cookie->getValue()), $seat->guest_hash);

        $this->get("/jogos/mesas/{$room->uuid}")->assertNotFound();
        $this->withCookie(GameParticipant::COOKIE, (string) $cookie->getValue())->get("/jogos/mesas/{$room->uuid}")->assertOk()
            ->assertInertia(fn ($page) => $page->where('seat', 1)->where('room.invite', null));
    }

    public function test_used_expired_and_unknown_invites_are_refused_alike(): void
    {
        $room = $this->openRoom($this->player('dono.da.mesa'));
        $code = (string) $room->invite_code;
        $this->actingAs($this->player('visitante'))->post("/jogos/convite/{$code}")->assertRedirect("/jogos/mesas/{$room->uuid}");

        $third = $this->player('terceiro');
        $this->actingAs($third)->get("/jogos/convite/{$code}")->assertInertia(fn ($page) => $page->where('invite', null));
        $this->actingAs($third)->post("/jogos/convite/{$code}")->assertSessionHasErrors('invite');
        $this->actingAs($third)->get("/jogos/mesas/{$room->uuid}")->assertNotFound();
        $this->actingAs($third)->postJson("/jogos/mesas/{$room->uuid}/conexao")->assertNotFound();
        $this->assertSame(2, GameMatchPlayer::query()->count());

        $late = $this->openRoom($this->player('outro.dono'));
        $lateCode = (string) $late->invite_code;
        $this->travel(61)->minutes();
        $this->actingAs($third)->get("/jogos/convite/{$lateCode}")->assertInertia(fn ($page) => $page->where('invite', null));
        $this->actingAs($third)->post("/jogos/convite/{$lateCode}")->assertSessionHasErrors('invite');
        $this->actingAs($third)->post('/jogos/convite/'.Str::random(43))->assertSessionHasErrors('invite');
    }

    public function test_the_creator_opening_the_invite_goes_back_to_the_table(): void
    {
        $host = $this->player('dono.da.mesa');
        $room = $this->openRoom($host);
        $this->actingAs($host)->get("/jogos/convite/{$room->invite_code}")->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->actingAs($host)->post("/jogos/convite/{$room->invite_code}");
        $this->assertSame(1, GameMatchPlayer::query()->count());
    }

    public function test_cancelling_works_only_before_the_start(): void
    {
        $host = $this->player('dono.da.mesa');
        $room = $this->openRoom($host);
        $this->actingAs($host)->post("/jogos/mesas/{$room->uuid}/cancelar")->assertRedirect('/jogos/truco-gaucho');
        $this->assertSame(GameEndReason::Cancelled, $room->currentMatch()->first()->end_reason);
        $this->actingAs($host)->postJson("/jogos/mesas/{$room->uuid}/conexao")->assertStatus(410);

        $playing = $this->fullRoom($host);
        $this->start($playing)->assertOk();
        $this->actingAs($host)->post("/jogos/mesas/{$playing->uuid}/cancelar")->assertSessionHas('error');
        $this->assertSame(GameMatchStatus::Playing, $playing->currentMatch()->first()->status);
    }

    public function test_internal_endpoints_need_a_fresh_signature_of_the_exact_request(): void
    {
        // Same vector as in services/game-server/tests/edges.test.ts.
        $this->assertSame('9219e994b4c48d52a1bdd79cee979393fac760ed91adffdc3d9c7901aafdd0db', InternalSignature::sign(str_repeat('s', 40), '1765800000', 'post', '/internal/jogos/commit', '{"a":1}'));
        $this->getJson('/internal/jogos/ping')->assertNotFound();
        $this->internal('GET', '/internal/jogos/ping')->assertOk();
        $this->internal('GET', '/internal/jogos/ping', override: ['secret' => str_repeat('x', 40)])->assertNotFound();
        $this->internal('GET', '/internal/jogos/ping', override: ['timestamp' => now()->subMinutes(2)->getTimestamp()])->assertNotFound();
        $this->internal('POST', '/internal/jogos/states', ['rooms' => []], ['signed_body' => '{}'])->assertNotFound();

        config(['games.server.secret' => 'curto']);
        $this->internal('GET', '/internal/jogos/ping', override: ['secret' => 'curto'])->assertNotFound();
    }

    public function test_tickets_work_once_expire_and_belong_to_one_match(): void
    {
        $host = $this->player('dono.da.mesa');
        $room = $this->fullRoom($host);
        $issue = fn (): string => $this->actingAs($host)->postJson("/jogos/mesas/{$room->uuid}/conexao")->assertOk()->assertJsonPath('url', 'ws://games.test/mesa')->json('ticket');
        $redeem = fn (string $ticket) => $this->internal('POST', '/internal/jogos/tickets', ['ticket' => $ticket]);

        $ticket = $issue();
        $this->assertDatabaseMissing('game_connection_tickets', ['hash' => $ticket]);
        $redeem($ticket)->assertOk()->assertJsonPath('seat', 0)->assertJsonPath('room.room', $room->uuid);
        $redeem($ticket)->assertForbidden();
        $redeem(Str::random(64))->assertForbidden();

        $late = $issue();
        $this->travel(61)->seconds();
        $redeem($late)->assertForbidden();

        $this->start($room)->assertOk();
        $old = $issue();
        $this->commit($room->currentMatch()->first(), null, ['reason' => 'forfeit', 'winner' => 1, 'score' => [0, 0]]);
        $this->start($room, rematch: true)->assertOk();
        $redeem($old)->assertForbidden();
        $redeem($issue())->assertOk()->assertJsonPath('room.match.number', 2);
    }

    public function test_start_needs_both_seats_and_repeats_safely(): void
    {
        $alone = $this->openRoom($this->player('sozinho'));
        $this->start($alone)->assertStatus(409)->assertJsonPath('reason', 'closed');

        $room = $this->fullRoom();
        $this->start($room)->assertOk()->assertJsonPath('room.match.seed', str_repeat('ab', 32))->assertJsonPath('room.match.status', 'playing');
        $repeated = $this->internal('POST', '/internal/jogos/start', ['room' => $room->uuid, 'match' => $room->currentMatch()->first()->uuid, 'rematch' => false, 'seed' => str_repeat('99', 32), 'first_seat' => 1, 'module_version' => '1.0.0']);
        $repeated->assertOk()->assertJsonPath('room.match.seed', str_repeat('ab', 32))->assertJsonPath('room.match.first_seat', 0);

        app(Multiplayer::class)->setEnabled(false);
        $other = $this->openRoomDirectly();
        $this->start($other)->assertStatus(409)->assertJsonPath('reason', 'disabled');
    }

    private function openRoomDirectly(): GameRoom
    {
        app(Multiplayer::class)->setEnabled(true);
        $room = $this->fullRoom($this->player('dono.dois'), $this->player('visitante.dois'));
        app(Multiplayer::class)->setEnabled(false);

        return $room;
    }

    public function test_actions_are_stored_in_order_and_repeats_are_harmless(): void
    {
        $room = $this->fullRoom();
        $this->start($room)->assertOk();
        $match = $room->currentMatch()->first();

        $this->assertSame(['ok'], $this->commit($match, $this->entry(1)));
        $this->assertSame(['ok'], $this->commit($match, $this->entry(1)), 'lost answer');
        $this->assertSame(['conflict'], $this->commit($match, $this->entry(1, ['action_id' => 'other'])));
        $this->assertSame(['conflict'], $this->commit($match, $this->entry(3)), 'gap');
        $this->assertSame(['ok'], $this->commit($match, $this->entry(2, ['automatic' => true]), ['reason' => 'completed', 'winner' => 1, 'score' => [4, 12]]));
        $this->assertSame(['ok'], $this->commit($match, $this->entry(2)));
        $this->assertSame(['closed'], $this->commit($match, $this->entry(3)));

        $match->refresh();
        $this->assertSame([GameMatchStatus::Finished, 2, 1, [4, 12]], [$match->status, $match->last_seq, $match->winner_team, $match->score]);
        $this->assertSame([1, 2], $match->events()->pluck('seq')->all());

        $payload = $this->internal('GET', "/internal/jogos/rooms/{$room->uuid}")->assertOk();
        $payload->assertJsonPath('room.match.entries.1.automatic', true)->assertJsonPath('room.match.entries.0.action.type', 'passo');

        $this->expectException(LogicException::class);
        GameMatchEvent::query()->firstOrFail()->update(['seat' => 1]);
    }

    public function test_a_batch_mixes_matches_and_unknown_ones(): void
    {
        $one = $this->fullRoom();
        $two = $this->fullRoom($this->player('dono.dois'), $this->player('visitante.dois'));
        $this->start($one);
        $this->start($two);
        $item = fn (string $match, array $entry): array => ['match' => $match, 'entry' => $entry];

        $this->internal('POST', '/internal/jogos/commit', ['items' => [
            $item($two->currentMatch()->first()->uuid, $this->entry(1)), $item((string) Str::uuid(), $this->entry(1)), $item($one->currentMatch()->first()->uuid, $this->entry(1)),
        ]])->assertOk()->assertJsonPath('results', ['ok', 'closed', 'ok']);
        $this->internal('POST', '/internal/jogos/commit', ['items' => [['match' => 'x', 'entry' => ['seq' => 'um']]]])->assertStatus(422);
    }

    public function test_rematch_keeps_the_seats_and_closes_when_it_may_not_happen(): void
    {
        $room = $this->fullRoom();
        $this->start($room);
        $first = $room->currentMatch()->first();
        $this->start($room, rematch: true)->assertStatus(409);
        $this->commit($first, $this->entry(1), ['reason' => 'completed', 'winner' => 0, 'score' => [12, 3]]);
        $this->start($room, rematch: true)->assertOk()->assertJsonPath('room.match.number', 2)->assertJsonPath('room.players.1.nickname', 'visitante');
        $this->internal('POST', '/internal/jogos/start', ['room' => $room->uuid, 'match' => $first->uuid, 'rematch' => true, 'seed' => str_repeat('11', 32), 'first_seat' => 0, 'module_version' => '1.0.0'])
            ->assertOk()->assertJsonPath('room.match.seed', str_repeat('cd', 32));
        $this->assertSame(2, GameMatch::query()->count());

        $this->commit($room->currentMatch()->first(), null, ['reason' => 'completed', 'winner' => 0, 'score' => [12, 3]]);
        $this->travel(31)->minutes();
        $this->start($room, rematch: true)->assertStatus(409)->assertJsonPath('reason', 'expired');
    }

    public function test_suspension_ends_the_open_tables_and_the_opponent_wins(): void
    {
        $host = $this->player('dono.da.mesa');
        $playing = $this->fullRoom($host);
        $this->start($playing);
        $waiting = $this->openRoom($host);
        $admin = User::factory()->create(['role' => UserRole::Admin]);

        $this->actingAs($admin)->post("/admin/jogadores/{$host->playerProfile->id}/suspender", ['reason' => 'Teste'])->assertSessionHas('success');

        $match = $playing->currentMatch()->first();
        $this->assertSame([GameMatchStatus::Abandoned, GameEndReason::AccountRemoved, 1], [$match->status, $match->end_reason, $match->winner_team]);
        $this->assertSame(GameMatchStatus::Cancelled, $waiting->currentMatch()->first()->status);
        $this->assertSame(['closed'], $this->commit($match, $this->entry(1)));
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/internal/refresh') && $request['rooms'] === [$playing->uuid] && $request->hasHeader('X-Games-Signature'));
        $this->internal('POST', '/internal/jogos/states', ['rooms' => [$playing->uuid]])->assertJsonPath('rooms.0.status', 'abandoned');
    }

    public function test_deleting_the_account_anonymizes_the_history_and_keeps_the_result(): void
    {
        $host = $this->player('dono.da.mesa');
        $room = $this->fullRoom($host);
        $this->start($room);
        $match = $room->currentMatch()->first();
        $this->commit($match, $this->entry(1), ['reason' => 'completed', 'winner' => 0, 'score' => [12, 5]]);

        $this->actingAs($host)->delete('/clube/conta', ['password' => 'password'])->assertRedirect('/jogos');

        $seats = $match->players()->get();
        $this->assertSame([GameMatchPlayer::REMOVED, 'visitante'], $seats->pluck('nickname')->all());
        $this->assertNull($seats[0]->player_profile_id);
        $this->assertNull($room->refresh()->created_by);
        $this->assertSame([0, [12, 5]], [$match->refresh()->winner_team, $match->score]);
        $this->assertSame(1, $match->events()->count());
        $this->assertSame(0, PlayerProfile::query()->where('nickname', 'dono.da.mesa')->count());
    }

    public function test_seeds_are_encrypted_and_never_reach_a_browser(): void
    {
        $host = $this->player('dono.da.mesa');
        $room = $this->fullRoom($host);
        $this->start($room);
        $seed = str_repeat('ab', 32);

        $this->assertStringNotContainsString($seed, (string) DB::table('game_matches')->value('seed'));
        $this->assertStringNotContainsString($seed, (string) GameMatch::query()->first()?->toJson());
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $pages = [
            $this->actingAs($host)->get("/jogos/mesas/{$room->uuid}"),
            $this->actingAs($host)->postJson("/jogos/mesas/{$room->uuid}/conexao"),
            $this->actingAs($admin)->get('/admin/mesas'),
        ];
        foreach ($pages as $page) {
            $this->assertStringNotContainsString('seed', (string) $page->assertOk()->getContent());
            $this->assertStringNotContainsString($seed, (string) $page->getContent());
        }
    }

    public function test_admin_sees_numbers_filters_and_closes_with_audit(): void
    {
        $room = $this->fullRoom();
        $this->start($room);
        $this->openRoom($this->player('outro.dono'));
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $editor = User::factory()->create(['role' => UserRole::Editor]);

        $this->actingAs($editor)->get('/admin/mesas')->assertForbidden();
        $this->actingAs($admin)->get('/admin/mesas')->assertOk()->assertInertia(fn ($page) => $page->component('admin/games/index')
            ->where('counts', ['waiting_public' => 0, 'waiting_private' => 1, 'playing_public' => 0, 'playing_private' => 1, 'playing_tournament' => 0, 'finished' => 0, 'abandoned' => 0, 'active_individual' => 2, 'active_pairs' => 0])
            ->where('server.connections', 3)->has('matches.data', 2)->missing('matches.data.0.entries'));
        $this->get('/admin/mesas?q=visit')->assertInertia(fn ($page) => $page->has('matches.data', 1)->where('matches.data.0.room', $room->uuid));
        $this->get('/admin/mesas?status=waiting')->assertInertia(fn ($page) => $page->has('matches.data', 1));
        $this->get('/admin/mesas?status=zzz')->assertSessionHasErrors('status');

        $this->post("/admin/mesas/{$room->uuid}/encerrar", [])->assertSessionHasErrors('reason');
        $this->actingAs($editor)->post("/admin/mesas/{$room->uuid}/encerrar", ['reason' => 'Partida travada'])->assertForbidden();
        $this->actingAs($admin)->post("/admin/mesas/{$room->uuid}/encerrar", ['reason' => 'Partida travada'])->assertSessionHas('success');
        $match = $room->currentMatch()->first();
        $this->assertSame([GameMatchStatus::Cancelled, GameEndReason::Admin, null], [$match->status, $match->end_reason, $match->winner_team]);
        $this->assertSame('Partida travada', AdminAuditLog::query()->where('action', 'games.match_closed')->firstOrFail()->properties['reason']);
        $this->post("/admin/mesas/{$room->uuid}/encerrar", ['reason' => 'De novo'])->assertSessionHas('error');
    }

    public function test_the_switch_and_an_offline_server_only_affect_the_online_tables(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $host = $this->player('dono.da.mesa');
        $this->actingAs($admin)->put('/admin/mesas/multiplayer', ['enabled' => false])->assertSessionHas('success');
        $this->assertSame(1, AdminAuditLog::query()->where('action', 'games.multiplayer_disabled')->count());
        $this->actingAs($host)->post('/jogos/mesas', self::CONFIG)->assertSessionHas('error');
        $this->get('/jogos/truco-gaucho')->assertOk()->assertInertia(fn ($page) => $page->where('onlineTables', false)->missing('portalSettings.'.Multiplayer::ENABLED));

        PortalSetting::query()->whereKey(Multiplayer::ENABLED)->update(['value' => '1']);
        config(['games.server.secret' => null]);
        Cache::flush();
        $this->get('/jogos/mesas/nova')->assertOk()->assertInertia(fn ($page) => $page->where('status', 'offline'));
        $this->post('/jogos/mesas', self::CONFIG)->assertSessionHas('error');
        $this->get('/jogos/truco-gaucho')->assertOk()->assertInertia(fn ($page) => $page->where('onlineTables', true));
        $this->actingAs($admin)->get('/admin/mesas')->assertOk()->assertInertia(fn ($page) => $page->where('server', null));
        $this->assertSame(0, GameRoom::query()->count());
    }

    public function test_prune_ends_forgotten_tables_and_deletes_every_match_after_30_days(): void
    {
        $waiting = $this->openRoom($this->player('esquecido'));
        $members = $this->fullRoom();
        $guests = $this->fullRoom($this->player('dono.dois'), $this->player('visitante.dois'));
        GameMatchPlayer::query()->where('nickname', 'visitante.dois')->update(['is_guest' => true, 'player_profile_id' => null, 'guest_hash' => hash('sha256', 'x')]);
        foreach ([$members, $guests] as $room) {
            $this->start($room);
            $this->commit($room->currentMatch()->first(), $this->entry(1), ['reason' => 'completed', 'winner' => 0, 'score' => [12, 1]]);
        }
        $stuck = $this->fullRoom($this->player('dono.tres'), $this->player('visitante.tres'));
        $this->start($stuck);
        app(IssueConnectionTicket::class)->handle($stuck->currentMatch()->first()->players()->first());

        $this->travel(25)->hours();
        $this->artisan('games:prune')->assertSuccessful();
        $this->assertSame(GameEndReason::Expired, $waiting->currentMatch()->first()->end_reason);
        $this->assertSame(GameEndReason::Infrastructure, $stuck->currentMatch()->first()->end_reason);
        $this->assertSame(0, GameConnectionTicket::query()->count());
        $this->assertSame(4, GameRoom::query()->count());

        $this->travel(28)->days();
        $this->artisan('games:prune')->assertSuccessful();
        $this->assertSame(2, GameMatchEvent::query()->count(), 'nothing leaves before 30 days');

        $this->travel(2)->days();
        $recent = $this->fullRoom($this->player('dono.novo'), $this->player('visitante.novo'));
        $this->start($recent);
        $this->travel(1)->hours();
        $totals = fn () => DB::table('player_game_stats')->orderBy('id')->get()->toJson();
        $before = $totals();
        foreach ([1, 2] as $ignored) {
            $this->artisan('games:prune')->assertSuccessful();
            $this->assertSame([$recent->id], GameRoom::query()->pluck('id')->all(), 'a match being played is never deleted');
            $this->assertSame([0, 1, 2], [GameMatchEvent::query()->count(), GameMatch::query()->count(), GameMatchPlayer::query()->count()]);
            $this->assertSame($before, $totals(), 'the totals survive and repeating changes nothing');
        }
    }

    public function test_prune_goes_through_more_rows_than_one_chunk(): void
    {
        $profile = $this->player('antigo')->playerProfile;
        foreach (range(1, 230) as $i) {
            $room = GameRoom::query()->create(['game' => 'truco-gaucho', 'format' => 'individual', 'rules_id' => 'x', 'rules_version' => '1', 'config' => [], 'created_by' => $profile->id, 'invite_hash' => hash('sha256', (string) $i), 'expires_at' => now()->subDays(40)]);
            $room->matches()->create($i <= 115 ? ['number' => 1, 'status' => GameMatchStatus::Waiting] : ['number' => 1, 'status' => GameMatchStatus::Finished, 'end_reason' => GameEndReason::Completed, 'winner_team' => 0, 'score' => [12, 2], 'ended_at' => now()->subDays(31)])
                ->players()->create(['seat' => 0, 'player_profile_id' => $profile->id, 'nickname' => 'antigo']);
        }

        $this->artisan('games:prune')->expectsOutputToContain('Mesas expiradas: 115. Partidas paradas encerradas: 0. Partidas apagadas: 115.')->assertSuccessful();
        $this->assertSame(115, GameRoom::query()->count());
        // They ended before the totals existed: counted by the same run that deleted them.
        $this->assertSame([115, 115], [(int) $profile->gameStats()->sum('played'), (int) $profile->gameStats()->sum('won')]);
    }

    public function test_prune_is_scheduled(): void
    {
        $this->artisan('schedule:list')->assertSuccessful();
        $event = collect(app(Schedule::class)->events())->first(fn ($event) => str_contains((string) $event->command, 'games:prune'));
        $this->assertNotNull($event);
        $this->assertSame(['*/10 * * * *', true, 30], [$event->expression, $event->withoutOverlapping, $event->expiresAt]);
    }

    public function test_totals_count_each_result_once_and_keep_guests_apart(): void
    {
        [$host, $rival] = [$this->player('dono.da.mesa'), $this->player('visitante')];
        $stats = fn (User $user, bool $guests = false) => $user->playerProfile->gameStats()->where('against_guests', $guests)->first()?->only(['played', 'won', 'abandoned', 'points_for', 'points_against']);

        $room = $this->fullRoom($host, $rival);
        $this->start($room);
        $first = $room->currentMatch()->first();
        $end = ['reason' => 'completed', 'winner' => 0, 'score' => [12, 7]];
        $this->commit($first, $this->entry(1), $end);
        $this->commit($first, $this->entry(1), $end);
        $this->assertSame(['played' => 1, 'won' => 1, 'abandoned' => 0, 'points_for' => 12, 'points_against' => 7], $stats($host));
        $this->assertSame(['played' => 1, 'won' => 0, 'abandoned' => 0, 'points_for' => 7, 'points_against' => 12], $stats($rival));

        $this->start($room, rematch: true);
        $this->commit($room->currentMatch()->first(), null, ['reason' => 'inactivity', 'winner' => 1, 'left' => 0, 'score' => [3, 2]]);
        $this->assertSame(['played' => 2, 'won' => 1, 'abandoned' => 1, 'points_for' => 15, 'points_against' => 9], $stats($host));
        $this->assertSame(0, $stats($rival)['abandoned']);

        // Without a winner, nothing is counted.
        $this->start($room, rematch: true);
        $this->commit($room->currentMatch()->first(), null, ['reason' => 'both_absent', 'winner' => null, 'score' => [3, 2]]);
        $this->assertSame(2, $stats($host)['played']);

        $guests = $this->fullRoom($host, $rival);
        GameMatchPlayer::query()->whereBelongsTo($guests->currentMatch()->first(), 'match')->where('seat', 1)->update(['is_guest' => true, 'player_profile_id' => null]);
        $this->start($guests);
        $this->commit($guests->currentMatch()->first(), null, ['reason' => 'forfeit', 'winner' => 0, 'score' => [0, 0]]);
        $this->assertSame([2, 1, 2], [$stats($host)['played'], $stats($host, true)['won'], $stats($rival)['played']]);

        $this->actingAs($host)->get('/clube/perfil')->assertInertia(fn ($page) => $page->has('gameStats', 2)->where('gameStats.0.played', 2)->where('gameStats.0.game', 'Truco Gaúcho')->where('gameStats.1.against_guests', true)->where('historyDays', 30));
        $this->get('/clube/jogadores/dono.da.mesa')->assertOk()->assertInertia(fn ($page) => $page->missing('gameStats'));
        $this->actingAs($host)->delete('/clube/conta', ['password' => 'password']);
        $this->assertSame(1, DB::table('player_game_stats')->count(), 'the totals leave with the account');
    }
}
