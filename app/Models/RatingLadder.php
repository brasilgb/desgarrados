<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;

/**
 * The classification of one game in one format.
 *
 * @property int $id
 * @property string $game
 * @property string $format
 * @property CarbonInterface|null $rebuilt_at
 */
class RatingLadder extends Model
{
    protected $fillable = ['game', 'format', 'rebuilt_at'];

    protected function casts(): array
    {
        return ['rebuilt_at' => 'datetime'];
    }

    public static function of(string $game, string $format): self
    {
        return self::query()->where('game', $game)->where('format', $format)->first()
            ?? self::query()->createOrFirst(['game' => $game, 'format' => $format]);
    }

    /** For a batch that may end matches of several ladders: always in the same order, before anything else. */
    public static function lockAll(): void
    {
        self::query()->orderBy('id')->lockForUpdate()->get('id');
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
