<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Games\Ranking\RebuildLadder;
use App\Actions\Players\DeletePlayerAccount;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Enums\RankingAlertKind;
use App\Enums\RankingAlertStatus;
use App\Enums\UserRole;
use App\Models\AdminAuditLog;
use App\Models\GameMatch;
use App\Models\GameRoom;
use App\Models\PlayerRating;
use App\Models\PortalSetting;
use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\RankingAlert;
use App\Models\RatingLadder;
use App\Models\User;
use App\Support\Games\Elo;
use App\Support\Games\GameCatalog;
use App\Support\Games\InternalSignature;
use App\Support\Games\RankingSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** DESG-14: the points of the public matches, seen from Laravel. */
class GamesRankingTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'test-secret-test-secret-test-secret-00';

    private const NOTHING = ['initial_rating' => 1000, 'k_factor' => 32, 'min_matches' => 5, 'opponent_limit' => null];

    protected function setUp(): void
    {
        parent::setUp();
        config(['games.server.secret' => self::SECRET]);
        Http::fake(['*/internal/*' => Http::response(['ready' => true, 'ok' => true])]);
        Http::preventStrayRequests();
        app(RankingSettings::class)->setEnabled(true);
        // Without the limit, except in the tests about it.
        app(RankingSettings::class)->setParameters(self::NOTHING);
    }

    /** @return list<User> */
    private function people(string ...$nicknames): array
    {
        return array_values(array_map(fn (string $nickname): User => User::factory()->player(['nickname' => $nickname, 'adult_declared_at' => now()])->create(), $nicknames));
    }

    private function admin(): User
    {
        return User::factory()->create(['role' => UserRole::Admin]);
    }

    /** @param list<User|null> $people By seat; null is a guest. */
    private function playing(array $people, GameRoomVisibility $visibility = GameRoomVisibility::Public): GameMatch
    {
        $format = count($people) === 2 ? 'individual' : 'duplas';
        $room = new GameRoom;
        $room->forceFill([
            'game' => 'truco-gaucho', 'format' => $format, 'visibility' => $visibility, 'config' => ['target' => 12, 'flor' => true], 'expires_at' => now()->addHour(),
            'invite_hash' => $visibility === GameRoomVisibility::Public ? null : hash('sha256', uniqid()),
            'rules_id' => GameCatalog::format('truco-gaucho', $format)['rules_id'], 'rules_version' => '2024.1',
        ])->save();
        $match = $room->matches()->create(['number' => 1, 'status' => GameMatchStatus::Playing, 'started_at' => now(), 'last_action_at' => now(), 'last_seq' => 30]);
        foreach ($people as $seat => $user) {
            $match->players()->create(['seat' => $seat, 'player_profile_id' => $user?->playerProfile->id, 'is_guest' => $user === null, 'guest_hash' => $user === null ? hash('sha256', uniqid()) : null, 'nickname' => $user?->playerProfile->nickname ?? 'visita']);
        }

        return $match;
    }

    /** @param array<string, mixed> $finish */
    private function finish(GameMatch $match, array $finish): TestResponse
    {
        $body = (string) json_encode(['items' => [['match' => $match->uuid, 'finish' => $finish + ['reason' => 'completed', 'winner' => 0, 'left' => null, 'score' => [12, 5]]]]]);
        $timestamp = (string) now()->getTimestamp();

        return $this->call('POST', '/internal/jogos/commit', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_GAMES_TIMESTAMP' => $timestamp, 'HTTP_X_GAMES_SIGNATURE' => InternalSignature::sign(self::SECRET, $timestamp, 'POST', '/internal/jogos/commit', $body),
        ], $body)->assertOk();
    }

    /** @param list<User|null> $people */
    private function play(array $people, int $winner = 0, GameRoomVisibility $visibility = GameRoomVisibility::Public): GameMatch
    {
        $match = $this->playing($people, $visibility);
        $this->finish($match, ['winner' => $winner])->assertJsonPath('results', ['ok']);

        return $match->refresh();
    }

    /** @return array{int, int, int}|null Points, matches and victories. */
    private function rating(User $user, string $format = 'individual'): ?array
    {
        $rating = PlayerRating::query()->where('player_profile_id', $user->playerProfile->id)->where('rating_ladder_id', RatingLadder::of('truco-gaucho', $format)->id)->first();

        return $rating === null ? null : [$rating->rating, $rating->played, $rating->won];
    }

    private function ranked(GameMatch $match): RankedMatch
    {
        return RankedMatch::query()->where('game_match_id', $match->id)->sole();
    }

    public function test_the_calculation(): void
    {
        $this->assertSame(16, Elo::change([1000], [1000], 32));
        $this->assertSame(8, Elo::change([1200], [1000], 32));
        $this->assertSame(24, Elo::change([1000], [1200], 32));
        // A team is worth its average, whoever carries it.
        $this->assertSame(16, Elo::change([1400, 600], [1000, 1000], 32));
        $this->assertSame(0, Elo::change([3000], [1000], 32));
    }

    public function test_individual_victory_and_defeat(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $match = $this->play([$ana, $bia], winner: 1);
        $this->assertSame([[984, 1, 0], [1016, 1, 1]], [$this->rating($ana), $this->rating($bia)]);
        $this->assertSame([[1000, -16], [1000, 16]], $this->ranked($match)->players->map(fn (RankedMatchPlayer $player): array => [$player->rating_before, $player->change])->all());
        // The favourite gains less than the other would.
        $this->play([$ana, $bia], winner: 1);
        $this->assertSame([[969, 2, 0], [1031, 2, 2]], [$this->rating($ana), $this->rating($bia)]);
    }

    public function test_pairs_give_points_to_each_person_and_partners_may_change(): void
    {
        [$ana, $bia, $caio, $davi] = $this->people('ana', 'bia', 'caio', 'davi');
        $this->play([$ana, $bia, $caio, $davi]);
        $this->assertSame([[1016, 1, 1], [984, 1, 0], [1016, 1, 1], [984, 1, 0]], array_map(fn (User $user) => $this->rating($user, 'duplas'), [$ana, $bia, $caio, $davi]));
        // Now Ana (1016) with Bia (984) against Caio (1016) and Davi (984): equal averages.
        $this->play([$ana, $caio, $bia, $davi], winner: 1);
        $this->assertSame([[1000, 2, 1], [968, 2, 0], [1032, 2, 2], [1000, 2, 1]], array_map(fn (User $user) => $this->rating($user, 'duplas'), [$ana, $bia, $caio, $davi]));
        $this->assertNull($this->rating($ana, 'individual'));
    }

    public function test_the_ladders_do_not_mix(): void
    {
        [$ana, $bia, $caio, $davi] = $this->people('ana', 'bia', 'caio', 'davi');
        $this->play([$ana, $bia]);
        $this->play([$ana, $bia, $caio, $davi], winner: 1);
        $this->assertSame([[1016, 1, 1], [984, 1, 0]], [$this->rating($ana), $this->rating($ana, 'duplas')]);
        $this->assertNull($this->rating($caio));
    }

    public function test_only_finished_public_matches_between_accounts_count(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $this->play([$ana, $bia], visibility: GameRoomVisibility::Private);
        $this->play([$ana, null]);
        foreach ([['both_absent', null], ['cancelled', null], ['admin', null], ['infrastructure', null], ['account_removed', 0]] as [$reason, $winner]) {
            $this->finish($this->playing([$ana, $bia]), ['reason' => $reason, 'winner' => $winner]);
        }
        $this->assertSame([0, 0], [RankedMatch::query()->count(), PlayerRating::query()->count()]);

        app(RankingSettings::class)->setEnabled(false);
        $this->play([$ana, $bia]);
        $this->assertSame(0, RankedMatch::query()->count());
        // What ended while it was off does not come back when it is turned on.
        app(RankingSettings::class)->setEnabled(true);
        Artisan::call('games:prune');
        $this->assertSame(0, RankedMatch::query()->count());
    }

    public function test_leaving_loses_points_for_the_whole_team(): void
    {
        [$ana, $bia, $caio, $davi] = $this->people('ana', 'bia', 'caio', 'davi');
        foreach (['forfeit', 'disconnected', 'inactivity'] as $index => $reason) {
            $this->finish($this->playing([$ana, $bia, $caio, $davi]), ['reason' => $reason, 'winner' => 1, 'left' => 2, 'score' => [3, 4]]);
            $this->assertSame([$index + 1, 0], array_slice($this->rating($ana, 'duplas'), 1));
        }
        $this->assertSame($this->rating($ana, 'duplas'), $this->rating($caio, 'duplas'));
    }

    public function test_the_same_result_counts_once_and_a_different_one_is_noted(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $match = $this->play([$ana, $bia]);
        $this->finish($match, [])->assertJsonPath('results', ['ok']);
        $this->assertSame([1016, 1, 1], $this->rating($ana));
        $this->assertSame(0, RankingAlert::query()->count());

        $this->finish($match, ['winner' => 1, 'score' => [5, 12]])->assertJsonPath('results', ['closed']);
        $this->finish($match, ['winner' => 1, 'score' => [5, 12]])->assertJsonPath('results', ['closed']);
        $this->assertSame([[1016, 1, 1], [984, 1, 0]], [$this->rating($ana), $this->rating($bia)]);
        $alert = RankingAlert::query()->sole();
        $this->assertSame([RankingAlertKind::ConflictingResult, 2, $match->id], [$alert->kind, $alert->occurrences, $alert->game_match_id]);
    }

    public function test_a_browser_cannot_send_results(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $match = $this->playing([$ana, $bia]);
        $this->actingAs($ana)->postJson('/internal/jogos/commit', ['items' => [['match' => $match->uuid, 'finish' => ['reason' => 'completed', 'winner' => 0, 'score' => [12, 0]]]]])->assertNotFound();
        $this->actingAs($ana)->patch('/clube/perfil', ['nickname' => 'ana', 'show_location' => false, 'is_public' => true, 'rating' => 9999]);
        $this->assertSame([GameMatchStatus::Playing, 0], [$match->refresh()->status, PlayerRating::query()->count()]);
        foreach (['/admin/classificacao' => 'get', '/admin/classificacao/reprocessar' => 'post', '/admin/classificacao/ativacao' => 'put', '/admin/classificacao/parametros' => 'put'] as $path => $method) {
            $response = $this->actingAs($ana)->{$method}($path);
            $method === 'get' ? $response->assertRedirect() : $response->assertForbidden();
        }
        $this->assertSame(0, AdminAuditLog::query()->where('action', 'like', 'ranking.%')->count());
    }

    public function test_refused_actions_repeated_opponents_and_abandons_are_noted_without_punishing(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $this->finish($this->playing([$ana, $bia]), ['refused' => [0, 2]]);
        $this->assertSame(0, RankingAlert::query()->count());
        $this->finish($this->playing([$ana, $bia]), ['refused' => [0, 7]]);
        $alert = RankingAlert::query()->sole();
        $this->assertSame([RankingAlertKind::RefusedActions, $bia->playerProfile->id, ['refused' => 7]], [$alert->kind, $alert->player_profile_id, $alert->details]);

        for ($index = 0; $index < 4; $index++) {
            $this->play([$ana, $bia]);
        }
        $repeated = RankingAlert::query()->where('kind', RankingAlertKind::RepeatedOpponents)->sole();
        $this->assertSame([2, ['matches' => 6]], [$repeated->occurrences, $repeated->details]);
        $this->assertSame([$ana->playerProfile->id, $bia->playerProfile->id], array_values(RankingAlert::query()->where('kind', RankingAlertKind::OneSided)->sole()->only(['player_profile_id', 'other_profile_id'])));
        // No limit yet: everything counted.
        $this->assertSame(6, $this->rating($ana)[1]);

        for ($index = 0; $index < 3; $index++) {
            $match = $this->playing([$ana, $bia]);
            $match->update(['last_seq' => 2]);
            $this->finish($match, ['reason' => 'forfeit', 'winner' => 0, 'left' => 1, 'score' => [0, 0]]);
        }
        $this->assertSame(3, RankingAlert::query()->where('kind', RankingAlertKind::EarlyAbandon)->sole()->occurrences);
        $this->assertSame($bia->playerProfile->id, RankingAlert::query()->where('kind', RankingAlertKind::FrequentAbandons)->sole()->player_profile_id);
        $this->assertTrue($bia->refresh()->is_active);
    }

    public function test_one_victory_of_the_other_side_takes_away_the_one_sided_sign(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        foreach ([0, 0, 1, 0, 0, 0] as $winner) {
            $this->play([$ana, $bia], $winner);
        }
        $this->assertSame(0, RankingAlert::query()->where('kind', RankingAlertKind::OneSided)->count());
    }

    public function test_the_limit_between_the_same_opponents(): void
    {
        app(RankingSettings::class)->setParameters(['opponent_limit' => 2] + self::NOTHING);
        [$ana, $bia, $caio, $davi] = $this->people('ana', 'bia', 'caio', 'davi');
        $first = $this->play([$ana, $bia]);
        $this->play([$ana, $bia]);
        $over = $this->play([$ana, $bia]);
        $this->assertTrue($this->ranked($over)->limited);
        $this->assertSame([2, 2], array_slice($this->rating($ana), 1));
        // Against somebody else, and in the other format, it is another count.
        $this->play([$ana, $caio]);
        $this->play([$ana, $bia, $caio, $davi]);
        $this->assertSame([3, 1], [$this->rating($ana)[1], $this->rating($ana, 'duplas')[1]]);
        // What was refused does not count after a recalculation either.
        $before = $this->rating($ana);
        app(RebuildLadder::class)->handle(RatingLadder::of('truco-gaucho', 'individual'));
        $this->assertSame($before, $this->rating($ana));

        $this->travel(25)->hours();
        $this->assertFalse($this->ranked($this->play([$ana, $bia]))->limited);
        $this->assertNotNull($first);
    }

    public function test_by_default_five_matches_between_the_same_opponents_count_in_a_day(): void
    {
        PortalSetting::query()->whereKey(RankingSettings::PARAMETERS)->delete();
        $this->assertSame(5, app(RankingSettings::class)->parameters()['opponent_limit']);
        [$ana, $bia] = $this->people('ana', 'bia');
        for ($index = 0; $index < 6; $index++) {
            $last = $this->play([$ana, $bia]);
        }
        $this->assertSame([5, 5], array_slice($this->rating($ana), 1));
        $this->assertTrue($this->ranked($last)->limited);
    }

    public function test_invalidating_recalculates_what_came_after(): void
    {
        [$ana, $bia, $caio] = $this->people('ana', 'bia', 'caio');
        $wrong = $this->play([$ana, $bia]);
        $this->play([$ana, $caio]);
        $this->play([$caio, $bia]);
        $admin = $this->admin();
        $path = "/admin/classificacao/partidas/{$this->ranked($wrong)->id}/anular";
        $this->actingAs($admin)->post($path, ['reason' => ''])->assertSessionHasErrors('reason');
        $this->post($path, ['reason' => 'Contas combinadas'])->assertSessionHas('success');

        // Exactly as if the first match had never been worth anything.
        $caioAfter = 1000 - 16 + Elo::change([984], [1000], 32);
        $this->assertSame([[1016, 1, 1], [1000 - Elo::change([984], [1000], 32), 1, 0], [$caioAfter, 2, 1]], [$this->rating($ana), $this->rating($bia), $this->rating($caio)]);
        $this->assertSame([0, 0], $this->ranked($wrong)->players->pluck('change')->all());
        $this->assertSame(0, $wrong->refresh()->winner_team);
        $log = AdminAuditLog::query()->where('action', 'ranking.match_invalidated')->sole();
        $this->assertSame(['Contas combinadas', $admin->id, [16, -16]], [$log->properties['reason'], $log->actor_id, array_column($log->properties['removed'], 'change')]);

        $this->post($path, ['reason' => 'De novo a mesma'])->assertSessionHas('error');
        $this->assertSame(1, AdminAuditLog::query()->where('action', 'ranking.match_invalidated')->count());
    }

    public function test_rebuilding_fixes_numbers_and_otherwise_changes_nothing(): void
    {
        $people = $this->people('ana', 'bia', 'caio', 'davi');
        mt_srand(14);
        for ($index = 0; $index < 25; $index++) {
            shuffle($people);
            $this->play($people, $index % 3 === 0 ? 1 : 0);
            if ($index === 10) {
                // Another K from here on: each match keeps the one of its day.
                app(RankingSettings::class)->setParameters(['k_factor' => 20] + self::NOTHING);
            }
        }
        $state = fn (): array => [PlayerRating::query()->orderBy('id')->get(['rating', 'played', 'won'])->toArray(), RankedMatchPlayer::query()->orderBy('id')->get(['rating_before', 'change'])->toArray()];
        $before = $state();
        $this->assertSame(4000, (int) PlayerRating::query()->sum('rating'));

        $ladder = RatingLadder::of('truco-gaucho', 'duplas');
        $this->assertSame(['matches' => 25, 'players' => 0], app(RebuildLadder::class)->handle($ladder));
        $this->assertSame($before, $state());
        PlayerRating::query()->where('player_profile_id', $people[0]->playerProfile->id)->update(['rating' => 5000, 'won' => 99]);
        $this->actingAs($this->admin())->post('/admin/classificacao/reprocessar', ['format' => 'duplas'])->assertSessionHas('success');
        $this->assertSame($before, $state());
        $this->assertSame(1, AdminAuditLog::query()->where('action', 'ranking.rebuilt')->count());
    }

    public function test_details_leave_after_30_days_and_the_points_stay(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $old = $this->play([$ana, $bia]);
        $void = $this->play([$bia, $ana]);
        $this->actingAs($this->admin())->post("/admin/classificacao/partidas/{$this->ranked($void)->id}/anular", ['reason' => 'Resultado combinado']);
        RankingAlert::query()->create(['kind' => RankingAlertKind::EarlyAbandon, 'rating_ladder_id' => RatingLadder::of('truco-gaucho', 'individual')->id, 'player_profile_id' => $ana->playerProfile->id]);
        $this->travel(20)->days();
        $recent = $this->play([$ana, $bia]);
        $before = [$this->rating($ana), $this->rating($bia)];
        $this->actingAs($ana)->get('/clube/partidas')->assertInertia(fn ($page) => $page->has('matches.data', 3));

        $this->travel(11)->days();
        // Out of sight at once, even before the cleaning.
        $this->get('/clube/partidas')->assertInertia(fn ($page) => $page->has('matches.data', 1)->where('historyDays', 30));
        Artisan::call('games:prune');
        $this->assertSame([$recent->id], GameMatch::query()->pluck('id')->all());
        $this->assertSame([1, 2, 0], [RankedMatch::query()->count(), RankedMatchPlayer::query()->count(), RankingAlert::query()->count()]);
        $this->assertSame($before, [$this->rating($ana), $this->rating($bia)]);
        $this->assertModelMissing($old);

        // From the consolidated base, a recalculation still reaches the same numbers.
        $this->assertSame(0, app(RebuildLadder::class)->handle(RatingLadder::of('truco-gaucho', 'individual'))['players']);
        $this->travel(30)->days();
        Artisan::call('games:prune');
        app(RebuildLadder::class)->handle(RatingLadder::of('truco-gaucho', 'individual'));
        $this->assertSame([0, $before], [GameMatch::query()->count(), [$this->rating($ana), $this->rating($bia)]]);
    }

    public function test_deleting_the_account_removes_the_points_and_keeps_the_ones_of_the_others(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $match = $this->play([$ana, $bia]);
        $this->play([$ana, $bia]);
        $before = $this->rating($bia);
        app(DeletePlayerAccount::class)->handle($ana);
        app(RebuildLadder::class)->handle(RatingLadder::of('truco-gaucho', 'individual'));
        $this->assertSame([$before, 1], [$this->rating($bia), PlayerRating::query()->count()]);
        $this->assertNull($this->ranked($match)->players[0]->player_profile_id);
        $this->actingAs($bia)->get('/clube/partidas')->assertInertia(fn ($page) => $page->where('matches.data.0.opponents', ['Jogador removido']));
    }

    public function test_the_public_list_has_positions_search_and_the_own_place(): void
    {
        app(RankingSettings::class)->setParameters(['min_matches' => 2] + self::NOTHING);
        [$ana, $bia, $caio, $davi, $novo] = $this->people('ana', 'bia', 'caio', 'davi', 'novo');
        foreach ([[$ana, $bia], [$ana, $bia], [$caio, $davi], [$caio, $davi], [$novo, $davi]] as $pair) {
            $this->play($pair);
        }
        $this->get('/jogos/classificacao')->assertOk()->assertInertia(fn ($page) => $page->component('portal/games/ranking')
            ->where('open', true)->where('me', null)->where('standings.total', 4)
            ->where('standings.data.0', ['rating' => 1031, 'played' => 2, 'won' => 2, 'lost' => 0, 'rate' => 100, 'position' => 1, 'nickname' => 'ana'])
            // The same points, the same place; the next one skips it.
            ->where('standings.data.1.position', 1)->where('standings.data.2.position', 3)->where('standings.data.3.nickname', 'davi'));
        // The search keeps the real position.
        $this->get('/jogos/classificacao?q=DAV')->assertInertia(fn ($page) => $page->has('standings.data', 1)->where('standings.data.0.position', 4));
        $this->get('/jogos/classificacao?q=%25')->assertOk();
        $this->get('/jogos/classificacao?modalidade=duplas')->assertInertia(fn ($page) => $page->has('standings.data', 0)->where('filters.format', 'duplas'));
        $this->get('/jogos/classificacao?modalidade[]=x&q[]=y')->assertInertia(fn ($page) => $page->where('filters', ['format' => 'individual', 'q' => '']));

        $this->actingAs($bia)->get('/jogos/classificacao')->assertInertia(fn ($page) => $page->where('me.position', 3)->where('me.rating', 969));
        $this->actingAs($novo)->get('/jogos/classificacao')->assertInertia(fn ($page) => $page->where('me.position', null)->where('me.missing', 1));
        $this->actingAs($bia)->get('/jogos/classificacao?modalidade=duplas')->assertInertia(fn ($page) => $page->where('me.missing', 2)->where('me.position', null));

        // Who hides or is suspended leaves the list, and the others move up.
        $ana->playerProfile->update(['is_public' => false]);
        $caio->forceFill(['is_active' => false])->save();
        $this->get('/jogos/classificacao')->assertInertia(fn ($page) => $page->where('standings.total', 2)->where('me.position', 1));
        $this->actingAs($ana)->get('/jogos/classificacao')->assertInertia(fn ($page) => $page->where('me.hidden', true)->where('me.position', null));
    }

    public function test_the_public_list_does_not_query_per_row(): void
    {
        app(RankingSettings::class)->setParameters(['min_matches' => 1] + self::NOTHING);
        $count = function (): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->get('/jogos/classificacao')->assertOk();

            return count(DB::getQueryLog());
        };
        $this->play($this->people('a.um', 'a.dois'));
        // The menus keep a minute of cache (Cultura Regional, agenda): measure with it warm, as most visits are.
        $count();
        $few = $count();
        for ($index = 0; $index < 10; $index++) {
            $this->play($this->people("b{$index}.um", "b{$index}.dois"));
        }
        $this->assertSame($few, $count());
    }

    public function test_while_off_nobody_is_shown(): void
    {
        $this->play($this->people('ana', 'bia'));
        app(RankingSettings::class)->setEnabled(false);
        $this->get('/jogos/classificacao')->assertOk()->assertInertia(fn ($page) => $page->where('open', false)->missing('standings')->missing('me'));
        $this->get('/jogos/truco-gaucho')->assertInertia(fn ($page) => $page->where('ranking', false)->missing('portalSettings.'.RankingSettings::ENABLED));
    }

    public function test_the_history_shows_the_partner_the_opponents_and_the_points(): void
    {
        [$ana, $bia, $caio, $davi] = $this->people('ana', 'bia', 'caio', 'davi');
        $this->play([$ana, $bia, $caio, $davi], winner: 1);
        $this->get('/clube/partidas')->assertRedirect('/login');
        $response = $this->actingAs($bia)->get('/clube/partidas')->assertOk()->assertInertia(fn ($page) => $page->component('portal/club/matches')
            ->where('matches.data.0.partner', 'davi')->where('matches.data.0.opponents', ['ana', 'caio'])->where('matches.data.0.won', true)
            ->where('matches.data.0.before', 1000)->where('matches.data.0.change', 16)->where('matches.data.0.format', 'Em duplas')->where('matches.data.0.score', [5, 12]));
        $response->assertDontSee($ana->email)->assertDontSee($ana->name);
    }

    public function test_the_administration_looks_changes_and_everything_is_audited(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        for ($index = 0; $index < 5; $index++) {
            $this->play([$ana, $bia]);
        }
        $admin = $this->admin();
        $this->actingAs($admin)->get('/admin/classificacao')->assertOk()->assertInertia(fn ($page) => $page->component('admin/games/ranking')
            ->where('players.data.0.nickname', 'ana')->where('players.data.0.position', 1)->has('matches.data', 5)->where('alerts.total', 2)->where('parameters', self::NOTHING));
        $this->get('/admin/classificacao?format=duplas')->assertInertia(fn ($page) => $page->has('players.data', 0));
        $this->get('/admin/classificacao?q=bia')->assertInertia(fn ($page) => $page->has('players.data', 1)->has('matches.data', 5));

        $alert = RankingAlert::query()->firstOrFail();
        $this->post("/admin/classificacao/ocorrencias/{$alert->id}", ['decision' => 'punir'])->assertSessionHasErrors('decision');
        $before = $this->rating($ana);
        $this->post("/admin/classificacao/ocorrencias/{$alert->id}", ['decision' => 'confirmed', 'reason' => 'Mesmo endereço'])->assertSessionHas('success');
        $this->post("/admin/classificacao/ocorrencias/{$alert->id}", ['decision' => 'dismissed'])->assertSessionHas('error');
        $this->assertSame([RankingAlertStatus::Confirmed, $admin->id, $before], [$alert->refresh()->status, $alert->reviewed_by, $this->rating($ana)]);

        $this->put('/admin/classificacao/parametros', ['initial_rating' => 1000, 'k_factor' => 0, 'min_matches' => 5, 'opponent_limit' => null])->assertSessionHasErrors('k_factor');
        $this->put('/admin/classificacao/parametros', ['initial_rating' => '1200', 'k_factor' => '24', 'min_matches' => '3', 'opponent_limit' => '4'])->assertSessionHas('success');
        $this->put('/admin/classificacao/parametros', ['initial_rating' => 1200, 'k_factor' => 24, 'min_matches' => 3, 'opponent_limit' => 4]);
        $this->assertSame(['initial_rating' => 1200, 'k_factor' => 24, 'min_matches' => 3, 'opponent_limit' => 4], app(RankingSettings::class)->parameters());
        $this->put('/admin/classificacao/ativacao', ['enabled' => false]);
        $this->assertFalse(app(RankingSettings::class)->enabled());
        $this->assertSame(['ranking.alert_confirmed', 'ranking.parameters_changed', 'ranking.disabled'], AdminAuditLog::query()->orderBy('id')->pluck('action')->all());

        $editor = User::factory()->create(['role' => UserRole::User]);
        $this->actingAs($editor)->get('/admin/classificacao')->assertForbidden();
    }

    public function test_a_suspension_ends_the_match_without_moving_points(): void
    {
        [$ana, $bia] = $this->people('ana', 'bia');
        $match = $this->playing([$ana, $bia]);
        $this->actingAs($this->admin())->post("/admin/jogadores/{$bia->playerProfile->id}/suspender", ['reason' => 'Motivo do teste']);
        $this->assertSame([GameEndReason::AccountRemoved, 0], [$match->refresh()->end_reason, RankedMatch::query()->count()]);
    }
}
