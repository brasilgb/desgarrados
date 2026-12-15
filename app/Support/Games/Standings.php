<?php

declare(strict_types=1);

namespace App\Support\Games;

use App\Models\PlayerProfile;
use App\Models\PlayerRating;
use App\Models\RatingLadder;
use App\Support\Nickname;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Reads the ladders. The public list has only who played enough and may be shown; the same points share the
 * same position. Nothing but the nickname says who a person is.
 */
final class Standings
{
    public const PER_PAGE = 25;

    public function __construct(private readonly RankingSettings $settings) {}

    /** @return LengthAwarePaginator<int, array{position: int, nickname: string, rating: int, played: int, won: int, lost: int, rate: int}> */
    public function page(RatingLadder $ladder, ?string $search = null): LengthAwarePaginator
    {
        $listed = $this->listed($ladder)
            ->join('player_profiles as profile', 'profile.id', 'player_ratings.player_profile_id')
            ->select(['profile.nickname', 'profile.nickname_key', 'player_ratings.rating', 'player_ratings.played', 'player_ratings.won'])
            ->selectRaw('rank() over (order by player_ratings.rating desc) as position');
        $key = Nickname::key((string) $search);

        // The positions are counted before the search, so each person keeps the real one.
        return PlayerRating::query()->fromSub($listed->toBase(), 'standings')
            ->when($key !== '', fn (Builder $query) => $query->where('nickname_key', 'like', '%'.addcslashes($key, '%_\\').'%'))
            ->orderBy('position')->orderByDesc('won')->orderBy('nickname_key')
            ->paginate(self::PER_PAGE)->withQueryString()
            ->through(fn (PlayerRating $row): array => self::numbers($row) + ['position' => (int) $row->getAttribute('position'), 'nickname' => (string) $row->getAttribute('nickname')]);
    }

    /** @return array<string, mixed>|null Where this person is, or what is missing to be on the list. Null: never played. */
    public function of(RatingLadder $ladder, PlayerProfile $player): ?array
    {
        $own = PlayerRating::query()->where('rating_ladder_id', $ladder->id)->where('player_profile_id', $player->id)->first();
        if ($own === null) {
            return null;
        }
        $missing = max(0, $this->settings->parameters()['min_matches'] - $own->played);

        return ['nickname' => $player->nickname] + self::numbers($own) + [
            'position' => $missing === 0 && $player->is_public ? $this->listed($ladder)->where('rating', '>', $own->rating)->count() + 1 : null,
            'missing' => $missing,
            'hidden' => ! $player->is_public,
        ];
    }

    /** @return Builder<PlayerRating> Who is on the public list. */
    public function listed(RatingLadder $ladder): Builder
    {
        return PlayerRating::query()->where('player_ratings.rating_ladder_id', $ladder->id)
            ->where('player_ratings.played', '>=', $this->settings->parameters()['min_matches'])
            ->whereIn('player_ratings.player_profile_id', PlayerProfile::query()->shown()->select('id'));
    }

    /** @return array{rating: int, played: int, won: int, lost: int, rate: int} */
    public static function numbers(PlayerRating $rating): array
    {
        return [
            'rating' => $rating->rating, 'played' => $rating->played, 'won' => $rating->won, 'lost' => $rating->played - $rating->won,
            'rate' => $rating->played === 0 ? 0 : (int) round(100 * $rating->won / $rating->played),
        ];
    }
}
