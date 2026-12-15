<?php

declare(strict_types=1);

namespace App\Actions\Games\Ranking;

use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\RatingLadder;
use App\Models\User;
use App\Services\AdminAudit;
use Illuminate\Support\Facades\DB;

/**
 * Takes the points of a match away from everybody who was in it. The matches that came after are calculated
 * again, because they used numbers that no longer exist. The result of the match itself does not change.
 */
final class InvalidateRankedMatch
{
    public function __construct(private readonly RebuildLadder $rebuild, private readonly AdminAudit $audit) {}

    /** False when someone had already done it, or when the match was consolidated meanwhile. */
    public function handle(RankedMatch $ranked, User $admin, string $reason): bool
    {
        return DB::transaction(function () use ($ranked, $admin, $reason): bool {
            $ladder = RatingLadder::lock($ranked->ladder->game, $ranked->ladder->format);
            $ranked = RankedMatch::query()->whereKey($ranked->id)->lockForUpdate()->first();
            if ($ranked === null || $ranked->invalidated_at !== null) {
                return false;
            }
            $removed = $ranked->players()->lockForUpdate()->get()->map(fn (RankedMatchPlayer $player): array => ['player' => $player->player_profile_id, 'change' => $player->change])->all();
            $ranked->update(['invalidated_at' => now(), 'invalidated_by' => $admin->id, 'invalidation_reason' => $reason]);
            $result = $this->rebuild->handle($ladder);
            $this->audit->record($admin, 'ranking.match_invalidated', $ranked, [
                'match' => $ranked->match->uuid, 'ladder' => "{$ladder->game}/{$ladder->format}", 'reason' => $reason, 'removed' => $removed, 'players_changed' => $result['players'],
            ]);

            return true;
        }, 3);
    }
}
