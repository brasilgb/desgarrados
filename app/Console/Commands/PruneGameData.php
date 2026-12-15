<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Actions\Games\EndGameMatch;
use App\Actions\Games\Ranking\ConsolidateRankings;
use App\Actions\Games\RecordMatchStats;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Enums\PlayerReportStatus;
use App\Models\GameConnectionTicket;
use App\Models\GameMatch;
use App\Models\GameRoom;
use App\Models\PlayerReport;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Expires forgotten tables and applies the retention of the detailed history. Every step repeats safely:
 * a second run, or one that was interrupted, finds only what is still to be done.
 */
class PruneGameData extends Command
{
    private const CHUNK = 100;

    protected $signature = 'games:prune';

    protected $description = 'Encerra mesas esquecidas e apaga o histórico detalhado das partidas fora do prazo de guarda.';

    public function handle(EndGameMatch $end, RecordMatchStats $stats, ConsolidateRankings $rankings): int
    {
        // By id, never by page: each step takes rows out of its own query.
        $expired = 0;
        GameMatch::query()->where('status', GameMatchStatus::Waiting)
            ->whereHas('room', fn (Builder $room) => $room->where('expires_at', '<=', now()))
            ->eachById(function (GameMatch $match) use ($end, &$expired): void {
                $expired += (int) $end->handle($match, GameEndReason::Expired);
            }, self::CHUNK);

        $stale = 0;
        GameMatch::query()->where('status', GameMatchStatus::Playing)
            ->where('last_action_at', '<=', now()->subHours(config('games.stale_match_hours')))
            ->eachById(function (GameMatch $match) use ($end, &$stale): void {
                $stale += (int) $end->handle($match, GameEndReason::Infrastructure);
            }, self::CHUNK);

        // Matches that ended before the totals existed.
        GameMatch::query()->whereNotNull('ended_at')->whereNull('stats_recorded_at')
            ->eachById(function (GameMatch $match) use ($stats): void {
                DB::transaction(fn () => $stats->handle(GameMatch::query()->whereKey($match->id)->lockForUpdate()->firstOrFail()), 3);
            }, self::CHUNK);

        // Before the matches go, their points enter the base of the classification.
        $consolidated = $rankings->handle();

        // The whole match goes: nicknames, session hash, seed, actions and tickets (foreign keys cascade).
        // Only after it was counted, and a few at a time, so the tables being played are not held.
        $deleted = 0;
        do {
            $count = GameMatch::query()->whereNotNull('stats_recorded_at')
                ->whereNotExists(fn ($ranked) => $ranked->from('ranked_matches')->whereColumn('ranked_matches.game_match_id', 'game_matches.id'))
                ->where('ended_at', '<=', now()->subDays(config('games.retention_days')))
                ->limit(self::CHUNK)->delete();
            $deleted += $count;
        } while ($count === self::CHUNK);
        GameRoom::query()->whereDoesntHave('matches')->delete();
        // What was decided stays in the audit trail, without nicknames.
        PlayerReport::query()->where('status', '!=', PlayerReportStatus::Pending)->where('resolved_at', '<=', now()->subDays(config('games.retention_days')))->delete();
        // Only the notices go: the championship and its results stay.
        DB::table('notifications')->where('created_at', '<=', now()->subDays(config('games.tournaments.notice_days')))->delete();
        GameConnectionTicket::query()->where('expires_at', '<=', now()->subHour())->delete();

        $this->info("Mesas expiradas: {$expired}. Partidas paradas encerradas: {$stale}. Partidas apagadas: {$deleted}. Pontuações consolidadas: {$consolidated}.");

        return self::SUCCESS;
    }
}
