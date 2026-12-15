<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\PlayerReportReason;
use App\Enums\PlayerReportStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A complaint about the nickname of someone at an online table. No free text: only the reason chosen.
 *
 * @property int $id
 * @property int|null $reporter_id
 * @property string $reporter_key
 * @property int|null $reported_id
 * @property string $nickname
 * @property string $nickname_key
 * @property int|null $game_room_id
 * @property PlayerReportReason $reason
 * @property PlayerReportStatus $status
 * @property int|null $resolved_by
 * @property CarbonInterface|null $resolved_at
 * @property Carbon|null $created_at
 * @property-read PlayerProfile|null $reporter
 * @property-read PlayerProfile|null $reported
 */
class PlayerReport extends Model
{
    protected $fillable = ['reporter_id', 'reporter_key', 'reported_id', 'nickname', 'nickname_key', 'game_room_id', 'reason', 'status', 'resolved_by', 'resolved_at'];

    protected $hidden = ['reporter_key'];

    protected $attributes = ['status' => 'pending'];

    protected function casts(): array
    {
        return ['reason' => PlayerReportReason::class, 'status' => PlayerReportStatus::class, 'resolved_at' => 'datetime'];
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'reporter_id');
    }

    /** @return BelongsTo<PlayerProfile, $this> */
    public function reported(): BelongsTo
    {
        return $this->belongsTo(PlayerProfile::class, 'reported_id');
    }
}
