<?php

declare(strict_types=1);

namespace App\Actions\Games\Ranking;

use App\Enums\GameEndReason;
use App\Models\GameMatch;
use App\Models\GameMatchPlayer;
use App\Models\PlayerRating;
use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\RatingLadder;
use App\Support\Games\Elo;
use App\Support\Games\GameCatalog;
use App\Support\Games\RankingSettings;
use Illuminate\Database\Eloquent\Collection;

/**
 * Gives the points of an ended match to its people. Called by RecordMatchStats, inside the transaction that
 * ended the match, so the result and its points are stored together or not at all.
 */
final class RecordRankedResult
{
    /** Leaving loses, as at the table: if it did not count, nobody would lose points. */
    private const REASONS = [GameEndReason::Completed, GameEndReason::Forfeit, GameEndReason::Inactivity, GameEndReason::Disconnected];

    public function __construct(private readonly RankingSettings $settings, private readonly DetectSuspiciousResults $detect) {}

    /** @param Collection<int, GameMatchPlayer> $players */
    public function handle(GameMatch $match, Collection $players): void
    {
        if (! $this->eligible($match, $players) || ! $this->settings->enabled()) {
            return;
        }
        $parameters = $this->settings->parameters();
        $ladder = RatingLadder::lock($match->room->game, $match->room->format);
        if (RankedMatch::query()->where('game_match_id', $match->id)->lockForUpdate()->exists()) {
            return;
        }

        $ratings = $this->ratings($ladder, array_values($players->map(fn (GameMatchPlayer $player): int => (int) $player->player_profile_id)->sort()->all()), $parameters['initial_rating']);
        $team = fn (int $number): array => array_values($players->where('team', $number)->map(fn (GameMatchPlayer $player): int => $ratings[(int) $player->player_profile_id]->rating)->all());
        $winner = (int) $match->winner_team;
        $limited = $parameters['opponent_limit'] !== null && $this->mostRepeated($ladder, $players) >= $parameters['opponent_limit'];
        $change = $limited ? 0 : Elo::change($team($winner), $team(1 - $winner), $parameters['k_factor']);

        $ranked = RankedMatch::query()->create([
            'rating_ladder_id' => $ladder->id, 'game_match_id' => $match->id, 'winner_team' => $winner,
            'k_factor' => $parameters['k_factor'], 'limited' => $limited, 'ended_at' => $match->ended_at,
        ]);
        foreach ($players as $player) {
            $rating = $ratings[(int) $player->player_profile_id];
            $won = $player->team === $winner;
            $ranked->players()->create([
                'player_profile_id' => $player->player_profile_id, 'seat' => $player->seat, 'team' => $player->team,
                'rating_before' => $rating->rating, 'change' => $won ? $change : -$change,
            ]);
            if (! $limited) {
                $rating->update(['rating' => $rating->rating + ($won ? $change : -$change), 'played' => $rating->played + 1, 'won' => $rating->won + (int) $won]);
            }
        }
        $this->detect->handle($ladder, $match, $players);
    }

    /** @param Collection<int, GameMatchPlayer> $players */
    private function eligible(GameMatch $match, Collection $players): bool
    {
        return $match->winner_team !== null
            && in_array($match->end_reason, self::REASONS, true)
            && $match->room->isPublic()
            && $players->count() === GameCatalog::seats($match->room->game, $match->room->format)
            && $players->every(fn (GameMatchPlayer $player): bool => ! $player->is_guest && $player->player_profile_id !== null);
    }

    /**
     * @param  list<int>  $people
     * @return array<int, PlayerRating> By profile.
     */
    private function ratings(RatingLadder $ladder, array $people, int $initial): array
    {
        $ratings = PlayerRating::query()->where('rating_ladder_id', $ladder->id)->whereIn('player_profile_id', $people)->lockForUpdate()->get()->keyBy('player_profile_id')->all();
        foreach ($people as $id) {
            $ratings[$id] ??= PlayerRating::query()->create(['rating_ladder_id' => $ladder->id, 'player_profile_id' => $id, 'rating' => $initial, 'base_rating' => $initial]);
        }

        return $ratings;
    }

    /**
     * Matches worth points, in the last 24 hours, of the two opponents of this table who met the most.
     *
     * @param  Collection<int, GameMatchPlayer>  $players
     */
    private function mostRepeated(RatingLadder $ladder, Collection $players): int
    {
        $most = 0;
        foreach ($players->where('team', 0) as $one) {
            foreach ($players->where('team', 1) as $other) {
                $most = max($most, RankedMatchPlayer::between($ladder, (int) $one->player_profile_id, (int) $other->player_profile_id, now()->subDay())
                    ->where('m.limited', false)->whereNull('m.invalidated_at')->count());
            }
        }

        return $most;
    }
}
