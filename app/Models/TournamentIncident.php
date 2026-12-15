<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\TournamentIncidentKind;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Something the administration may want to look at. It changes nothing by itself.
 *
 * @property int $id
 * @property int $tournament_id
 * @property int|null $tournament_pairing_id
 * @property TournamentIncidentKind $kind
 * @property array<string, mixed>|null $details
 * @property int|null $reviewed_by
 * @property CarbonInterface|null $reviewed_at
 * @property string|null $note
 * @property CarbonInterface|null $created_at
 * @property-read TournamentPairing|null $pairing
 */
class TournamentIncident extends Model
{
    protected $fillable = ['tournament_id', 'tournament_pairing_id', 'kind', 'details', 'reviewed_by', 'reviewed_at', 'note'];

    protected function casts(): array
    {
        return [
            'kind' => TournamentIncidentKind::class,
            'details' => 'array',
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<TournamentPairing, $this> */
    public function pairing(): BelongsTo
    {
        return $this->belongsTo(TournamentPairing::class, 'tournament_pairing_id');
    }
}
