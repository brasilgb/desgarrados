<?php

declare(strict_types=1);

namespace App\Actions\Games\Ranking;

use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\RankingAlertKind;
use App\Enums\RankingAlertStatus;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\RankingAlert;
use App\Models\RatingLadder;
use App\Support\Games\RankingSettings;
use Illuminate\Database\Eloquent\Collection;

/**
 * Takes note of patterns that people should look at. It changes no points and suspends nobody: good friends
 * who play every night look exactly like two accounts exchanging points.
 */
final class DetectSuspiciousResults
{
    public function __construct(private readonly RankingSettings $settings) {}

    /**
     * After a ranked match, with its ladder locked.
     *
     * @param  Collection<int, GameMatchPlayer>  $players
     */
    public function handle(RatingLadder $ladder, GameMatch $match, Collection $players): void
    {
        $limits = config('games.ranking.alerts');
        foreach ($players->where('team', $match->winner_team) as $winner) {
            foreach ($players->where('team', 1 - $match->winner_team) as $loser) {
                [$one, $other] = [(int) $winner->player_profile_id, (int) $loser->player_profile_id];
                $today = RankedMatchPlayer::between($ladder, $one, $other, now()->subDay())->count();
                if ($today >= $limits['repeated_opponents']) {
                    // The same two people make the same alert, whoever wins.
                    $this->note(RankingAlertKind::RepeatedOpponents, $ladder, $match, min($one, $other), max($one, $other), ['matches' => $today]);
                }
                $winners = RankedMatchPlayer::between($ladder, $one, $other, now()->subDays(7))->whereNull('m.invalidated_at')->get(['a.team', 'm.winner_team']);
                if ($winners->count() >= $limits['one_sided'] && $winners->every(fn (object $row): bool => (int) $row->team === (int) $row->winner_team)) {
                    $this->note(RankingAlertKind::OneSided, $ladder, $match, $one, $other, ['victories' => $winners->count()]);
                }
            }
        }

        $left = $match->end_reason === GameEndReason::Completed ? null : $players->firstWhere('seat', $match->left_seat)?->player_profile_id;
        if ($left === null) {
            return;
        }
        if ($match->last_seq < $limits['early_actions']) {
            $this->note(RankingAlertKind::EarlyAbandon, $ladder, $match, $left, null, ['actions' => $match->last_seq]);
        }
        $abandons = RankedMatch::query()->where('rating_ladder_id', $ladder->id)->where('ranked_matches.ended_at', '>', now()->subDay())
            ->join('game_matches as g', 'g.id', 'ranked_matches.game_match_id')
            ->join('ranked_match_players as p', fn ($join) => $join->on('p.ranked_match_id', 'ranked_matches.id')->on('p.seat', 'g.left_seat'))
            ->where('p.player_profile_id', $left)->sharedLock()->count();
        if ($abandons >= $limits['frequent_abandons']) {
            $this->note(RankingAlertKind::FrequentAbandons, $ladder, $match, $left, null, ['abandons' => $abandons]);
        }
    }

    /**
     * Actions that no page of the portal sends, refused by the game server during a public match.
     *
     * @param  array<int, int>  $refused  Total by seat.
     */
    public function refusedActions(GameMatch $match, array $refused): void
    {
        $refused = array_filter($refused, fn (int $total): bool => $total >= config('games.ranking.alerts.refused_actions'));
        if ($refused === [] || ! $this->watches($match)) {
            return;
        }
        $ladder = RatingLadder::lock($match->room->game, $match->room->format);
        foreach ($match->players()->whereIn('seat', array_keys($refused))->whereNotNull('player_profile_id')->get() as $player) {
            $this->note(RankingAlertKind::RefusedActions, $ladder, $match, $player->player_profile_id, null, ['refused' => $refused[$player->seat]]);
        }
    }

    /** A second result for a match that already had a different one. The first stays. */
    public function conflictingResult(GameMatch $match): void
    {
        if (in_array($match->status, [GameMatchStatus::Finished, GameMatchStatus::Abandoned], true) && $match->end_reason !== GameEndReason::AccountRemoved && $this->watches($match)) {
            $this->note(RankingAlertKind::ConflictingResult, RatingLadder::lock($match->room->game, $match->room->format), $match, null, null, []);
        }
    }

    private function watches(GameMatch $match): bool
    {
        return $match->room->isPublic() && $this->settings->enabled();
    }

    /**
     * One pending alert per subject: what repeats adds to it instead of filling the list.
     *
     * @param  array<string, int>  $details
     */
    private function note(RankingAlertKind $kind, RatingLadder $ladder, GameMatch $match, ?int $player, ?int $other, array $details): void
    {
        $alert = RankingAlert::query()->where(['kind' => $kind, 'rating_ladder_id' => $ladder->id, 'player_profile_id' => $player, 'other_profile_id' => $other, 'status' => RankingAlertStatus::Pending])
            // Without a person, the subject is the match.
            ->when($player === null, fn ($query) => $query->where('game_match_id', $match->id))
            ->lockForUpdate()->first();
        if ($alert === null) {
            RankingAlert::query()->create(['kind' => $kind, 'rating_ladder_id' => $ladder->id, 'player_profile_id' => $player, 'other_profile_id' => $other, 'game_match_id' => $match->id, 'details' => $details]);

            return;
        }
        $alert->update(['occurrences' => $alert->occurrences + 1, 'game_match_id' => $match->id, 'details' => $details]);
    }
}
