<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\TournamentEntryStatus;
use App\Models\PlayerProfile;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentInvitation;
use App\Models\TournamentMember;
use App\Support\Nickname;
use App\Support\Tournaments\Refusal;
use Illuminate\Support\Facades\DB;

/**
 * Registrations. Everything happens with the championship locked, so the last place has one owner and nobody is
 * in two entries (also a unique key). A pair holds a place only after the partner accepts.
 */
final class RegisterEntry
{
    public function __construct(private readonly NotifyEntries $notify) {}

    public function register(Tournament $tournament, PlayerProfile $player, int $rulesVersion, ?string $partner = null): TournamentEntry
    {
        return DB::transaction(function () use ($tournament, $player, $rulesVersion, $partner): TournamentEntry {
            $tournament = $this->open($tournament, $rulesVersion);
            $this->ensureFree($tournament, $player);
            $this->ensurePlace($tournament);
            $player->declareAdult();
            $pair = $tournament->teamSize() > 1;
            $entry = $tournament->entries()->create([
                'status' => $pair ? TournamentEntryStatus::Pending : TournamentEntryStatus::Confirmed, 'rules_version' => $tournament->rules_version, 'confirmed_at' => $pair ? null : now(),
            ]);
            $entry->members()->create(['tournament_id' => $tournament->id, 'player_profile_id' => $player->id, 'slot' => 0]);
            if ($pair) {
                $this->invite($tournament, $entry, $player, (string) $partner);
            } else {
                $this->notify->player($player, $tournament, 'A sua inscrição está confirmada.');
            }

            return $entry;
        }, 3);
    }

    /** Another partner, while the first one did not accept. */
    public function changePartner(Tournament $tournament, PlayerProfile $player, string $partner): void
    {
        DB::transaction(function () use ($tournament, $player, $partner): void {
            $tournament = $this->open($tournament);
            $member = TournamentMember::query()->where('tournament_id', $tournament->id)->where('player_profile_id', $player->id)->lockForUpdate()->first();
            $entry = $member === null ? null : TournamentEntry::query()->whereKey($member->tournament_entry_id)->lockForUpdate()->first();
            if ($entry === null || $entry->status !== TournamentEntryStatus::Pending) {
                Refusal::because('A sua dupla já está confirmada. Para trocar de parceiro, saia e inscreva-se de novo.');
            }
            TournamentInvitation::query()->where('tournament_entry_id', $entry->id)->delete();
            $this->invite($tournament, $entry, $player, $partner);
        }, 3);
    }

    public function accept(TournamentInvitation $invitation, PlayerProfile $player, int $rulesVersion): void
    {
        $tournament = $invitation->entry->tournament;
        DB::transaction(function () use ($tournament, $invitation, $player, $rulesVersion): void {
            $tournament = $this->open($tournament, $rulesVersion);
            $current = TournamentInvitation::query()->whereKey($invitation->id)->where('player_profile_id', $player->id)->lockForUpdate()->first();
            $entry = $current === null ? null : TournamentEntry::query()->whereKey($current->tournament_entry_id)->lockForUpdate()->first();
            if ($current === null || $entry === null) {
                Refusal::because('Este convite não vale mais.');
            }
            $this->ensureFree($tournament, $player);
            $this->ensurePlace($tournament);
            $player->declareAdult();
            $entry->members()->create(['tournament_id' => $tournament->id, 'player_profile_id' => $player->id, 'slot' => 1]);
            $entry->update(['status' => TournamentEntryStatus::Confirmed, 'confirmed_at' => now()]);
            $current->delete();
            $this->notify->entries($tournament, [$entry->id], 'A sua dupla está confirmada.');
            // The other pairs that were waiting for this person can choose someone else.
            $others = TournamentInvitation::query()->where('player_profile_id', $player->id)->whereIn('tournament_entry_id', $tournament->entries()->select('id'))->lockForUpdate()->get();
            $this->notify->entries($tournament, array_values($others->pluck('tournament_entry_id')->all()), 'O seu convite não foi aceito. Você pode convidar outra pessoa.');
            TournamentInvitation::query()->whereKey($others->modelKeys())->delete();
        }, 3);
    }

    public function decline(TournamentInvitation $invitation): void
    {
        DB::transaction(function () use ($invitation): void {
            if (TournamentInvitation::query()->whereKey($invitation->id)->delete() === 1) {
                $this->notify->entries($invitation->entry->tournament, [$invitation->tournament_entry_id], 'O seu convite não foi aceito. Você pode convidar outra pessoa.');
            }
        }, 3);
    }

    private function open(Tournament $tournament, ?int $rulesVersion = null): Tournament
    {
        $tournament = Tournament::lock($tournament->id);
        Refusal::when(! $tournament->registrationIsOpen(), 'As inscrições não estão abertas.');
        Refusal::when($rulesVersion !== null && $rulesVersion !== $tournament->rules_version, 'O regulamento mudou enquanto você lia. Confira a versão nova antes de continuar.');

        return $tournament;
    }

    private function ensureFree(Tournament $tournament, PlayerProfile $player): void
    {
        Refusal::when(TournamentMember::query()->where('tournament_id', $tournament->id)->where('player_profile_id', $player->id)->lockForUpdate()->exists(), $tournament->teamSize() > 1 ? 'Você já está em uma dupla deste campeonato. Saia dela antes de entrar em outra.' : 'Você já está inscrito.');
    }

    private function ensurePlace(Tournament $tournament): void
    {
        Refusal::when($tournament->entries()->where('status', TournamentEntryStatus::Confirmed)->lockForUpdate()->count() >= $tournament->capacity, 'As vagas acabaram.');
    }

    private function invite(Tournament $tournament, TournamentEntry $entry, PlayerProfile $player, string $nickname): void
    {
        // The same answer for every case: this form does not tell the situation of anybody's account.
        $partner = PlayerProfile::query()->where('nickname_key', Nickname::key($nickname))->whereHas('user', fn ($user) => $user->where('is_active', true)->whereNotNull('email_verified_at'))->first();
        Refusal::when($partner === null || $partner->id === $player->id, 'Não encontramos um jogador que possa ser o seu parceiro com esse apelido. Confira como ele aparece no perfil.');
        Refusal::when(TournamentMember::query()->where('tournament_id', $tournament->id)->where('player_profile_id', $partner->id)->whereHas('entry', fn ($other) => $other->where('status', TournamentEntryStatus::Confirmed))->lockForUpdate()->exists(), 'Esse jogador já está em uma dupla confirmada.');
        TournamentInvitation::query()->create(['tournament_entry_id' => $entry->id, 'player_profile_id' => $partner->id])->wasRecentlyCreated
            && $this->notify->player($partner, $tournament, "{$player->nickname} convidou você para formar dupla.", '/clube/campeonatos');
    }
}
