<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use App\Enums\TournamentEntryStatus;
use App\Models\PlayerProfile;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentInvitation;
use App\Models\TournamentMember;
use App\Models\TournamentPairing;
use App\Models\User;
use App\Services\AdminAudit;
use App\Support\Tournaments\Refusal;
use Illuminate\Support\Facades\DB;

/**
 * Someone leaves, by choice, by a decision or because the account is gone. Before the draw the registration
 * disappears; afterwards the entry keeps its place in the bracket and the opponent advances. A pair leaves together.
 */
final class LeaveTournament
{
    public function __construct(private readonly Bracket $bracket, private readonly NotifyEntries $notify, private readonly AdminAudit $audit) {}

    /** False when this person is not there, or is already out. */
    public function player(Tournament $tournament, PlayerProfile $player): bool
    {
        return DB::transaction(function () use ($tournament, $player): bool {
            $tournament = Tournament::lock($tournament->id);
            $member = TournamentMember::query()->where('tournament_id', $tournament->id)->where('player_profile_id', $player->id)->lockForUpdate()->first();

            return $member !== null && $this->leave($tournament, $member->tournament_entry_id, TournamentEntryStatus::Withdrawn, $player->id);
        }, 3);
    }

    public function disqualify(User $admin, TournamentEntry $entry, string $reason): void
    {
        DB::transaction(function () use ($admin, $entry, $reason): void {
            $tournament = Tournament::lock($entry->tournament_id);
            $registered = $tournament->drawn_at === null;
            $this->audit->record($admin, $registered ? 'tournaments.entry_removed' : 'tournaments.entry_disqualified', $tournament, ['entry' => $entry->id, 'number' => $entry->number, 'reason' => $reason]);
            $this->notify->entries($tournament, [$entry->id], $registered ? 'A organização retirou a sua inscrição.' : 'A organização desclassificou a sua inscrição.');
            Refusal::when(! $this->leave($tournament, $entry->id, TournamentEntryStatus::Disqualified), 'Esta inscrição já está fora do campeonato.');
        }, 3);
    }

    /** A suspended or deleted account leaves every championship that is not over. */
    public function everywhere(PlayerProfile $player): void
    {
        DB::transaction(function () use ($player): void {
            TournamentInvitation::query()->where('player_profile_id', $player->id)->delete();
            TournamentMember::query()->where('player_profile_id', $player->id)->whereHas('entry.tournament', fn ($tournament) => $tournament->whereNotIn('status', ['finished', 'cancelled']))
                ->orderBy('tournament_id')->get()->each(fn (TournamentMember $member) => $this->leave(Tournament::lock($member->tournament_id), $member->tournament_entry_id, TournamentEntryStatus::Withdrawn, $player->id));
        }, 3);
    }

    private function leave(Tournament $tournament, int $entryId, TournamentEntryStatus $status, ?int $who = null): bool
    {
        $entry = TournamentEntry::query()->whereKey($entryId)->lockForUpdate()->first();
        if ($entry === null || $tournament->status->isOver()) {
            return false;
        }
        $partners = array_values($entry->members()->whereNotNull('player_profile_id')->when($who, fn ($query) => $query->where('player_profile_id', '!=', $who))->with('profile')->get()->pluck('profile')->filter()->all());
        if ($tournament->drawn_at === null) {
            if ($who !== null) {
                foreach ($partners as $partner) {
                    $this->notify->player($partner, $tournament, 'O seu parceiro saiu, e a inscrição da dupla foi desfeita. Você pode se inscrever de novo.');
                }
            }
            $entry->delete();

            return true;
        }

        // Who already lost has nothing left to leave.
        $pairings = TournamentPairing::query()->where('tournament_id', $tournament->id)->where(fn ($query) => $query->where('home_entry_id', $entry->id)->orWhere('away_entry_id', $entry->id))->orderByDesc('round')->lockForUpdate()->get();
        $last = $pairings->first();
        if (! $entry->isActive() || $last === null || ($last->status === PairingStatus::Finished && $last->winner_entry_id !== $entry->id)) {
            return false;
        }
        $entry->update(['status' => $status]);
        foreach ($partners as $partner) {
            if ($who !== null) {
                $this->notify->player($partner, $tournament, 'O seu parceiro saiu do campeonato, e a dupla está fora.');
            }
        }
        if ($last->status->isOpen()) {
            $side = $last->sideOf($entry->id);
            $this->bracket->settle($tournament, $last, $last->entryAt(1 - (int) $side), PairingOutcome::Walkover, $status === TournamentEntryStatus::Disqualified ? 'Desclassificação.' : 'Desistência.');
        }

        return true;
    }
}
