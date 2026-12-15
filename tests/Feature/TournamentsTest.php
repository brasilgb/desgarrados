<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Games\StartGameMatch;
use App\Actions\Players\DeletePlayerAccount;
use App\Actions\Tournaments\KeepTournamentsMoving;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use App\Enums\TournamentIncidentKind;
use App\Enums\TournamentStatus;
use App\Enums\UserRole;
use App\Models\AdminAuditLog;
use App\Models\GameRoom;
use App\Models\PlayerAchievement;
use App\Models\RankedMatch;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentGame;
use App\Models\TournamentIncident;
use App\Models\TournamentInvitation;
use App\Models\TournamentPairing;
use App\Models\User;
use App\Support\Games\GameCatalog;
use App\Support\Games\InternalSignature;
use App\Support\Games\LobbyTables;
use App\Support\Games\Multiplayer;
use App\Support\Games\RankingSettings;
use App\Support\Tournaments\Draw;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** DESG-15: championships from the draft to the title, through the same doors the pages and the game server use. */
class TournamentsTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'test-secret-test-secret-test-secret-00';

    /** @var array<string, list<int>> What the game server says about who is ready. */
    private array $agreed = [];

    private int $uptime = 100000;

    private bool $serverUp = true;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-20 12:00:00');
        config(['games.server.secret' => self::SECRET]);
        Http::fake(['*/internal/*' => fn () => $this->serverUp ? Http::response(['ready' => true, 'ok' => true, 'uptime_seconds' => $this->uptime, 'agreed' => $this->agreed]) : Http::response([], 503)]);
        Http::preventStrayRequests();
        app(Multiplayer::class)->setEnabled(true);
        app(Multiplayer::class)->setLobbyEnabled(true);
        app(RankingSettings::class)->setEnabled(true);
        $this->admin = User::factory()->create(['role' => UserRole::Admin]);
    }

    private function player(string $nickname): User
    {
        return User::factory()->player(['nickname' => $nickname, 'adult_declared_at' => now()])->create();
    }

    /**
     * @param  array<string, mixed>  $more
     * @return array<string, mixed>
     */
    private function form(array $more = []): array
    {
        return $more + [
            'name' => 'Copa do Galpão', 'edition' => '1ª edição', 'description' => 'Campeonato de teste.', 'game' => 'truco-gaucho', 'format' => 'individual', 'target' => 12, 'flor' => true, 'best_of' => 1, 'capacity' => 8,
            // Brasília: now is 09:00 there.
            'registration_opens_at' => '2026-12-20T08:00', 'registration_closes_at' => '2026-12-20T10:00', 'starts_at' => '2026-12-20T11:00',
            'round_minutes' => 60, 'tolerance_minutes' => 10, 'interval_minutes' => 10, 'extra_rules' => null,
        ];
    }

    /** @param array<string, mixed> $more */
    private function published(array $more = []): Tournament
    {
        $this->actingAs($this->admin)->post('/admin/campeonatos', $this->form($more))->assertRedirect()->assertSessionHasNoErrors();
        $tournament = Tournament::query()->latest('id')->firstOrFail();
        $this->step($tournament, 'publicar')->assertSessionHasNoErrors();

        return $tournament->refresh();
    }

    /** @param array<string, mixed> $data */
    private function step(Tournament $tournament, string $step, array $data = []): TestResponse
    {
        return $this->actingAs($this->admin)->post("/admin/campeonatos/{$tournament->slug}/{$step}", $data);
    }

    /** @param array<string, mixed> $more */
    private function register(Tournament $tournament, User $user, array $more = []): TestResponse
    {
        return $this->actingAs($user)->post("/jogos/campeonatos/{$tournament->slug}/inscricao", $more + ['rules_accepted' => true, 'rules_version' => $tournament->refresh()->rules_version])->assertRedirect();
    }

    /** @return array<string, User> */
    private function registered(Tournament $tournament, int $people): array
    {
        $players = [];
        for ($i = 1; $i <= $people; $i++) {
            $players["jogador{$i}"] = $this->player("jogador{$i}");
            $this->register($tournament, $players["jogador{$i}"])->assertSessionHasNoErrors();
        }

        return $players;
    }

    private function pair(Tournament $tournament, User $one, User $two): void
    {
        $this->register($tournament, $one, ['partner' => $two->playerProfile->nickname])->assertSessionHasNoErrors();
        $invitation = TournamentInvitation::query()->where('player_profile_id', $two->playerProfile->id)->latest('id')->firstOrFail();
        $this->actingAs($two)->post("/jogos/campeonatos/convites/{$invitation->id}/aceitar", ['rules_accepted' => true, 'rules_version' => $tournament->refresh()->rules_version])->assertSessionHasNoErrors();
    }

    private function started(Tournament $tournament): void
    {
        $this->travelTo($tournament->registration_closes_at->addMinute());
        $this->step($tournament, 'gerar-chaves')->assertSessionHasNoErrors();
        $this->step($tournament, 'iniciar')->assertSessionHasNoErrors();
        $tournament->refresh();
    }

    private function at(Tournament $tournament, int $round, int $position): TournamentPairing
    {
        return TournamentPairing::query()->where('tournament_id', $tournament->id)->where('round', $round)->where('position', $position)->with(['home.members.profile.user', 'away.members.profile.user', 'room'])->firstOrFail();
    }

    /** @return list<User> */
    private function side(TournamentPairing $pairing, int $side): array
    {
        return array_values(($side === 0 ? $pairing->home : $pairing->away)->members->map(fn ($member): User => $member->profile->user)->all());
    }

    private function checkIn(TournamentPairing $pairing, User ...$people): void
    {
        foreach ($people as $user) {
            $this->actingAs($user)->post("/jogos/campeonatos/confrontos/{$pairing->id}/presenca")->assertSessionHasNoErrors();
        }
    }

    private function open(TournamentPairing $pairing): GameRoom
    {
        if ($pairing->scheduled_at->isFuture()) {
            $this->travelTo($pairing->scheduled_at);
        }
        $this->checkIn($pairing, ...$this->side($pairing, 0), ...$this->side($pairing, 1));

        return $pairing->refresh()->room;
    }

    private function begin(GameRoom $room): ?string
    {
        $room->refresh();
        $match = $room->currentMatch;
        $values = ['seed' => str_repeat('a', 64), 'first_seat' => 0, 'module_version' => '1'];

        return $match->status === GameMatchStatus::Waiting ? app(StartGameMatch::class)->start($match->uuid, $values) : app(StartGameMatch::class)->rematch($match->uuid, $values);
    }

    /** @param array<string, mixed> $finish */
    private function finish(GameRoom $room, array $finish): TestResponse
    {
        $body = (string) json_encode(['items' => [['match' => $room->fresh()->currentMatch->uuid, 'finish' => $finish + ['reason' => 'completed', 'winner' => 0, 'left' => null, 'score' => [12, 5]]]]]);
        $timestamp = (string) now()->getTimestamp();

        return $this->call('POST', '/internal/jogos/commit', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_GAMES_TIMESTAMP' => $timestamp, 'HTTP_X_GAMES_SIGNATURE' => InternalSignature::sign(self::SECRET, $timestamp, 'POST', '/internal/jogos/commit', $body),
        ], $body)->assertOk();
    }

    /** Both sides arrive, and `$winner` wins every game. */
    private function play(TournamentPairing $pairing, int $winner = 0): TournamentPairing
    {
        $room = $this->open($pairing);
        do {
            $this->assertNull($this->begin($room));
            $this->finish($room, ['winner' => $winner])->assertJsonPath('results', ['ok']);
        } while ($pairing->refresh()->status === PairingStatus::Live);

        return $pairing;
    }

    private function tick(): void
    {
        app(KeepTournamentsMoving::class)->handle();
    }

    public function test_the_draw_can_be_repeated_and_spreads_the_byes(): void
    {
        $seed = str_repeat('7', 64);
        for ($entries = 2; $entries <= 128; $entries++) {
            $bracket = Draw::bracket($entries, $seed);
            $this->assertSame($bracket, Draw::bracket($entries, $seed));
            $people = array_filter(array_merge(...$bracket));
            sort($people);
            $this->assertSame(range(1, $entries), $people, 'everybody once');
            $byes = array_map(fn (array $pairing): int => (int) ($pairing[1] === null), $bracket);
            $this->assertSame(2 ** Draw::rounds($entries) - $entries, array_sum($byes));
            for ($size = intdiv(count($byes), 2); $size >= 1; $size = intdiv($size, 2)) {
                $parts = array_map(array_sum(...), array_chunk($byes, $size));
                $this->assertLessThanOrEqual(1, max($parts) - min($parts), "{$entries} entries, parts of {$size}");
            }
        }
        $this->assertNotSame(Draw::shuffle(16, $seed), Draw::shuffle(16, str_repeat('8', 64)));
    }

    public function test_only_who_manages_accounts_manages_championships(): void
    {
        $editor = User::factory()->create(['role' => UserRole::Editor]);
        $this->actingAs($editor)->get('/admin/campeonatos')->assertForbidden();
        $this->actingAs($editor)->post('/admin/campeonatos', $this->form())->assertForbidden();
        $this->actingAs($this->admin)->post('/admin/campeonatos', $this->form(['best_of' => 2, 'target' => 18, 'starts_at' => '2026-12-20T09:00']))->assertSessionHasErrors(['best_of', 'target', 'starts_at']);
        $this->assertSame(0, Tournament::query()->count());
    }

    public function test_a_draft_is_hidden_and_the_publication_fixes_the_rules_and_the_draw(): void
    {
        $this->actingAs($this->admin)->post('/admin/campeonatos', $this->form())->assertRedirect('/admin/campeonatos/copa-do-galpao-1a-edicao');
        $this->get('/jogos/campeonatos/copa-do-galpao-1a-edicao')->assertNotFound();
        $this->get('/sitemap.xml')->assertDontSee('campeonatos');
        $tournament = Tournament::query()->firstOrFail();
        $this->assertSame('2026-12-20 14:00:00', $tournament->starts_at->toDateTimeString());
        $this->step($tournament, 'publicar');
        $this->step($tournament, 'publicar');

        $tournament->refresh();
        $this->assertSame([TournamentStatus::Published, 1], [$tournament->status, $tournament->rules_version]);
        $this->assertSame($tournament->draw_commitment, Draw::commitment($tournament->draw_seed));
        $this->assertStringNotContainsString($tournament->draw_seed, (string) json_encode(DB::table('tournaments')->first()));
        $page = $this->get('/jogos/campeonatos/copa-do-galpao-1a-edicao')->assertOk()->assertInertia(fn ($page) => $page->component('portal/tournaments/show')
            ->where('tournament.phase', 'open')->where('tournament.draw.commitment', $tournament->draw_commitment)->where('tournament.draw.seed', null)->where('tournament.rules.version', 1));
        $page->assertDontSee($tournament->draw_seed);
        $this->get('/sitemap.xml')->assertSee('/jogos/campeonatos/copa-do-galpao-1a-edicao');
        $this->assertSame(1, AdminAuditLog::query()->where('action', 'tournaments.published')->count());

        // Another text, another version, and the first one stays.
        $this->put("/admin/campeonatos/{$tournament->slug}", $this->form(['extra_rules' => 'Respeito acima de tudo.']))->assertSessionHasNoErrors();
        $this->assertSame(2, $tournament->refresh()->rules_version);
        $this->get("/jogos/campeonatos/{$tournament->slug}/regulamento/1")->assertOk()->assertDontSee('Respeito acima');
        $this->get("/jogos/campeonatos/{$tournament->slug}/regulamento/2")->assertOk()->assertSee('Respeito acima');
    }

    public function test_registration_asks_for_account_email_age_rules_and_dates(): void
    {
        $tournament = $this->published(['capacity' => 2]);
        $url = "/jogos/campeonatos/{$tournament->slug}/inscricao";
        auth()->logout();
        $this->post($url)->assertRedirect('/login');
        $unverified = User::factory()->unverified()->player(['nickname' => 'sem.email'])->create();
        $this->actingAs($unverified)->post($url)->assertRedirect();
        $this->assertSame(0, TournamentEntry::query()->count());

        $new = User::factory()->player(['nickname' => 'sem.idade'])->create();
        $this->register($tournament, $new)->assertSessionHasErrors('adult');
        $this->register($tournament, $new, ['adult' => true, 'rules_accepted' => false])->assertSessionHasErrors('rules_accepted');
        $this->register($tournament, $new, ['adult' => true, 'rules_version' => 9])->assertSessionHasErrors('tournament');
        $this->register($tournament, $new, ['adult' => true])->assertSessionHasNoErrors();
        $this->assertNotNull($new->playerProfile->refresh()->adult_declared_at);
        $this->register($tournament, $new)->assertSessionHasErrors('tournament');

        $this->register($tournament, $this->player('segundo'))->assertSessionHasNoErrors();
        $third = $this->player('terceiro');
        $this->register($tournament, $third)->assertSessionHasErrors('tournament');
        // A place that is given back can be taken.
        $this->actingAs($new)->delete($url)->assertSessionHas('success');
        $this->register($tournament, $third)->assertSessionHasNoErrors();

        $this->travelTo($tournament->registration_closes_at->addSecond());
        $this->register($tournament, $new)->assertSessionHasErrors('tournament');
        $this->actingAs($new)->get('/clube/campeonatos')->assertOk();
    }

    public function test_pairs_need_both_and_nobody_is_in_two(): void
    {
        $tournament = $this->published(['format' => 'duplas', 'capacity' => 2]);
        [$ana, $beto, $caio, $duda] = [$this->player('ana'), $this->player('beto'), $this->player('caio'), $this->player('duda')];
        $this->register($tournament, $ana, ['partner' => 'ninguem'])->assertSessionHasErrors('tournament');
        $this->register($tournament, $ana, ['partner' => 'ana'])->assertSessionHasErrors('tournament');
        $this->assertSame(0, TournamentEntry::query()->count());

        $this->register($tournament, $ana, ['partner' => 'Beto'])->assertSessionHasNoErrors();
        $this->register($tournament, $caio, ['partner' => 'beto'])->assertSessionHasNoErrors();
        $this->assertSame(0, TournamentEntry::query()->where('status', 'confirmed')->count());
        $this->actingAs($beto)->get('/clube/campeonatos')->assertInertia(fn ($page) => $page->has('invitations', 2)->has('notices', 2));
        [$first, $second] = TournamentInvitation::query()->orderBy('id')->get()->all();
        $answer = ['rules_accepted' => true, 'rules_version' => 1];
        $this->actingAs($duda)->post("/jogos/campeonatos/convites/{$first->id}/aceitar", $answer)->assertNotFound();
        $this->actingAs($beto)->post("/jogos/campeonatos/convites/{$first->id}/aceitar", $answer)->assertSessionHasNoErrors();
        $this->post("/jogos/campeonatos/convites/{$second->id}/aceitar", $answer)->assertNotFound();
        $this->assertSame(['ana e beto'], TournamentEntry::query()->where('status', 'confirmed')->with('members.profile')->get()->map->label()->all());

        // Caio is still waiting: another partner, a refusal and another one.
        $this->actingAs($caio)->put("/jogos/campeonatos/{$tournament->slug}/parceiro", ['partner' => 'beto'])->assertSessionHasErrors('tournament');
        $this->put("/jogos/campeonatos/{$tournament->slug}/parceiro", ['partner' => 'duda'])->assertSessionHasNoErrors();
        $invitation = TournamentInvitation::query()->sole();
        $this->actingAs($duda)->post("/jogos/campeonatos/convites/{$invitation->id}/recusar")->assertSessionHas('success');
        $this->assertSame(0, TournamentInvitation::query()->count());

        // The partner leaves before the draw: the pair is undone.
        $this->travel(1)->minutes();
        $this->actingAs($beto)->delete("/jogos/campeonatos/{$tournament->slug}/inscricao")->assertSessionHas('success');
        $this->assertSame(0, TournamentEntry::query()->where('status', 'confirmed')->count());
        $this->actingAs($ana)->get('/clube/campeonatos')->assertInertia(fn ($page) => $page->has('tournaments', 0)->where('notices.0.text', 'O seu parceiro saiu, e a inscrição da dupla foi desfeita. Você pode se inscrever de novo.'));
    }

    public function test_an_individual_championship_from_the_registration_to_the_title(): void
    {
        $tournament = $this->published();
        $players = $this->registered($tournament, 5);
        $this->step($tournament, 'gerar-chaves')->assertSessionHasErrors('tournament');
        $this->step($tournament, 'iniciar')->assertSessionHasErrors('tournament');
        $this->started($tournament);
        $this->step($tournament, 'gerar-chaves')->assertSessionHasNoErrors();

        $this->assertSame([4, 2, 1], TournamentPairing::query()->where('tournament_id', $tournament->id)->get()->countBy('round')->values()->all());
        $this->assertSame(3, TournamentPairing::query()->where('outcome', PairingOutcome::Bye)->count());
        $this->get("/jogos/campeonatos/{$tournament->slug}")->assertInertia(fn ($page) => $page->where('tournament.draw.seed', $tournament->draw_seed)->has('tournament.rounds', 3)->where('tournament.rounds.0.name', 'Quartas de final'));
        // Two byes met, so one pairing of the second round already has a time: the one of its round.
        $waiting = TournamentPairing::query()->where('round', 2)->where('status', PairingStatus::Scheduled)->sole();
        $this->assertTrue($waiting->scheduled_at->equalTo($tournament->starts_at->addHour()));

        $first = TournamentPairing::query()->where('round', 1)->where('status', PairingStatus::Scheduled)->sole();
        $this->play($this->at($tournament, 1, $first->position), 1);
        $this->assertSame([PairingOutcome::Played, $first->away_entry_id], [$first->refresh()->outcome, $first->winner_entry_id]);
        $this->play($this->at($tournament, 2, 0));
        $this->play($this->at($tournament, 2, 1));
        $final = $this->play($this->at($tournament, 3, 0), 1);

        $this->assertSame(TournamentStatus::Finished, $tournament->refresh()->status);
        $champion = $this->side($this->at($tournament, 3, 0), 1)[0];
        $this->assertSame(['champion' => 1, 'runner_up' => 1], PlayerAchievement::query()->get()->countBy(fn ($achievement) => $achievement->kind->value)->sortKeys()->all());
        $this->get("/clube/jogadores/{$champion->playerProfile->nickname}")->assertInertia(fn ($page) => $page->has('achievements', 1)->where('achievements.0.label', 'Campeão')->where('achievements.0.tournament', 'Copa do Galpão 1ª edição'));
        $this->get('/jogos/campeonatos')->assertInertia(fn ($page) => $page->has('current', 0)->where('past.0.champion', $champion->playerProfile->nickname));
        $this->assertSame(4, TournamentGame::query()->count());
        $this->assertSame([12, 5], TournamentGame::query()->latest('id')->first()->score);

        // Nothing for the classification of the hall, and the totals of the person count as any table.
        $this->assertSame(0, RankedMatch::query()->count());
        $this->assertSame(8, (int) DB::table('player_game_stats')->sum('played'));
        // The public page knows nothing of the people but the nickname.
        auth()->logout();
        $page = $this->get("/jogos/campeonatos/{$tournament->slug}")->getContent();
        foreach ($players as $user) {
            $this->assertStringNotContainsString($user->email, html_entity_decode((string) $page));
        }

        // The plays leave after 30 days; the bracket and its results stay.
        $this->travel(31)->days();
        Artisan::call('games:prune');
        $this->assertSame([0, 4, 2], [GameRoom::query()->count(), TournamentGame::query()->count(), PlayerAchievement::query()->count()]);
        $this->assertSame($final->winner_entry_id, $final->refresh()->winner_entry_id);
    }

    public function test_pairs_in_best_of_three_with_abandonment_and_another_game_without_winner(): void
    {
        $tournament = $this->published(['format' => 'duplas', 'best_of' => 3, 'target' => 24, 'flor' => false]);
        $this->pair($tournament, $this->player('a1'), $this->player('a2'));
        $this->pair($tournament, $this->player('b1'), $this->player('b2'));
        $this->started($tournament);
        $pairing = $this->at($tournament, 1, 0);
        $room = $this->open($pairing);

        $this->assertSame(['flor' => false, 'target' => 24], collect($room->config)->sortKeys()->all());
        $seats = $room->currentMatch->players->pluck('player_profile_id', 'seat');
        $this->assertSame(array_map(fn (User $user): int => $user->playerProfile->id, [$this->side($pairing, 0)[0], $this->side($pairing, 1)[0], $this->side($pairing, 0)[1], $this->side($pairing, 1)[1]]), $seats->all());

        $this->assertNull($this->begin($room));
        $this->assertNull($pairing->refresh()->deadline_at);
        $this->finish($room, ['winner' => 0, 'score' => [24, 3]]);
        $pairing->refresh();
        $this->assertSame([PairingStatus::Live, 1, 0], [$pairing->status, $pairing->home_wins, $pairing->away_wins]);
        $this->assertTrue($pairing->deadline_at->equalTo(now()->addMinutes(10)));

        // Long after the time of an ordinary rematch, still inside the deadline that was extended.
        $this->assertNull($this->begin($room));
        $this->finish($room, ['reason' => 'disconnected', 'winner' => 1, 'left' => 0, 'score' => [10, 12]]);
        $this->assertSame([1, 1], [$pairing->refresh()->home_wins, $pairing->away_wins]);
        $this->assertSame(1, TournamentIncident::query()->where('kind', TournamentIncidentKind::Abandonment)->count());

        // Nobody left at the table: the third one is played again, at another table, with the same score.
        $this->assertNull($this->begin($room));
        $this->finish($room, ['reason' => 'both_absent', 'winner' => null, 'score' => [1, 1]]);
        $pairing->refresh();
        $this->assertSame([PairingStatus::Scheduled, null, 1, 1], [$pairing->status, $pairing->game_room_id, $pairing->home_wins, $pairing->away_wins]);
        $this->assertNotNull($room->refresh()->closed_at);
        $this->actingAs($this->side($pairing, 0)[0])->get("/jogos/mesas/{$room->uuid}")->assertOk()->assertInertia(fn ($page) => $page->where('tournament.url', route('tournaments.show', $tournament)));
        $again = $this->open($this->at($tournament, 1, 0));
        $this->assertNotSame($room->id, $again->id);
        $this->assertNull($this->begin($again));
        $this->finish($again, ['winner' => 1, 'score' => [9, 24]]);

        $this->assertSame([TournamentStatus::Finished, $pairing->away_entry_id], [$tournament->refresh()->status, $pairing->refresh()->winner_entry_id]);
        $this->assertSame([1, 2, 3, 4], TournamentGame::query()->orderBy('number')->pluck('number')->all());
        $this->assertSame(2, PlayerAchievement::query()->where('kind', 'champion')->count());
        $this->assertSame('closed', $this->begin($again), 'no other game after the decision');
    }

    public function test_tables_of_a_championship_are_closed_to_everybody_else(): void
    {
        $tournament = $this->published();
        $players = $this->registered($tournament, 4);
        $this->started($tournament);
        $pairing = $this->at($tournament, 1, 0);
        $room = $this->open($pairing);
        $host = $this->side($pairing, 0)[0];
        $stranger = $this->side($this->at($tournament, 1, 1), 0)[0];

        $this->assertSame([], app(LobbyTables::class)->snapshot()['tables']);
        $this->assertFalse($room->isPublic());
        foreach ([$stranger, $this->player('curioso'), $this->admin] as $other) {
            $this->actingAs($other)->get("/jogos/mesas/{$room->uuid}")->assertNotFound();
            $this->post("/jogos/mesas/{$room->uuid}/conexao")->assertNotFound();
        }
        $this->actingAs($stranger)->post("/jogos/salao/mesas/{$room->uuid}")->assertNotFound();
        $this->post("/jogos/campeonatos/confrontos/{$pairing->id}/presenca")->assertNotFound();

        $this->actingAs($host)->get("/jogos/mesas/{$room->uuid}")->assertOk()->assertInertia(fn ($page) => $page->where('tournament.title', 'Copa do Galpão 1ª edição')->where('room.invite', null));
        $this->post("/jogos/mesas/{$room->uuid}/conexao")->assertOk();
        // Nobody leaves the bracket through the buttons of an ordinary table, nor opens one of these.
        $this->post("/jogos/mesas/{$room->uuid}/cancelar")->assertForbidden();
        $this->post("/jogos/mesas/{$room->uuid}/lugar", ['seat' => 3])->assertForbidden();
        $this->post("/jogos/mesas/{$room->uuid}/parceiro", ['partner' => 'qualquer'])->assertForbidden();
        $this->post('/jogos/mesas', ['game' => 'truco-gaucho', 'target' => 12, 'flor' => true, 'visibility' => 'tournament'])->assertSessionHasErrors('visibility');
        $this->assertSame(GameMatchStatus::Waiting, $room->fresh()->currentMatch->status);
        // It does not count for the limit of tables of the account.
        config(['games.max_active_rooms' => 1]);
        $this->post('/jogos/mesas', ['game' => 'truco-gaucho', 'target' => 12, 'flor' => true])->assertSessionHasNoErrors();
        $this->assertCount(4, $players);
    }

    public function test_a_repeated_result_counts_once_and_a_different_one_is_an_occurrence(): void
    {
        $tournament = $this->published(['best_of' => 3]);
        $this->registered($tournament, 2);
        $this->started($tournament);
        $pairing = $this->at($tournament, 1, 0);
        $room = $this->open($pairing);
        $this->begin($room);
        $this->finish($room, ['winner' => 0, 'refused' => [0, 50]]);
        $this->finish($room, ['winner' => 0])->assertJsonPath('results', ['ok']);
        $this->finish($room, ['winner' => 1])->assertJsonPath('results', ['closed']);
        $pairing->refresh();
        $this->assertSame([1, 0, 1], [$pairing->home_wins, $pairing->away_wins, TournamentGame::query()->count()]);
        $this->assertSame(['conflicting_result', 'refused_actions'], TournamentIncident::query()->get()->map(fn ($incident) => $incident->kind->value)->sort()->values()->all());

        $incident = TournamentIncident::query()->firstOrFail();
        $this->actingAs($this->admin)->post("/admin/campeonatos/ocorrencias/{$incident->id}", ['note' => 'Conferido.'])->assertSessionHas('success');
        $this->assertNotNull($incident->refresh()->reviewed_at);
    }

    public function test_absence_before_and_at_the_table(): void
    {
        $tournament = $this->published();
        $this->registered($tournament, 8);
        $this->started($tournament);
        $pairings = array_map(fn (int $position): TournamentPairing => $this->at($tournament, 1, $position), [0, 1, 2, 3]);
        $one = $this->side($pairings[0], 0)[0];
        $this->actingAs($one)->post("/jogos/campeonatos/confrontos/{$pairings[0]->id}/presenca")->assertSessionHasErrors('tournament');
        $this->travelTo($tournament->starts_at->subMinutes(5));
        $this->tick();
        $this->tick();
        $this->assertSame(1, $one->notifications()->where('data', 'like', '%Confirme a presen%')->count());

        // 0: only home came. 1: nobody. 2 and 3: the table is open.
        $this->checkIn($pairings[0], $one);
        $this->open($pairings[2]);
        $this->open($pairings[3]);
        $this->travelTo($tournament->starts_at->addMinutes(9));
        $this->tick();
        $this->assertSame(PairingStatus::Scheduled, $pairings[0]->refresh()->status);
        // Inside the tolerance, presence still counts; at the table, only one of the second pairing got ready.
        $this->agreed = [$pairings[2]->refresh()->room->uuid => [1]];
        $this->travelTo($tournament->starts_at->addMinutes(10));
        $this->travel(1)->seconds();
        $this->actingAs($this->side($pairings[1], 0)[0])->post("/jogos/campeonatos/confrontos/{$pairings[1]->id}/presenca")->assertSessionHasErrors('tournament');
        $this->tick();

        $results = array_map(fn (TournamentPairing $pairing): array => [$pairing->refresh()->outcome, $pairing->sideOf($pairing->winner_entry_id)], $pairings);
        $this->assertSame([[PairingOutcome::Walkover, 0], [PairingOutcome::DoubleWalkover, null], [PairingOutcome::Walkover, 1], [PairingOutcome::DoubleWalkover, null]], $results);
        // Who had nobody to play against is already in the final.
        $this->assertSame([PairingOutcome::NoOpponent, PairingOutcome::NoOpponent], [$this->at($tournament, 2, 0)->outcome, $this->at($tournament, 2, 1)->outcome]);
        $this->assertSame(PairingStatus::Scheduled, $this->at($tournament, 3, 0)->status);
        $this->assertNotNull(GameRoom::query()->whereKey($pairings[2]->game_room_id)->value('closed_at'));
        $this->assertSame(4, TournamentIncident::query()->count());
    }

    public function test_nobody_loses_because_of_the_service(): void
    {
        $tournament = $this->published();
        $this->registered($tournament, 2);
        $this->started($tournament);
        $pairing = $this->at($tournament, 1, 0);
        // The scheduler was away during the whole deadline.
        $this->travelTo($tournament->starts_at->addMinutes(30));
        $this->tick();
        $this->assertSame(PairingStatus::Scheduled, $pairing->refresh()->status);
        $this->assertTrue($pairing->deadline_at->equalTo(now()->addMinutes(10)));

        $this->open($pairing);
        foreach ([fn () => $this->serverUp = false, fn () => [$this->serverUp = true, $this->uptime = 60], fn () => [$this->uptime = 100000, $this->agreed = [$pairing->refresh()->room->uuid => [0, 1]]], fn () => app(Multiplayer::class)->setEnabled(false)] as $failure) {
            $failure();
            // Minute by minute, as the scheduler does.
            for ($minute = 0; $minute < 11; $minute++) {
                $this->travel(1)->minutes();
                $this->tick();
            }
            $this->assertSame(PairingStatus::Live, $pairing->refresh()->status);
            $this->assertTrue($pairing->deadline_at->isFuture());
        }
        $this->assertSame(TournamentIncidentKind::ServiceFailure, TournamentIncident::query()->latest('id')->first()->kind);
        app(Multiplayer::class)->setEnabled(true);
        $this->agreed = [];
        for ($minute = 0; $minute < 11; $minute++) {
            $this->travel(1)->minutes();
            $this->tick();
        }
        $this->assertSame([PairingOutcome::DoubleWalkover, TournamentStatus::Finished, 0], [$pairing->refresh()->outcome, $tournament->refresh()->status, PlayerAchievement::query()->count()]);
    }

    public function test_the_administration_reschedules_suspends_and_decides(): void
    {
        $tournament = $this->published();
        $this->registered($tournament, 4);
        $this->started($tournament);
        [$a, $b] = [$this->at($tournament, 1, 0), $this->at($tournament, 1, 1)];
        $room = $this->open($a);
        $url = "/admin/campeonatos/confrontos/{$a->id}";
        $this->actingAs($this->admin)->post("{$url}/remarcar", ['at' => '2026-12-21T20:00'])->assertSessionHasErrors('reason');
        $this->post("{$url}/remarcar", ['at' => '2026-12-01T20:00', 'reason' => 'Queda de luz'])->assertSessionHasErrors('tournament');
        $this->post("{$url}/remarcar", ['at' => '2026-12-21T20:00', 'reason' => 'Queda de luz'])->assertSessionHasNoErrors();
        $a->refresh();
        $this->assertSame([PairingStatus::Scheduled, '2026-12-21 23:00:00', 0, null], [$a->status, $a->scheduled_at->toDateTimeString(), $a->present()->count(), $a->game_room_id]);
        $this->assertNotNull($room->refresh()->closed_at);
        $this->assertSame(0, TournamentGame::query()->count(), 'the table that was closed is not a result');

        $room = $this->open($this->at($tournament, 1, 1));
        $this->begin($room);
        $this->actingAs($this->admin)->post("/admin/campeonatos/confrontos/{$b->id}/remarcar", ['at' => '2026-12-21T20:00', 'reason' => 'Queda de luz'])->assertSessionHasErrors('tournament');
        $this->step($tournament, 'suspender', ['reason' => 'Manutenção do servidor']);
        $this->travel(5)->hours();
        $this->tick();
        $this->assertSame(PairingStatus::Scheduled, $a->refresh()->status, 'no deadline while suspended');
        $this->finish($room, ['winner' => 1]);
        $this->assertSame(PairingStatus::Finished, $b->refresh()->status, 'a game in progress counts');
        $this->step($tournament, 'retomar');
        $this->travelTo($a->refresh()->scheduled_at);
        $this->tick();

        $this->post("{$url}/wo", ['winner' => $b->home_entry_id, 'reason' => 'Combinado entre os dois'])->assertSessionHasErrors('tournament');
        $this->post("{$url}/wo", ['winner' => $a->away_entry_id, 'reason' => 'Aviso de ausência'])->assertSessionHasNoErrors();
        $this->assertSame([PairingOutcome::Walkover, $a->away_entry_id], [$a->refresh()->outcome, $a->winner_entry_id]);
        $this->assertSame($a->away_entry_id, $this->at($tournament, 2, 0)->home_entry_id);

        // A round that has not begun goes to another time, and never before the previous one.
        $this->put("/admin/campeonatos/{$tournament->slug}/rodadas/2", ['at' => '2026-12-23T20:00'])->assertSessionHasNoErrors();
        $this->assertSame('2026-12-23 23:00:00', $this->at($tournament, 2, 0)->scheduled_at->toDateTimeString());
        $this->get("/admin/campeonatos/{$tournament->slug}")->assertOk()->assertInertia(fn ($page) => $page->component('admin/tournaments/show')->where('log', fn ($log) => collect($log)->pluck('reason')->contains('Aviso de ausência')));
    }

    public function test_a_result_is_corrected_only_with_the_rounds_after_it(): void
    {
        $tournament = $this->published();
        $this->registered($tournament, 4);
        $this->started($tournament);
        $first = $this->play($this->at($tournament, 1, 0));
        $url = "/admin/campeonatos/confrontos/{$first->id}/corrigir";
        $right = ['winner' => $first->away_entry_id, 'reason' => 'O placar foi lançado errado'];
        // Nothing after it has begun.
        $this->actingAs($this->admin)->post($url, $right)->assertSessionHasNoErrors();
        $this->assertSame([$first->away_entry_id, PairingOutcome::Corrected], [$this->at($tournament, 2, 0)->home_entry_id, $first->refresh()->outcome]);
        $this->post($url, $right)->assertSessionHasErrors('tournament');

        $this->play($this->at($tournament, 1, 1));
        $final = $this->play($this->at($tournament, 2, 0));
        $this->assertSame(TournamentStatus::Finished, $tournament->refresh()->status);
        $back = ['winner' => $first->home_entry_id, 'reason' => 'A correção é que estava errada'];
        $this->actingAs($this->admin)->post($url, $back)->assertSessionHasErrors('tournament');
        $this->assertSame([$first->away_entry_id, 2], [$first->refresh()->winner_entry_id, PlayerAchievement::query()->count()]);

        // The time of the final is long gone: the new one leaves time to hear about it.
        $this->travel(3)->days();
        $this->post($url, $back + ['replay' => true])->assertSessionHasNoErrors();
        $final = $this->at($tournament, 2, 0);
        $this->assertTrue($final->scheduled_at->gt(now()->addMinutes(29)));
        $this->assertSame([PairingStatus::Scheduled, $first->home_entry_id, null, 0], [$final->status, $final->home_entry_id, $final->winner_entry_id, $final->games()->count()]);
        $this->assertSame([TournamentStatus::Running, 0], [$tournament->refresh()->status, PlayerAchievement::query()->count()]);
        $this->assertSame(1, TournamentGame::query()->whereNotNull('voided_at')->count());

        $this->play($final, 1);
        $this->assertSame([TournamentStatus::Finished, 2], [$tournament->refresh()->status, PlayerAchievement::query()->count()]);
        // The result of the final itself: the titles change hands.
        $champion = PlayerAchievement::query()->where('kind', 'champion')->value('player_profile_id');
        $this->actingAs($this->admin)->post("/admin/campeonatos/confrontos/{$final->id}/corrigir", ['winner' => $final->home_entry_id, 'reason' => 'Placar conferido'])->assertSessionHasNoErrors();
        $this->assertSame($champion, PlayerAchievement::query()->where('kind', 'runner_up')->value('player_profile_id'));
        $this->assertSame(3, AdminAuditLog::query()->where('action', 'tournaments.result_corrected')->count());
    }

    public function test_leaving_after_the_draw_gives_the_victory_to_the_other_side(): void
    {
        $tournament = $this->published();
        $this->registered($tournament, 4);
        $this->started($tournament);
        $a = $this->at($tournament, 1, 0);
        $room = $this->open($a);
        $this->begin($room);
        [$gone] = $this->side($a, 0);
        $this->actingAs($this->admin)->post("/admin/jogadores/{$gone->playerProfile->id}/suspender", ['reason' => 'Ofensa repetida'])->assertSessionHasNoErrors();
        $a->refresh();
        $this->assertSame([PairingOutcome::Walkover, $a->away_entry_id], [$a->outcome, $a->winner_entry_id]);
        $this->assertFalse($room->fresh()->currentMatch->status->isActive());

        // The winner waits for the final and deletes the account: whoever arrives is the champion.
        [$deleted] = $this->side($a->load('away.members.profile.user'), 1);
        app(DeletePlayerAccount::class)->handle($deleted);
        $b = $this->at($tournament, 1, 1);
        $this->actingAs($this->side($b, 0)[0])->delete("/jogos/campeonatos/{$tournament->slug}/inscricao")->assertSessionHas('success');

        $this->assertSame([TournamentStatus::Finished, PairingOutcome::Walkover], [$tournament->refresh()->status, $this->at($tournament, 2, 0)->outcome]);
        $this->assertSame([$this->side($b, 1)[0]->playerProfile->id], PlayerAchievement::query()->pluck('player_profile_id')->all());
        $this->get("/jogos/campeonatos/{$tournament->slug}")->assertOk()->assertSee('Jogador removido')->assertDontSee($deleted->playerProfile->nickname);
    }

    public function test_cancelling_closes_the_tables_and_gives_no_title(): void
    {
        $tournament = $this->published();
        $this->registered($tournament, 2);
        $this->started($tournament);
        $room = $this->open($this->at($tournament, 1, 0));
        $this->begin($room);
        $this->step($tournament, 'cancelar')->assertSessionHasErrors('reason');
        $this->step($tournament, 'cancelar', ['reason' => 'Falta de participantes'])->assertSessionHasNoErrors();
        $this->assertSame([TournamentStatus::Cancelled, PairingStatus::Cancelled], [$tournament->refresh()->status, $this->at($tournament, 1, 0)->status]);
        $this->assertSame(GameEndReason::Admin, $room->fresh()->currentMatch->end_reason);
        $this->assertSame([0, 0], [PlayerAchievement::query()->count(), TournamentGame::query()->count()]);
        $this->put("/admin/campeonatos/{$tournament->slug}", $this->form(['name' => 'Outro']))->assertSessionHasErrors('tournament');
        $this->get("/jogos/campeonatos/{$tournament->slug}")->assertInertia(fn ($page) => $page->where('tournament.closingReason', 'Falta de participantes'));
    }

    public function test_after_the_registrations_the_game_does_not_change(): void
    {
        $tournament = $this->published();
        $this->registered($tournament, 3);
        $this->actingAs($this->admin)->put("/admin/campeonatos/{$tournament->slug}", $this->form(['target' => 24, 'best_of' => 3, 'capacity' => 4, 'starts_at' => '2026-12-20T15:00']))->assertSessionHasNoErrors();
        $tournament->refresh();
        $this->assertSame([12, 1, 4, 2], [$tournament->config['target'], $tournament->best_of, $tournament->capacity, $tournament->rules_version]);
        $this->put("/admin/campeonatos/{$tournament->slug}", $this->form(['capacity' => 2]))->assertSessionHasErrors('tournament');
        $this->started($tournament);
        $this->put("/admin/campeonatos/{$tournament->slug}", $this->form(['name' => 'Outro nome', 'description' => 'Nova descrição', 'capacity' => 64]))->assertSessionHasNoErrors();
        $this->assertSame(['Copa do Galpão', 'Nova descrição', 4], [$tournament->refresh()->name, $tournament->description, $tournament->capacity]);
        $this->assertSame('truco-gaucho', GameCatalog::TRUCO);
    }

    public function test_signing_in_from_a_championship_comes_back_to_it(): void
    {
        $tournament = $this->published();
        $player = $this->player('voltou');
        auth()->logout();
        $this->get("/jogos/campeonatos/{$tournament->slug}")->assertOk();
        $this->post('/login', ['email' => $player->email, 'password' => 'password'])->assertRedirect("/jogos/campeonatos/{$tournament->slug}");
    }
}
