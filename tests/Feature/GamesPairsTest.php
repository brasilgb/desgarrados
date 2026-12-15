<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Games\IssueConnectionTicket;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\UserRole;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Models\PlayerGameStat;
use App\Models\User;
use App\Support\Games\GameCatalog;
use App\Support\Games\InternalSignature;
use App\Support\Games\Multiplayer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** DESG-13: tables of four, seen from Laravel. */
class GamesPairsTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'test-secret-test-secret-test-secret-00';

    private const TABLE = ['game' => 'truco-gaucho', 'format' => 'duplas', 'target' => 12, 'flor' => true];

    /** @var list<string> */
    private array $open = [];

    /** @var array<string, list<int>> */
    private array $present = [];

    protected function setUp(): void
    {
        parent::setUp();
        config(['games.server.secret' => self::SECRET]);
        Http::fake([
            '*/internal/stats' => fn () => Http::response(['ready' => true, 'present' => $this->present]),
            '*/internal/refresh' => Http::response(['ok' => true]),
            '*/internal/lobby' => fn () => Http::response(['tables' => $this->open]),
        ]);
        Http::preventStrayRequests();
        app(Multiplayer::class)->setEnabled(true);
        app(Multiplayer::class)->setLobbyEnabled(true);
    }

    private function player(string $nickname): User
    {
        return User::factory()->player(['nickname' => $nickname, 'adult_declared_at' => now()])->create();
    }

    /** @param array<string, mixed> $data */
    private function table(User $host, array $data = []): GameRoom
    {
        $this->actingAs($host)->post('/jogos/mesas', [...self::TABLE, ...$data])->assertSessionHasNoErrors()->assertSessionMissing('error');
        $room = GameRoom::query()->latest('id')->firstOrFail();
        $this->open[] = $room->uuid;

        return $room;
    }

    /** @return array{GameRoom, list<User>} A public table with the four seats taken; the people by seat. */
    private function fullTable(): array
    {
        $people = array_map($this->player(...), ['dono', 'rival.um', 'parceiro', 'rival.dois']);
        $room = $this->table($people[0], ['visibility' => 'public']);
        foreach ([2, 1, 3] as $seat) {
            $this->actingAs($people[$seat])->post("/jogos/salao/mesas/{$room->uuid}")->assertRedirect("/jogos/mesas/{$room->uuid}");
        }

        return [$room, $people];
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

    /** @param list<string>|null $players */
    private function start(GameRoom $room, ?array $players = null, bool $rematch = false): TestResponse
    {
        return $this->internal('POST', '/internal/jogos/start', [
            'room' => $room->uuid, 'match' => $this->match($room)->uuid, 'rematch' => $rematch, 'seed' => str_repeat('ab', 32), 'first_seat' => 3, 'module_version' => '1.0.0',
            'players' => $players ?? $this->keys($room),
        ]);
    }

    /** @param array<string, mixed> $finish */
    private function finish(GameRoom $room, array $finish): void
    {
        $this->internal('POST', '/internal/jogos/commit', ['items' => [['match' => $this->match($room)->uuid, 'finish' => $finish]]])->assertOk()->assertJsonPath('results', ['ok']);
    }

    private function match(GameRoom $room): GameMatch
    {
        return $room->currentMatch()->firstOrFail();
    }

    /** @return list<string> */
    private function keys(GameRoom $room): array
    {
        return $this->match($room)->players()->get()->map(fn (GameMatchPlayer $player): string => $player->key())->all();
    }

    /** @return array<int, string> */
    private function seats(GameRoom $room): array
    {
        return $this->match($room)->players()->pluck('nickname', 'seat')->all();
    }

    public function test_four_people_take_the_seats_of_a_public_table_and_nobody_else_enters(): void
    {
        [$room] = $this->fullTable();
        $this->assertSame(['truco-gaucho-2x2', 'duplas'], [$room->rules_id, $room->format]);
        // Who does not choose is seated by the table: first the partner of the host.
        $this->assertSame([0 => 'dono', 1 => 'rival.um', 2 => 'parceiro', 3 => 'rival.dois'], $this->seats($room));
        $this->assertSame([0 => 0, 1 => 1, 2 => 0, 3 => 1], $this->match($room)->players()->pluck('team', 'seat')->all());

        $late = $this->player('atrasado');
        $this->actingAs($late)->post("/jogos/salao/mesas/{$room->uuid}")->assertSessionHas('error');
        $this->actingAs($late)->get("/jogos/mesas/{$room->uuid}")->assertNotFound();
    }

    public function test_the_start_needs_the_four_people_who_agreed(): void
    {
        [$room, $people] = $this->fullTable();
        $keys = $this->keys($room);
        $this->start($room, array_reverse($keys))->assertStatus(409)->assertJsonPath('reason', 'changed');

        $this->actingAs($people[1])->post("/jogos/mesas/{$room->uuid}/cancelar")->assertRedirect('/jogos/salao');
        $this->start($room, $keys)->assertStatus(409)->assertJsonPath('reason', 'changed');
        $this->start($room)->assertStatus(409)->assertJsonPath('reason', 'closed');
        $this->actingAs($people[1])->post("/jogos/salao/mesas/{$room->uuid}");
        $this->start($room, $keys)->assertOk()->assertJsonPath('room.match.first_seat', 3)->assertJsonPath('room.format', 'duplas');
        // From here on, nobody changes place nor leaves by the door of before the match.
        $this->actingAs($people[1])->post("/jogos/mesas/{$room->uuid}/lugar", ['seat' => 3])->assertSessionHas('error');
        $this->actingAs($people[1])->post("/jogos/mesas/{$room->uuid}/cancelar")->assertSessionHas('error');
        $this->assertSame(4, $this->match($room)->players()->count());
    }

    public function test_visitors_choose_the_partner_by_changing_places(): void
    {
        [$host, $first, $second] = [$this->player('dono'), $this->player('primeiro'), $this->player('segundo')];
        $room = $this->table($host, ['visibility' => 'public']);
        $this->actingAs($first)->post("/jogos/salao/mesas/{$room->uuid}");
        $this->actingAs($second)->post("/jogos/salao/mesas/{$room->uuid}");
        $seat = $this->match($room)->players()->where('seat', 2)->firstOrFail();
        $move = fn (User $user, mixed $to): TestResponse => $this->actingAs($user)->post("/jogos/mesas/{$room->uuid}/lugar", ['seat' => $to]);
        $move($first, 3)->assertSessionMissing('error');
        $this->assertSame([0 => 'dono', 1 => 'segundo', 3 => 'primeiro'], $this->seats($room));
        $this->assertSame(1, $seat->refresh()->team);
        $move($first, 1)->assertSessionHas('error');
        $move($host, 2)->assertSessionHas('error');
        $move($second, 0)->assertSessionHasErrors('seat');
        $move($second, 4)->assertSessionHasErrors('seat');
        $move($this->player('de.fora'), 2)->assertNotFound();
        $this->assertSame([0 => 'dono', 1 => 'segundo', 3 => 'primeiro'], $this->seats($room));

        // Individual tables have no other place to go.
        $individual = $this->table($this->player('sozinho'), ['format' => 'individual', 'visibility' => 'private']);
        $this->post("/jogos/mesas/{$individual->uuid}/lugar", ['seat' => 1])->assertSessionHas('error');
    }

    public function test_the_private_invite_serves_three_people_who_choose_the_seat(): void
    {
        $host = $this->player('dono');
        $room = $this->table($host);
        $link = "/jogos/convite/{$room->invite_code}";
        $this->assertStringNotContainsString($room->uuid, (string) $this->internal('GET', '/internal/jogos/lobby')->getContent());

        $this->actingAs($this->player('primeiro'))->get($link)->assertInertia(fn ($page) => $page->where('invite.format', 'duplas')->where('invite.freeSeats', [2, 1, 3])->where('invite.partner', false));
        $this->post($link, ['seat' => 3])->assertRedirect("/jogos/mesas/{$room->uuid}");
        $second = $this->player('segundo');
        $this->actingAs($second)->post($link, ['seat' => 3])->assertSessionHasErrors('seat');
        $this->actingAs($second)->post($link, ['seat' => 0])->assertSessionHasErrors('seat');
        $this->actingAs($second)->post($link);
        $this->post('/logout');
        $this->post($link, ['nickname' => 'visitante', 'adult' => true, 'seat' => 1])->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->assertSame([0 => 'dono', 1 => 'visitante', 2 => 'segundo', 3 => 'primeiro'], $this->seats($room));

        $late = $this->player('atrasado');
        $this->actingAs($late)->post($link)->assertSessionHasErrors('invite');
        $this->actingAs($host)->get("/jogos/mesas/{$room->uuid}")->assertInertia(fn ($page) => $page->where('room.invite', null)->where('room.seats', 4));
        // One leaves: the table stays, and the same link opens the place again.
        $this->actingAs($second)->post("/jogos/mesas/{$room->uuid}/cancelar")->assertRedirect('/jogos/truco-gaucho');
        $this->assertSame(GameMatchStatus::Waiting, $this->match($room)->status);
        $this->actingAs($host)->get("/jogos/mesas/{$room->uuid}")->assertInertia(fn ($page) => $page->whereNot('room.invite', null));
        $this->actingAs($late)->post($link)->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->start($room)->assertOk();
        $this->assertNull($room->refresh()->invite_code);
        $this->actingAs($second)->post($link)->assertSessionHasErrors('invite');
    }

    public function test_the_seat_kept_for_the_partner_only_opens_with_the_invite_and_an_account(): void
    {
        $host = $this->player('dono');
        $room = $this->table($host, ['visibility' => 'public', 'partner' => true]);
        $link = "/jogos/convite/{$room->invite_code}";
        $this->internal('GET', '/internal/jogos/lobby')->assertJsonPath('tables.0.open', 2)->assertJsonPath('tables.0.taken', 1)->assertJsonPath('tables.0.seats', 4)->assertJsonPath('tables.0.format', 'duplas');
        foreach (['um', 'dois'] as $name) {
            $this->actingAs($this->player("rival.{$name}"))->post("/jogos/salao/mesas/{$room->uuid}")->assertRedirect("/jogos/mesas/{$room->uuid}");
        }
        $this->assertSame([0 => 'dono', 1 => 'rival.um', 3 => 'rival.dois'], $this->seats($room));
        $this->actingAs($this->player('terceiro'))->post("/jogos/salao/mesas/{$room->uuid}")->assertSessionHas('error');
        $this->internal('GET', '/internal/jogos/lobby')->assertJsonPath('tables.0.open', 0)->assertJsonPath('tables.0.taken', 3);

        $this->post('/logout');
        $this->post($link, ['nickname' => 'visitante', 'adult' => true])->assertSessionHasErrors('invite');
        $partner = $this->player('parceiro');
        $this->actingAs($partner)->get($link)->assertInertia(fn ($page) => $page->where('invite.partner', true)->where('invite.freeSeats', [2]));
        $this->actingAs($partner)->post($link)->assertRedirect("/jogos/mesas/{$room->uuid}");
        $this->assertSame('parceiro', $this->seats($room)[2]);
        $this->actingAs($this->player('outro'))->post($link)->assertSessionHasErrors('invite');
    }

    public function test_the_host_keeps_and_opens_the_seat_of_the_partner(): void
    {
        $host = $this->player('dono');
        $room = $this->table($host, ['visibility' => 'public']);
        $keep = fn (User $user, bool $keep): TestResponse => $this->actingAs($user)->post("/jogos/mesas/{$room->uuid}/parceiro", ['keep' => $keep]);
        $keep($host, true)->assertSessionMissing('error');
        $code = $room->refresh()->invite_code;
        $keep($host, true);
        $this->assertSame($code, $room->refresh()->invite_code);
        $this->actingAs($host)->get("/jogos/mesas/{$room->uuid}")->assertInertia(fn ($page) => $page->where('room.invite', route('games.invites.show', $code)));
        $visitor = $this->player('visita');
        $this->actingAs($visitor)->post("/jogos/salao/mesas/{$room->uuid}");
        $keep($visitor, false)->assertNotFound();
        $this->actingAs($visitor)->post("/jogos/mesas/{$room->uuid}/lugar", ['seat' => 2])->assertSessionHas('error');

        $keep($host, false);
        $this->actingAs($this->player('convidada'))->post("/jogos/convite/{$code}")->assertSessionHasErrors('invite');
        $this->actingAs($visitor)->post("/jogos/mesas/{$room->uuid}/lugar", ['seat' => 2])->assertSessionMissing('error');
        $keep($host, true)->assertSessionHas('error');
        $individual = $this->table($this->player('sozinho'), ['format' => 'individual', 'visibility' => 'public', 'partner' => true]);
        $this->assertNull($individual->invite_hash);
    }

    public function test_quick_entry_and_creation_respect_the_format(): void
    {
        $individual = $this->table($this->player('um.contra.um'), ['format' => 'individual', 'visibility' => 'public']);
        $pairs = $this->table($host = $this->player('dupla'), ['visibility' => 'public']);
        $this->actingAs($host)->post('/jogos/mesas', [...self::TABLE, 'visibility' => 'public'])->assertRedirect("/jogos/mesas/{$pairs->uuid}");
        $this->actingAs($host)->post('/jogos/mesas', [...self::TABLE, 'format' => 'individual', 'visibility' => 'public'])->assertSessionHasErrors('game');
        $this->actingAs($this->player('primeiro'))->post('/jogos/salao/entrada-rapida', ['format' => 'duplas'])->assertRedirect("/jogos/mesas/{$pairs->uuid}");
        $this->actingAs($this->player('segundo'))->post('/jogos/salao/entrada-rapida', ['format' => 'trios'])->assertSessionHasErrors('format');
        $this->post('/jogos/salao/entrada-rapida')->assertRedirect("/jogos/mesas/{$individual->uuid}");
        $this->actingAs($this->player('terceiro'))->post('/jogos/mesas', [...self::TABLE, 'format' => 'trios'])->assertSessionHasErrors('format');
        $this->assertSame(['individual', 'duplas'], GameCatalog::formats());
    }

    public function test_the_result_is_of_the_team_and_only_who_left_abandoned(): void
    {
        [$room, $people] = $this->fullTable();
        $this->start($room)->assertOk();
        $this->finish($room, ['reason' => 'completed', 'winner' => 1, 'left' => null, 'score' => [7, 12]]);
        $this->start($room, rematch: true)->assertOk()->assertJsonPath('room.match.number', 2)->assertJsonCount(4, 'room.players');
        $this->finish($room, ['reason' => 'disconnected', 'winner' => 0, 'left' => 3, 'score' => [4, 5]]);

        $stats = fn (int $seat): array => PlayerGameStat::query()->where('player_profile_id', $people[$seat]->playerProfile->id)->sole()->only(['format', 'played', 'won', 'completed', 'abandoned', 'points_for', 'points_against']);
        $host = ['format' => 'duplas', 'played' => 2, 'won' => 1, 'completed' => 1, 'abandoned' => 0, 'points_for' => 11, 'points_against' => 17];
        $rival = ['format' => 'duplas', 'played' => 2, 'won' => 1, 'completed' => 1, 'abandoned' => 0, 'points_for' => 17, 'points_against' => 11];
        $this->assertSame([$host, $rival, $host, [...$rival, 'abandoned' => 1]], array_map($stats, [0, 1, 2, 3]));
        $this->actingAs($people[0])->get('/clube/perfil')->assertInertia(fn ($page) => $page->where('gameStats.0.format', 'Em duplas')->where('gameStats.0.completed', 1));

        // What a classification will need is one query away: partners, opponents and who won.
        $pair = DB::table('game_match_players as a')->join('game_match_players as b', fn ($join) => $join->on('a.game_match_id', 'b.game_match_id')->on('a.team', 'b.team')->whereColumn('a.seat', '<', 'b.seat'))
            ->join('game_matches as m', 'm.id', 'a.game_match_id')->whereNotNull('m.winner_team')
            ->selectRaw('a.nickname as one, b.nickname as two, count(*) as played, sum(m.winner_team = a.team) as won')->groupBy('a.nickname', 'b.nickname')->orderBy('a.nickname')->get();
        $this->assertSame([['dono', 'parceiro', 2, 1], ['rival.um', 'rival.dois', 2, 1]], $pair->map(fn ($row): array => [$row->one, $row->two, (int) $row->played, (int) $row->won])->all());
    }

    public function test_a_suspended_player_frees_the_seat_or_loses_with_the_partner(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        [$room, $people] = $this->fullTable();
        $suspend = fn (User $user): TestResponse => $this->actingAs($admin)->post("/admin/jogadores/{$user->playerProfile->id}/suspender", ['reason' => 'Motivo do teste'])->assertSessionHasNoErrors();
        $suspend($people[3]);
        $this->assertSame([GameMatchStatus::Waiting, 3], [$this->match($room)->status, $this->match($room)->players()->count()]);
        $this->actingAs($this->player('substituto'))->post("/jogos/salao/mesas/{$room->uuid}");
        $this->start($room)->assertOk();
        $suspend($people[2]);
        $match = $this->match($room);
        $this->assertSame([GameEndReason::AccountRemoved, 1], [$match->end_reason, $match->winner_team]);
    }

    public function test_admin_tells_the_formats_the_present_and_who_left(): void
    {
        [$room] = $this->fullTable();
        $this->table($this->player('sozinho'), ['format' => 'individual', 'visibility' => 'private']);
        $admin = User::factory()->create(['role' => UserRole::Admin]);
        $this->present = [$room->uuid => [0, 3]];
        $this->actingAs($admin)->get('/admin/mesas?format=duplas')->assertOk()->assertInertia(fn ($page) => $page->has('matches.data', 1)
            ->where('counts.active_pairs', 1)->where('counts.active_individual', 1)->where('matches.data.0.format', 'Em duplas')
            ->where('matches.data.0.players.0.online', true)->where('matches.data.0.players.1.online', false)->where('matches.data.0.players.3.team', 1));
        $this->start($room);
        $this->finish($room, ['reason' => 'forfeit', 'winner' => 0, 'left' => 1, 'score' => [0, 0]]);
        $this->get('/admin/mesas?format=duplas')->assertInertia(fn ($page) => $page->where('matches.data.0.players.1.left', true)->where('matches.data.0.players.3.left', false)
            ->where('matches.data.0.players.0.winner', true)->where('matches.data.0.players.2.winner', true));
        $this->get('/admin/mesas?format=zzz')->assertSessionHasErrors('format');
    }

    public function test_the_migration_keeps_the_results_of_before(): void
    {
        $room = $this->table($this->player('dono'), ['format' => 'individual', 'visibility' => 'public']);
        $this->actingAs($this->player('rival'))->post("/jogos/salao/mesas/{$room->uuid}");
        $this->start($room);
        $this->finish($room, ['reason' => 'completed', 'winner' => 1, 'score' => [3, 12]]);
        $this->start($room, rematch: true);
        $this->finish($room, ['reason' => 'forfeit', 'winner' => 0, 'left' => 1, 'score' => [3, 2]]);
        $before = [DB::table('game_matches')->get(), DB::table('game_match_players')->get(), DB::table('player_game_stats')->get()];
        $path = 'database/migrations/2026_12_15_400000_add_teams_to_games.php';
        Artisan::call('migrate:rollback', ['--path' => $path]);
        $this->assertSame([1, 0], DB::table('game_matches')->orderBy('id')->pluck('winner_seat')->all());
        Artisan::call('migrate', ['--path' => $path]);
        $this->assertEquals($before, [DB::table('game_matches')->get(), DB::table('game_match_players')->get(), DB::table('player_game_stats')->get()]);
    }

    /** DESG-16: a ticket asked for in the same instant as a change of place must not open the seat for whoever sits there next. */
    public function test_a_ticket_belongs_to_the_person_and_never_opens_the_seat_of_someone_else(): void
    {
        [$room, $people] = $this->fullTable();
        $redeem = fn (string $ticket): TestResponse => $this->internal('POST', '/internal/jogos/tickets', ['ticket' => $ticket]);
        // The page read who was at seat 1 just before the person left it, and wrote the ticket just after.
        $read = $this->match($room)->players()->where('seat', 1)->firstOrFail();
        $this->actingAs($people[3])->post("/jogos/mesas/{$room->uuid}/cancelar");
        $this->actingAs($people[1])->post("/jogos/mesas/{$room->uuid}/lugar", ['seat' => 3])->assertSessionMissing('error');
        $ticket = app(IssueConnectionTicket::class)->handle($read);
        $this->actingAs($people[3])->post("/jogos/salao/mesas/{$room->uuid}");
        $this->assertSame([0 => 'dono', 1 => 'rival.dois', 2 => 'parceiro', 3 => 'rival.um'], $this->seats($room));
        // It still works, but only for the person who asked, wherever that person sits now.
        $redeem($ticket)->assertOk()->assertJsonPath('seat', 3);

        // Who left the table has no ticket left, not even one that was on its way.
        $unused = app(IssueConnectionTicket::class)->handle($read->refresh());
        $this->actingAs($people[1])->post("/jogos/mesas/{$room->uuid}/cancelar");
        $this->actingAs($people[1])->postJson("/jogos/mesas/{$room->uuid}/conexao")->assertNotFound();
        $this->actingAs($this->player('novato'))->post("/jogos/salao/mesas/{$room->uuid}");
        $redeem($unused)->assertForbidden();
    }
}
