<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;

/**
 * When a round begins. A pairing may begin later, if the previous one ended late.
 *
 * @property int $round
 * @property CarbonInterface $starts_at
 */
class TournamentRound extends Model
{
    public $timestamps = false;

    protected $fillable = ['round', 'starts_at'];

    protected function casts(): array
    {
        return [
            'round' => 'integer',
            'starts_at' => 'datetime',
        ];
    }
}
