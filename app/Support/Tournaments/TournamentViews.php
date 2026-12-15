<?php

declare(strict_types=1);

namespace App\Support\Tournaments;

use App\Actions\Tournaments\ConfirmPresence;
use App\Enums\PairingStatus;
use App\Enums\TournamentEntryStatus;
use App\Enums\TournamentStatus;
use App\Models\PlayerAchievement;
use App\Models\PlayerProfile;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TournamentGame;
use App\Models\TournamentMember;
use App\Models\TournamentPairing;
use App\Support\Games\GameCatalog;

/**
 * What the pages receive about a championship. Of the people, only the nickname: names, e-mails and accounts
 * never leave from here.
 */
final class TournamentViews
{
    /** @return array<string, mixed> */
    public static function card(Tournament $tournament): array
    {
        return [
            'slug' => $tournament->slug,
            'name' => $tournament->name,
            'edition' => $tournament->edition,
            'game' => GameCatalog::name($tournament->game),
            'format' => $tournament->format,
            'formatLabel' => GameCatalog::formatLabel($tournament->game, $tournament->format),
            'pairs' => $tournament->teamSize() > 1,
            'config' => GameCatalog::configText($tournament->game, $tournament->config),
            'bestOf' => $tournament->best_of,
            'capacity' => $tournament->capacity,
            'confirmed' => (int) ($tournament->getAttribute('confirmed_count') ?? $tournament->entries()->whereNotNull('confirmed_at')->count()),
            'phase' => $tournament->phase(),
            'suspended' => $tournament->suspended_at !== null,
            'registrationOpensAt' => $tournament->registration_opens_at->toIso8601String(),
            'registrationClosesAt' => $tournament->registration_closes_at->toIso8601String(),
            'startsAt' => $tournament->starts_at->toIso8601String(),
            'finishedAt' => $tournament->finished_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> Everything of the public page that does not depend on who looks. */
    public static function page(Tournament $tournament): array
    {
        $entries = $tournament->entries()->whereNotNull('confirmed_at')->with(['members.profile.user'])->get();
        $label = fn (?int $id): ?array => $id === null ? null : self::entry($entries->firstWhere('id', $id));
        $pairings = $tournament->pairings()->with('games')->get();
        $last = (int) $pairings->max('round');

        return self::card($tournament) + [
            'description' => $tournament->description,
            'closingReason' => $tournament->status === TournamentStatus::Cancelled ? $tournament->closing_reason : null,
            'tolerance' => $tournament->tolerance_minutes,
            'checkinMinutes' => config('games.tournaments.checkin_minutes'),
            'rules' => $tournament->rules()->first()?->only(['version', 'body']) ?? ['version' => 0, 'body' => ''],
            'entries' => $entries->map(fn (TournamentEntry $entry): ?array => self::entry($entry))->all(),
            'rounds' => $tournament->rounds->map(fn ($round): array => [
                'round' => $round->round,
                'name' => self::roundName($round->round, $last),
                'startsAt' => $round->starts_at->toIso8601String(),
                'pairings' => $pairings->where('round', $round->round)->values()->map(fn (TournamentPairing $pairing): array => self::pairing($pairing) + ['home' => $label($pairing->home_entry_id), 'away' => $label($pairing->away_entry_id)])->all(),
            ])->all(),
            'champion' => $label($entries->firstWhere('placement', 1)?->id),
            'runnerUp' => $label($entries->firstWhere('placement', 2)?->id),
            'draw' => $tournament->draw_commitment === null ? null : [
                'commitment' => $tournament->draw_commitment,
                // Never before the draw: whoever had it would know the bracket.
                'seed' => $tournament->drawn_at === null ? null : $tournament->draw_seed,
                'drawnAt' => $tournament->drawn_at?->toIso8601String(),
            ],
        ];
    }

    /** @return array<string, mixed> */
    public static function pairing(TournamentPairing $pairing): array
    {
        return [
            'id' => $pairing->id,
            'position' => $pairing->position,
            'status' => $pairing->status->value,
            'outcome' => $pairing->outcome?->label(),
            'winner' => $pairing->sideOf($pairing->winner_entry_id),
            'wins' => [$pairing->home_wins, $pairing->away_wins],
            'scheduledAt' => $pairing->scheduled_at?->toIso8601String(),
            'games' => $pairing->games->map(fn (TournamentGame $game): array => ['number' => $game->number, 'winner' => $game->winner_side, 'score' => $game->score, 'note' => $game->end_reason->value === 'completed' ? null : $game->end_reason->label()])->values()->all(),
        ];
    }

    public static function roundName(int $round, int $last): string
    {
        return match ($last - $round) {
            0 => 'Final',
            1 => 'Semifinal',
            2 => 'Quartas de final',
            3 => 'Oitavas de final',
            default => "{$round}ª rodada",
        };
    }

    /**
     * The situation of one person in one championship.
     *
     * @return array<string, mixed>|null
     */
    public static function participation(Tournament $tournament, PlayerProfile $player): ?array
    {
        $member = TournamentMember::query()->where('tournament_id', $tournament->id)->where('player_profile_id', $player->id)->with(['entry.members.profile', 'entry.invitation.profile'])->first();
        if ($member === null) {
            return null;
        }
        $entry = $member->entry;
        $pairing = TournamentPairing::query()->where('tournament_id', $tournament->id)->where(fn ($query) => $query->where('home_entry_id', $entry->id)->orWhere('away_entry_id', $entry->id))
            ->with(['home.members.profile', 'away.members.profile', 'present', 'room', 'games'])->orderByDesc('round')->first();
        $open = $pairing !== null && ! $tournament->status->isOver() && $entry->isActive() && ! in_array($pairing->status, [PairingStatus::Finished, PairingStatus::Cancelled], true);
        $side = $pairing?->sideOf($entry->id);

        return [
            'status' => match (true) {
                $entry->status !== TournamentEntryStatus::Confirmed => $entry->status->value,
                $entry->placement === 1 => 'champion',
                $entry->placement === 2 => 'runner_up',
                $tournament->status === TournamentStatus::Cancelled => 'cancelled',
                $pairing !== null && $pairing->status === PairingStatus::Finished && $pairing->winner_entry_id !== $entry->id => 'out',
                default => 'confirmed',
            },
            'number' => $entry->number,
            'partner' => $entry->members->first(fn (TournamentMember $other): bool => $other->id !== $member->id)?->nickname(),
            'invited' => $entry->invitation?->profile->nickname,
            'canLeave' => ! $tournament->status->isOver() && ($tournament->drawn_at === null || $open),
            'drawn' => $tournament->drawn_at !== null,
            'pairing' => ! $open || $side === null ? null : [
                'id' => $pairing->id,
                'status' => $pairing->status->value,
                'round' => self::roundName($pairing->round, (int) $tournament->pairings()->max('round')),
                'opponent' => ($side === 0 ? $pairing->away : $pairing->home)?->label(),
                'wins' => $side === 0 ? [$pairing->home_wins, $pairing->away_wins] : [$pairing->away_wins, $pairing->home_wins],
                'scheduledAt' => $pairing->scheduled_at?->toIso8601String(),
                'opensAt' => $pairing->status === PairingStatus::Scheduled ? ConfirmPresence::opensAt($pairing)->toIso8601String() : null,
                'deadline' => $pairing->deadline_at?->toIso8601String(),
                'present' => $pairing->present->contains('id', $member->id),
                'opponentPresent' => $pairing->status === PairingStatus::Scheduled && $pairing->isPresent(1 - $side),
                'partnerPresent' => $entry->members->count() < 2 ? null : $pairing->present->contains(fn (TournamentMember $other): bool => $other->tournament_entry_id === $entry->id && $other->id !== $member->id),
                'room' => $pairing->status === PairingStatus::Live ? $pairing->room?->uuid : null,
            ],
        ];
    }

    /** @return list<array{kind: string, label: string, tournament: string, slug: string, format: string, at: string}> */
    public static function achievements(PlayerProfile $player): array
    {
        return array_values(PlayerAchievement::query()->where('player_profile_id', $player->id)->with('tournament')->latest('created_at')->latest('id')->get()->map(fn (PlayerAchievement $achievement): array => [
            'kind' => $achievement->kind->value, 'label' => $achievement->kind->label(), 'tournament' => $achievement->tournament->title(), 'slug' => $achievement->tournament->slug,
            'format' => GameCatalog::formatLabel($achievement->tournament->game, $achievement->tournament->format), 'at' => $achievement->created_at->toIso8601String(),
        ])->all());
    }

    /** @return array{id: int, number: int|null, label: string, players: list<array{nickname: string, profile: bool}>, status: string|null}|null */
    private static function entry(?TournamentEntry $entry): ?array
    {
        return $entry === null ? null : [
            'id' => $entry->id,
            'number' => $entry->number,
            'label' => $entry->label(),
            'players' => array_values($entry->members->map(fn (TournamentMember $member): array => [
                'nickname' => $member->nickname(),
                // A hidden or suspended profile has no page to open.
                'profile' => $member->profile !== null && $member->profile->is_public && $member->profile->user->is_active,
            ])->all()),
            'status' => $entry->isActive() ? null : $entry->status->label(),
        ];
    }
}
