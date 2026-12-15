<?php

declare(strict_types=1);

namespace App\Actions\Games\Ranking;

use App\Models\PlayerRating;
use App\Models\RankedMatch;
use App\Models\RankingAlert;
use App\Models\RatingLadder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Puts the points of the matches older than the retention into the base of each ladder and deletes their
 * details. Always the oldest first, with nothing left behind: the base is the state after the last one deleted.
 */
final class ConsolidateRankings
{
    private const CHUNK = 500;

    /** @return int Matches consolidated. */
    public function handle(): int
    {
        $cutoff = now()->subDays(config('games.retention_days'));
        $total = 0;
        foreach (RatingLadder::query()->orderBy('id')->get() as $ladder) {
            do {
                $count = DB::transaction(fn (): int => $this->chunk(RatingLadder::lock($ladder->game, $ladder->format), $cutoff), 3);
                $total += $count;
            } while ($count === self::CHUNK);
        }
        // Who played with whom is not kept longer in an alert than in the history.
        RankingAlert::query()->where('updated_at', '<=', $cutoff)->delete();

        return $total;
    }

    private function chunk(RatingLadder $ladder, \DateTimeInterface $cutoff): int
    {
        $matches = RankedMatch::query()->where('rating_ladder_id', $ladder->id)->orderBy('id')->limit(self::CHUNK)->with('players')->lockForUpdate()->get()
            ->takeWhile(fn (RankedMatch $match): bool => $match->ended_at <= $cutoff);
        if ($matches->isEmpty()) {
            return 0;
        }
        $moves = $matches->filter(fn (RankedMatch $match): bool => $match->counts())
            ->flatMap(fn (RankedMatch $match): Collection => $match->players->toBase()->map(fn ($player): array => ['id' => $player->player_profile_id, 'change' => $player->change, 'won' => $player->team === $match->winner_team]))
            ->whereNotNull('id')->groupBy('id');
        foreach (PlayerRating::query()->where('rating_ladder_id', $ladder->id)->whereIn('player_profile_id', $moves->keys())->lockForUpdate()->get() as $rating) {
            $own = $moves[$rating->player_profile_id];
            $rating->update([
                'base_rating' => $rating->base_rating + $own->sum('change'),
                'base_played' => $rating->base_played + $own->count(),
                'base_won' => $rating->base_won + $own->where('won', true)->count(),
            ]);
        }
        RankedMatch::query()->whereKey($matches->modelKeys())->delete();
        // A recalculation that started from the previous base must start again.
        $ladder->update(['revision' => $ladder->revision + 1]);

        return $matches->count();
    }
}
