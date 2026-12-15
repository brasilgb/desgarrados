<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Opens one connection of one person in one match. Only the hash is stored.
 *
 * @property string $hash
 * @property int $game_match_id
 * @property int $game_match_player_id
 * @property CarbonInterface $expires_at
 * @property CarbonInterface|null $used_at
 * @property-read GameMatch $match
 * @property-read GameMatchPlayer $player
 */
class GameConnectionTicket extends Model
{
    public const UPDATED_AT = null;

    protected $primaryKey = 'hash';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = ['hash', 'game_match_id', 'game_match_player_id', 'expires_at'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'used_at' => 'datetime'];
    }

    /** @return BelongsTo<GameMatch, $this> */
    public function match(): BelongsTo
    {
        return $this->belongsTo(GameMatch::class, 'game_match_id');
    }

    /** @return BelongsTo<GameMatchPlayer, $this> */
    public function player(): BelongsTo
    {
        return $this->belongsTo(GameMatchPlayer::class, 'game_match_player_id');
    }
}
