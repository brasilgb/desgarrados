<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Totals of one registered player in one game and format. Written only by RecordMatchStats.
 *
 * @property int $player_profile_id
 * @property string $game
 * @property string $format
 * @property bool $against_guests
 * @property int $played
 * @property int $won
 * @property int $completed
 * @property int $abandoned
 * @property int $points_for
 * @property int $points_against
 */
class PlayerGameStat extends Model
{
    protected $guarded = ['*'];

    protected function casts(): array
    {
        return ['against_guests' => 'boolean', 'played' => 'integer', 'won' => 'integer', 'completed' => 'integer', 'abandoned' => 'integer', 'points_for' => 'integer', 'points_against' => 'integer'];
    }
}
