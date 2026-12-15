<?php

declare(strict_types=1);

namespace App\Actions\Games\Ranking;

use App\Models\PlayerRating;
use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\RatingLadder;
use App\Support\Games\Elo;
use Illuminate\Support\Facades\DB;

/**
 * Plays the whole ladder again from its consolidated base, in the order of the matches, leaving out the ones
 * that were invalidated. Each match keeps the K factor of its day. Doing it twice gives the same numbers.
 */
final class RebuildLadder
{
    private const CHUNK = 500;

    /** @return array{matches: int, players: int} How many matches were read, and how many people ended with other numbers. */
    public function handle(RatingLadder $ladder): array
    {
        return DB::transaction(function () use ($ladder): array {
            $ladder = RatingLadder::lock($ladder->game, $ladder->format);
            /** @var array<int, array{rating: int, played: int, won: int}> $now */
            $now = [];
            $ratings = PlayerRating::query()->where('rating_ladder_id', $ladder->id)->lockForUpdate()->get();
            foreach ($ratings as $rating) {
                $now[$rating->player_profile_id] = ['rating' => $rating->base_rating, 'played' => $rating->base_played, 'won' => $rating->base_won];
            }

            $matches = 0;
            $last = 0;
            do {
                $chunk = RankedMatch::query()->where('rating_ladder_id', $ladder->id)->where('id', '>', $last)->orderBy('id')->limit(self::CHUNK)->lockForUpdate()->get();
                $people = RankedMatchPlayer::query()->whereIn('ranked_match_id', $chunk->modelKeys())->orderBy('seat')->lockForUpdate()->get()->groupBy('ranked_match_id');
                $moved = [];
                foreach ($chunk as $match) {
                    $players = $people[$match->id];
                    // Who deleted the account has no row any more: the number of that day stays.
                    $before = fn (RankedMatchPlayer $player): int => $now[$player->player_profile_id]['rating'] ?? $player->rating_before;
                    $team = fn (int $number): array => array_values($players->where('team', $number)->map($before)->all());
                    $change = $match->counts() ? Elo::change($team($match->winner_team), $team(1 - $match->winner_team), $match->k_factor) : 0;
                    foreach ($players as $player) {
                        $won = $player->team === $match->winner_team;
                        $player->fill(['rating_before' => $before($player), 'change' => $won ? $change : -$change]);
                        if ($player->isDirty()) {
                            $moved[] = $player->getAttributes();
                        }
                        if ($match->counts() && isset($now[$player->player_profile_id])) {
                            $state = &$now[$player->player_profile_id];
                            $state = ['rating' => $state['rating'] + $player->change, 'played' => $state['played'] + 1, 'won' => $state['won'] + (int) $won];
                            unset($state);
                        }
                    }
                }
                // In one statement: the rest of the ladder waits while this runs.
                RankedMatchPlayer::query()->upsert($moved, 'id', ['rating_before', 'change']);
                $matches += $chunk->count();
                $last = $chunk->last()->id ?? $last;
            } while ($chunk->count() === self::CHUNK);

            $changed = [];
            foreach ($ratings as $rating) {
                $rating->fill($now[$rating->player_profile_id]);
                if ($rating->isDirty()) {
                    $changed[] = $rating->only(['id', 'rating_ladder_id', 'player_profile_id', 'rating', 'played', 'won', 'base_rating', 'base_played', 'base_won']);
                }
            }
            foreach (array_chunk($changed, self::CHUNK) as $rows) {
                PlayerRating::query()->upsert($rows, 'id', ['rating', 'played', 'won']);
            }
            $ladder->update(['rebuilt_at' => now()]);

            return ['matches' => $matches, 'players' => count($changed)];
        }, 3);
    }
}
