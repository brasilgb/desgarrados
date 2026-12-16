<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AdminAuditLog;
use App\Models\PlayerProfile;
use App\Models\TerritorialUnit;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use LogicException;
use Tests\TestCase;

/** DESG-08: player profile, privacy, account, admin "Jogadores" section and access separation. */
class GamesClubPlayersTest extends TestCase
{
    use RefreshDatabase;

    private function player(array $profile = [], array $user = []): User
    {
        return User::factory()->player($profile)->create($user);
    }

    private function staff(UserRole $role): User
    {
        return User::factory()->create(['role' => $role]);
    }

    private function seedMunicipalities(): void
    {
        TerritorialUnit::query()->create(['ibge_code' => 4316907, 'unit_type' => 'municipality', 'name' => 'Santa Maria', 'state_code' => 'RS', 'state_name' => 'Rio Grande do Sul']);
        TerritorialUnit::query()->create(['ibge_code' => 4205407, 'unit_type' => 'municipality', 'name' => 'Florianópolis', 'state_code' => 'SC', 'state_name' => 'Santa Catarina']);
    }

    /** @return array<string, mixed> */
    private function profileData(array $overrides = []): array
    {
        return ['nickname' => 'Tropeiro.Novo', 'state_code' => '', 'municipality_code' => '', 'show_location' => false, 'is_public' => true, ...$overrides];
    }

    public function test_playing_the_truco_needs_no_account(): void
    {
        $this->get('/jogos')->assertOk()->assertInertia(fn ($page) => $page->component('portal/feature-directory')->where('auth.user', null)->where('auth.player', null));
        $this->get('/jogos/truco-gaucho')->assertOk()->assertInertia(fn ($page) => $page->component('portal/feature')->where('slug', 'truco-gaucho'));
        $this->assertGuest();
    }

    public function test_shared_props_carry_the_player_nickname_only_for_players(): void
    {
        $player = $this->player(['nickname' => 'peao.campeiro']);
        $this->actingAs($player)->get('/jogos')->assertInertia(fn ($page) => $page->where('auth.player.nickname', 'peao.campeiro')->where('capabilities.accessAdmin', false));

        $admin = $this->staff(UserRole::Admin);
        $this->actingAs($admin)->get('/jogos')->assertInertia(fn ($page) => $page->where('auth.player', null));
    }

    public function test_player_edits_nickname_location_and_privacy(): void
    {
        $this->seedMunicipalities();
        $player = $this->player(['nickname' => 'velho.nome']);

        $this->actingAs($player)->get('/clube/perfil')->assertOk()->assertInertia(fn ($page) => $page
            ->component('portal/club/profile')
            ->where('profile.nickname', 'velho.nome')
            ->where('municipalitiesAvailable', true)
            ->has('states', 27));

        $this->patch('/clube/perfil', $this->profileData(['state_code' => 'rs', 'municipality_code' => '4316907', 'show_location' => true]))
            ->assertRedirect('/clube/perfil')->assertSessionHasNoErrors();

        $profile = $player->playerProfile->fresh();
        $this->assertSame('Tropeiro.Novo', $profile->nickname);
        $this->assertSame('RS', $profile->state_code);
        $this->assertSame(4316907, $profile->municipality_code);
        $this->assertSame('Santa Maria/RS', $profile->locationLabel());
        $this->assertTrue($profile->show_location);

        // A municipality from another UF is refused; clearing the UF clears the municipality.
        $this->patch('/clube/perfil', $this->profileData(['state_code' => 'RS', 'municipality_code' => '4205407']))->assertSessionHasErrors('municipality_code');
        $this->patch('/clube/perfil', $this->profileData(['state_code' => 'XX']))->assertSessionHasErrors('state_code');
        $this->patch('/clube/perfil', $this->profileData())->assertSessionHasNoErrors();
        $this->assertNull($player->playerProfile->fresh()->municipality_code);
    }

    public function test_profile_nickname_must_stay_unique_but_may_keep_its_own(): void
    {
        $this->player(['nickname' => 'ja.existe']);
        $player = $this->player(['nickname' => 'meu.apelido']);

        $this->actingAs($player)->patch('/clube/perfil', $this->profileData(['nickname' => 'JaExiste']))->assertSessionHasErrors('nickname');
        $this->patch('/clube/perfil', $this->profileData(['nickname' => 'Meu_Apelido']))->assertSessionHasNoErrors();
        $this->assertSame('Meu_Apelido', $player->playerProfile->fresh()->nickname);
    }

    public function test_public_profile_never_exposes_name_or_email_and_respects_privacy(): void
    {
        $this->seedMunicipalities();
        $player = $this->player(['nickname' => 'china.linda', 'state_code' => 'RS', 'municipality_code' => 4316907, 'show_location' => false], ['name' => 'Fulana de Tal Completo', 'email' => 'fulana@example.test']);

        $response = $this->get('/clube/jogadores/China.Linda')->assertOk();
        $response->assertInertia(fn ($page) => $page->component('portal/club/player')
            ->where('player.nickname', 'china.linda')
            ->where('player.location', null)
            ->missing('player.name')
            ->missing('player.email')
            ->missing('player.id'));
        $response->assertDontSee('Fulana de Tal Completo')->assertDontSee('fulana@example.test');

        $player->playerProfile->forceFill(['show_location' => true])->save();
        $this->get('/clube/jogadores/china.linda')->assertInertia(fn ($page) => $page->where('player.location', 'Santa Maria/RS'));

        $player->playerProfile->forceFill(['is_public' => false])->save();
        $this->get('/clube/jogadores/china.linda')->assertNotFound();

        $player->playerProfile->forceFill(['is_public' => true])->save();
        $player->forceFill(['is_active' => false])->save();
        $this->get('/clube/jogadores/china.linda')->assertNotFound();

        $unverified = User::factory()->player(['nickname' => 'sem.confirmar'])->unverified()->create();
        $this->get('/clube/jogadores/sem.confirmar')->assertNotFound();
        $this->assertNotNull($unverified->playerProfile);
    }

    public function test_player_updates_personal_data_and_a_new_email_needs_confirmation(): void
    {
        Notification::fake();
        $player = $this->player([], ['email' => 'antigo@example.test']);

        $this->actingAs($player)->get('/clube/conta')->assertOk()->assertInertia(fn ($page) => $page->component('portal/club/account')->where('account.email', 'antigo@example.test'));
        $this->patch('/clube/conta', ['name' => 'Nome Novo', 'email' => 'novo@example.test', 'current_password' => 'password'])->assertRedirect('/clube/conta')->assertSessionHasNoErrors();

        $player->refresh();
        $this->assertSame('Nome Novo', $player->name);
        $this->assertSame('novo@example.test', $player->email);
        $this->assertNull($player->email_verified_at);
        Notification::assertSentTo($player, VerifyEmail::class);
        $this->get('/clube/perfil')->assertRedirect('/email/verify');
    }

    public function test_player_changes_password_only_with_the_current_one(): void
    {
        $player = $this->player();
        DB::table('sessions')->insert(['id' => 'outro-aparelho', 'user_id' => $player->id, 'payload' => '', 'last_activity' => time()]);

        $this->actingAs($player)->put('/clube/conta/senha', ['current_password' => 'errada', 'password' => 'nova-senha-789', 'password_confirmation' => 'nova-senha-789'])
            ->assertSessionHasErrorsIn('password', 'current_password');
        $this->put('/clube/conta/senha', ['current_password' => 'password', 'password' => 'nova-senha-789', 'password_confirmation' => 'nova-senha-789'])
            ->assertRedirect('/clube/conta')->assertSessionHasNoErrors();

        $this->assertTrue(Hash::check('nova-senha-789', $player->fresh()->password));
        $this->assertDatabaseMissing('sessions', ['id' => 'outro-aparelho']);
    }

    public function test_player_deletes_the_account_with_password_and_the_audit_keeps_no_personal_data(): void
    {
        $player = $this->player(['nickname' => 'vai.embora'], ['email' => 'saindo@example.test', 'name' => 'Pessoa Saindo']);
        $profileId = $player->playerProfile->id;

        $this->actingAs($player)->delete('/clube/conta', ['password' => 'errada'])->assertSessionHasErrorsIn('deletion', 'password');
        $this->assertNotNull($player->fresh());

        $this->delete('/clube/conta', ['password' => 'password'])->assertRedirect('/jogos');
        $this->assertGuest();
        $this->assertNull(User::query()->find($player->id));
        $this->assertNull(PlayerProfile::query()->find($profileId));

        $entry = AdminAuditLog::query()->where('action', 'player.self_deleted')->sole();
        $this->assertSame($player->id, $entry->subject_id);
        $this->assertNull($entry->properties);
        $this->assertStringNotContainsString('saindo@example.test', (string) json_encode($entry->toArray()));
        // The nickname is free again.
        $this->assertFalse(PlayerProfile::query()->where('nickname_key', 'vaiembora')->exists());
    }

    public function test_players_cannot_reach_any_admin_route_or_the_staff_settings(): void
    {
        $player = $this->player();
        $this->actingAs($player);

        foreach (['/admin', '/admin/publications', '/admin/jogadores', '/admin/users', '/admin/media'] as $path) {
            $this->get($path)->assertRedirect('/clube/perfil');
        }
        $this->post('/admin/categories', ['name' => 'Invasão'])->assertForbidden();
        $this->post("/admin/jogadores/{$player->playerProfile->id}/suspender")->assertForbidden();
        $this->getJson('/admin/publications/municipalities')->assertForbidden();
        $this->get('/dashboard')->assertRedirect('/clube/perfil');
        $this->get('/settings/profile')->assertRedirect('/clube/conta');
        $this->get('/settings/security')->assertRedirect('/clube/conta');
        $this->assertDatabaseMissing('categories', ['name' => 'Invasão']);
    }

    public function test_staff_accounts_are_kept_out_of_the_club_area(): void
    {
        $this->actingAs($this->staff(UserRole::Admin))->get('/clube/perfil')->assertRedirect('/admin');
        $this->actingAs($this->staff(UserRole::User))->get('/clube/conta')->assertRedirect('/');
        $this->get('/clube/perfil')->assertRedirect('/');
    }

    public function test_suspended_player_is_signed_out_and_cannot_edit(): void
    {
        $player = $this->player();
        $this->actingAs($player)->get('/clube/perfil')->assertOk();

        $player->forceFill(['is_active' => false])->save();
        $this->get('/clube/perfil')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_last_activity_is_recorded_at_most_every_few_minutes(): void
    {
        $player = $this->player();
        $this->travelTo(now()->startOfMinute());
        $this->actingAs($player)->get('/jogos');
        $first = $player->fresh()->last_seen_at;
        $this->assertNotNull($first);

        $this->travel(2)->minutes();
        $this->get('/jogos');
        $this->assertTrue($player->fresh()->last_seen_at->equalTo($first));

        $this->travel(4)->minutes();
        $this->get('/jogos');
        $this->assertTrue($player->fresh()->last_seen_at->gt($first));
    }

    public function test_admin_lists_searches_and_filters_players_only(): void
    {
        $admin = $this->staff(UserRole::Admin);
        $this->player(['nickname' => 'gaucho.bom'], ['name' => 'Joao Bento', 'email' => 'joao@example.test']);
        $this->player(['nickname' => 'prenda.flor'], ['name' => 'Ana Flor', 'email' => 'ana@example.test', 'is_active' => false]);
        User::factory()->player(['nickname' => 'nao.confirmou'])->unverified()->create();

        $this->actingAs($admin)->get('/admin/jogadores')->assertOk()->assertInertia(fn ($page) => $page
            ->component('admin/players/index')
            ->has('players.data', 3)
            ->where('counts.total', 3)
            ->where('counts.suspended', 1)
            ->has('players.data.0', fn ($row) => $row->hasAll(['id', 'nickname', 'initials', 'name', 'email', 'status', 'created_at', 'last_seen_at'])));

        $this->get('/admin/jogadores?q=GauchoBom')->assertInertia(fn ($page) => $page->has('players.data', 1)->where('players.data.0.nickname', 'gaucho.bom'));
        $this->get('/admin/jogadores?q=ana@example.test')->assertInertia(fn ($page) => $page->has('players.data', 1)->where('players.data.0.status', 'suspended'));
        $this->get('/admin/jogadores?status=suspended')->assertInertia(fn ($page) => $page->has('players.data', 1)->where('players.data.0.nickname', 'prenda.flor'));
        $this->get('/admin/jogadores?status=unverified')->assertInertia(fn ($page) => $page->has('players.data', 1)->where('players.data.0.nickname', 'nao.confirmou'));
        $this->get('/admin/jogadores?q=%25')->assertInertia(fn ($page) => $page->has('players.data', 0));
        $this->get('/admin/jogadores?status=deleted')->assertSessionHasErrors('status');

        // The staff screen no longer lists or edits players.
        $player = User::query()->where('email', 'joao@example.test')->sole();
        $this->get('/admin/users')->assertInertia(fn ($page) => $page->has('users.data', 1)->where('users.data.0.id', $admin->id));
        $this->get("/admin/users/{$player->id}/edit")->assertForbidden();
        $this->put("/admin/users/{$player->id}", ['name' => 'X', 'email' => 'joao@example.test', 'role' => 'admin', 'is_active' => true])->assertForbidden();
        $this->post('/admin/users', ['name' => 'Y', 'email' => 'y@example.test', 'role' => 'player', 'password' => 'senha-segura-1', 'password_confirmation' => 'senha-segura-1'])->assertSessionHasErrors('role');
        $this->assertSame(UserRole::Player, $player->fresh()->role);
    }

    public function test_editors_cannot_open_the_players_section(): void
    {
        $player = $this->player();
        $this->actingAs($this->staff(UserRole::Editor));

        $this->get('/admin/jogadores')->assertForbidden();
        $this->get("/admin/jogadores/{$player->playerProfile->id}")->assertForbidden();
        $this->post("/admin/jogadores/{$player->playerProfile->id}/suspender")->assertForbidden();
        $this->assertTrue($player->fresh()->is_active);
    }

    public function test_admin_suspends_and_reactivates_a_player_with_an_audit_trail(): void
    {
        $admin = $this->staff(UserRole::Admin);
        $player = $this->player(['nickname' => 'mau.jogador']);
        DB::table('sessions')->insert(['id' => 'sessao-do-jogador', 'user_id' => $player->id, 'payload' => '', 'last_activity' => time()]);
        $profileId = $player->playerProfile->id;

        $this->actingAs($admin)->get("/admin/jogadores/{$profileId}")->assertOk()->assertInertia(fn ($page) => $page
            ->component('admin/players/show')->where('player.status', 'active')->where('canModerate', true)->has('history', 0));

        $this->post("/admin/jogadores/{$profileId}/suspender", ['reason' => 'Apelido ofensivo'])
            ->assertRedirect("/admin/jogadores/{$profileId}")->assertSessionHas('success');
        $this->assertFalse($player->fresh()->is_active);
        $this->assertDatabaseMissing('sessions', ['id' => 'sessao-do-jogador']);
        $this->post("/admin/jogadores/{$profileId}/suspender")->assertSessionHas('error');

        // The suspended player cannot sign in.
        auth()->logout();
        $this->post('/login', ['email' => $player->email, 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->actingAs($admin)->post("/admin/jogadores/{$profileId}/reativar", ['reason' => str_repeat('x', 501)])->assertSessionHasErrors('reason');
        $this->post("/admin/jogadores/{$profileId}/reativar")->assertRedirect("/admin/jogadores/{$profileId}");
        $this->assertTrue($player->fresh()->is_active);

        $log = AdminAuditLog::query()->orderBy('id')->get();
        $this->assertSame(['player.suspended', 'player.reactivated'], $log->pluck('action')->all());
        $this->assertSame($admin->id, $log[0]->actor_id);
        $this->assertSame($player->id, $log[0]->subject_id);
        $this->assertSame(['reason' => 'Apelido ofensivo'], $log[0]->properties);
        $this->assertNull($log[1]->properties);

        $this->get("/admin/jogadores/{$profileId}")->assertInertia(fn ($page) => $page
            ->has('history', 2)->where('history.0.action', 'player.reactivated')->where('history.1.reason', 'Apelido ofensivo')->where('history.1.actor', $admin->name));

        $this->expectException(LogicException::class);
        $log[0]->delete();
    }

    public function test_staff_accounts_cannot_be_reached_through_the_players_section(): void
    {
        $admin = $this->staff(UserRole::Admin);
        $editor = $this->staff(UserRole::Editor);

        $this->actingAs($admin)->get("/admin/jogadores/{$editor->id}")->assertNotFound();
        $this->post("/admin/jogadores/{$editor->id}/suspender")->assertNotFound();
        $this->assertTrue($editor->fresh()->is_active);
    }
}
