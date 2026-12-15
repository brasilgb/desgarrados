<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * The classification of one game in one format.
 *
 * @property int $id
 * @property string $game
 * @property string $format
 * @property CarbonInterface|null $rebuilt_at
 * @property int $revision Changes whenever old matches or the base change: a new result at the end does not count.
 */
class RatingLadder extends Model
{
    protected $fillable = ['game', 'format', 'rebuilt_at', 'revision'];

    protected function casts(): array
    {
        return ['rebuilt_at' => 'datetime', 'revision' => 'integer'];
    }

    public static function of(string $game, string $format): self
    {
        return self::query()->where('game', $game)->where('format', $format)->first()
            ?? self::query()->createOrFirst(['game' => $game, 'format' => $format]);
    }

    /**
     * For a batch that may end matches of several ladders: always in the same order, before anything else. The
     * other ladders are left alone, so their recalculations do not hold this batch.
     *
     * @param  Collection<int, GameRoom>  $rooms
     */
    public static function lockFor(Collection $rooms): void
    {
        $ladders = $rooms->map(fn (GameRoom $room): array => [$room->game, $room->format])->unique(fn (array $ladder): string => implode('/', $ladder));
        if ($ladders->isNotEmpty()) {
            self::query()->where(fn ($query) => $ladders->each(fn (array $ladder) => $query->orWhere(fn ($one) => $one->where('game', $ladder[0])->where('format', $ladder[1]))))
                ->orderBy('id')->lockForUpdate()->get('id');
        }
    }

    /**
     * Held until the end of the transaction. Whoever changes ratings takes it first and then reads them with
     * locks: a plain read could still see what was there before the wait.
     */
    public static function lock(string $game, string $format): self
    {
        $locked = fn (): ?self => self::query()->where('game', $game)->where('format', $format)->lockForUpdate()->first();

        return $locked() ?? tap(self::query()->createOrFirst(['game' => $game, 'format' => $format]), fn () => $locked());
    }
}
