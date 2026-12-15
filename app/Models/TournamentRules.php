<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use LogicException;

/**
 * One version of the rules of a championship. Never changed: a new text is a new version.
 *
 * @property int $version
 * @property string $body
 * @property CarbonInterface $created_at
 */
class TournamentRules extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'tournament_rules';

    protected $fillable = ['version', 'body'];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('A version of the rules is never changed.'));
    }
}
