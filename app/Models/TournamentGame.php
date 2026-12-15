<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\GameEndReason;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;

/**
 * The consolidated result of one game of a pairing. It stays after the plays are deleted.
 *
 * @property int $id
 * @property int $tournament_pairing_id
 * @property int $number
 * @property int|null $game_match_id
 * @property int|null $winner_side
 * @property list<int>|null $score
 * @property GameEndReason $end_reason
 * @property CarbonInterface $ended_at
 * @property CarbonInterface|null $voided_at
 */
class TournamentGame extends Model
{
    public $timestamps = false;

    protected $fillable = ['number', 'game_match_id', 'winner_side', 'score', 'end_reason', 'ended_at', 'voided_at'];

    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'game_match_id' => 'integer',
            'winner_side' => 'integer',
            'score' => 'array',
            'end_reason' => GameEndReason::class,
            'ended_at' => 'datetime',
            'voided_at' => 'datetime',
        ];
    }
}
