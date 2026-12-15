<?php

declare(strict_types=1);

namespace App\Actions\Games\Ranking;

use App\Models\RankedMatch;
use App\Models\RankedMatchPlayer;
use App\Models\User;
use App\Services\AdminAudit;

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
        $ladder = $ranked->ladder;
        $result = $this->rebuild->handle($ladder, without: $ranked->id, before: function () use ($ranked, $admin, $reason): bool {
            $current = RankedMatch::query()->whereKey($ranked->id)->lockForUpdate()->first();
            if ($current === null || $current->invalidated_at !== null) {
                return false;
            }
            $removed = $current->players()->lockForUpdate()->get()->map(fn (RankedMatchPlayer $player): array => ['player' => $player->player_profile_id, 'change' => $player->change])->all();
            $current->update(['invalidated_at' => now(), 'invalidated_by' => $admin->id, 'invalidation_reason' => $reason]);
            // Here and not after: the decision and its record are stored together or not at all.
            $this->audit->record($admin, 'ranking.match_invalidated', $current, ['match' => $current->match->uuid, 'ladder' => "{$current->ladder->game}/{$current->ladder->format}", 'reason' => $reason, 'removed' => $removed]);

            return true;
        });

        return $result !== null;
    }
}
