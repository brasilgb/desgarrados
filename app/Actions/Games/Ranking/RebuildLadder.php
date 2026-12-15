<?php

declare(strict_types=1);

namespace App\Actions\Games\Ranking;

use App\Models\PlayerRating;
use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\RatingLadder;
use App\Support\Games\Elo;
use Closure;
use Illuminate\Support\Facades\DB;

/**
 * Plays the whole ladder again from its consolidated base, in the order of the matches, leaving out the ones
 * that were invalidated. Each match keeps the K factor of its day. Doing it twice gives the same numbers.
 *
 * Results of the same ladder wait while it is locked, so the long part is done before: the calculation reads
 * without the lock, and the lock is held only to check that nothing it used has changed (`revision`), to play
 * the matches that ended meanwhile and to write the differences.
 *
 * @phpstan-type Person array{rating: int, played: int, won: int}
 * @phpstan-type Calculation array{revision: int, people: array<int, Person>, moved: array<int, array<string, mixed>>, matches: int, last: int}
 */
final class RebuildLadder
{
    private const CHUNK = 500;

    /** After this many calculations made useless by other changes, the last one is done with the lock. */
    private const ATTEMPTS = 3;

    /**
     * @param  int|null  $without  A ranked match that is being invalidated now.
     * @param  (Closure(): bool)|null  $before  Runs with the ladder locked, before anything is written. False gives up.
     * @return array{matches: int, players: int}|null How many matches were read, and how many people ended with other numbers. Null when `$before` gave up.
     */
    public function handle(RatingLadder $ladder, ?int $without = null, ?Closure $before = null): ?array
    {
        for ($attempt = 1; ; $attempt++) {
            $calculation = $attempt <= self::ATTEMPTS ? $this->calculate($ladder, $without) : null;
            $result = DB::transaction(fn (): array|false|null => $this->apply($ladder, $calculation, $without, $before), 3);
            if ($result !== false) {
                return $result;
            }
        }
    }

    /** @return Calculation */
    private function calculate(RatingLadder $ladder, ?int $without, bool $locked = false): array
    {
        // Read first: whatever changes after this moment also changes the number.
        $revision = (int) RatingLadder::query()->whereKey($ladder->id)->value('revision');
        $calculation = ['revision' => $revision, 'people' => [], 'moved' => [], 'matches' => 0, 'last' => 0];
        $ratings = PlayerRating::query()->where('rating_ladder_id', $ladder->id)->when($locked, fn ($query) => $query->lockForUpdate())->toBase()->get(['player_profile_id', 'base_rating', 'base_played', 'base_won']);
        foreach ($ratings as $rating) {
            $calculation['people'][(int) $rating->player_profile_id] = self::base((array) $rating);
        }

        return $this->play($calculation, $ladder, $without, $locked);
    }

    /**
     * @param  Calculation|null  $calculation
     * @return array{matches: int, players: int}|false|null False: what was calculated is already old.
     */
    private function apply(RatingLadder $ladder, ?array $calculation, ?int $without, ?Closure $before): array|false|null
    {
        $ladder = RatingLadder::lock($ladder->game, $ladder->format);
        $calculation ??= $this->calculate($ladder, $without, locked: true);
        if ($calculation['revision'] !== $ladder->revision) {
            return false;
        }

        $ratings = PlayerRating::query()->where('rating_ladder_id', $ladder->id)->lockForUpdate()->toBase()->get()->keyBy('player_profile_id');
        // Somebody deleted the account meanwhile: the matches of that person are read in another way.
        if (array_diff_key($calculation['people'], $ratings->all()) !== []) {
            return false;
        }
        foreach ($ratings as $id => $rating) {
            $calculation['people'][(int) $id] ??= self::base((array) $rating);
        }
        if ($before !== null && ! $before()) {
            return null;
        }
        $calculation = $this->play($calculation, $ladder, $without, locked: true);

        foreach (array_chunk($calculation['moved'], self::CHUNK) as $rows) {
            RankedMatchPlayer::query()->upsert($rows, 'id', ['rating_before', 'change']);
        }
        $changed = [];
        foreach ($ratings as $id => $rating) {
            $now = $calculation['people'][(int) $id];
            if ($now !== ['rating' => (int) $rating->rating, 'played' => (int) $rating->played, 'won' => (int) $rating->won]) {
                $changed[] = [...$now, 'id' => $rating->id, 'rating_ladder_id' => $ladder->id, 'player_profile_id' => $id, 'base_rating' => $rating->base_rating, 'base_played' => $rating->base_played, 'base_won' => $rating->base_won];
            }
        }
        foreach (array_chunk($changed, self::CHUNK) as $rows) {
            PlayerRating::query()->upsert($rows, 'id', ['rating', 'played', 'won']);
        }
        $ladder->update(['rebuilt_at' => now(), 'revision' => $ladder->revision + 1]);

        return ['matches' => $calculation['matches'], 'players' => count($changed)];
    }

    /**
     * Plays the matches after the last one already read.
     *
     * @param  Calculation  $calculation
     * @return Calculation
     */
    private function play(array $calculation, RatingLadder $ladder, ?int $without, bool $locked): array
    {
        ['people' => $people, 'moved' => $moved, 'matches' => $matches, 'last' => $last] = $calculation;
        do {
            $chunk = RankedMatch::query()->where('rating_ladder_id', $ladder->id)->where('id', '>', $last)->orderBy('id')->limit(self::CHUNK)
                ->when($locked, fn ($query) => $query->lockForUpdate())->get();
            $everybody = RankedMatchPlayer::query()->whereIn('ranked_match_id', $chunk->modelKeys())->orderBy('seat')
                ->when($locked, fn ($query) => $query->lockForUpdate())->get()->groupBy('ranked_match_id');
            foreach ($chunk as $match) {
                $players = $everybody[$match->id] ?? collect();
                $counts = $match->counts() && $match->id !== $without;
                // Who deleted the account has no row any more: the number of that day stays.
                $before = fn (RankedMatchPlayer $player): int => $people[$player->player_profile_id]['rating'] ?? $player->rating_before;
                $team = fn (int $number): array => array_values($players->where('team', $number)->map($before)->all());
                $change = $counts ? Elo::change($team($match->winner_team), $team(1 - $match->winner_team), $match->k_factor) : 0;
                $now = [];
                foreach ($players as $player) {
                    $won = $player->team === $match->winner_team;
                    $points = $won ? $change : -$change;
                    $player->fill(['rating_before' => $before($player), 'change' => $points]);
                    if ($player->isDirty()) {
                        $moved[$player->id] = $player->getAttributes();
                    }
                    $person = $people[$player->player_profile_id] ?? null;
                    if ($counts && $person !== null) {
                        $now[(int) $player->player_profile_id] = ['rating' => $person['rating'] + $points, 'played' => $person['played'] + 1, 'won' => $person['won'] + (int) $won];
                    }
                }
                foreach ($now as $id => $person) {
                    $people[$id] = $person;
                }
            }
            $matches += $chunk->count();
            $last = $chunk->last()->id ?? $last;
        } while ($chunk->count() === self::CHUNK);

        return ['people' => $people, 'moved' => $moved, 'matches' => $matches, 'last' => $last] + $calculation;
    }

    /**
     * @param  array<mixed>  $rating
     * @return Person
     */
    private static function base(array $rating): array
    {
        return ['rating' => (int) $rating['base_rating'], 'played' => (int) $rating['base_played'], 'won' => (int) $rating['base_won']];
    }
}
