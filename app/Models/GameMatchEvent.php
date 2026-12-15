<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * One accepted action and what it caused, in order. Append-only: replaying the list rebuilds the match.
 *
 * @property int $id
 * @property int $game_match_id
 * @property int $seq
 * @property int $seat
 * @property string $action_id
 * @property bool $automatic
 * @property array<string, mixed> $action
 * @property list<array<string, mixed>> $events
 * @property Carbon $created_at
 */
class GameMatchEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['seq', 'seat', 'action_id', 'automatic', 'action', 'events'];

    protected function casts(): array
    {
        return ['seq' => 'integer', 'seat' => 'integer', 'automatic' => 'boolean', 'action' => 'array', 'events' => 'array', 'created_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Match events are immutable.'));
    }
}
