<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Actions\Games\EndGameMatch;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Models\GameConnectionTicket;
use App\Models\GameMatch;
use App\Models\GameRoom;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;

/** Expires forgotten tables and applies the retention of matches with guests. */
class PruneGameData extends Command
{
    protected $signature = 'games:prune';

    protected $description = 'Encerra mesas esquecidas e apaga partidas com convidados fora do prazo de guarda.';

    public function handle(EndGameMatch $end): int
    {
        $expired = 0;
        GameMatch::query()->where('status', GameMatchStatus::Waiting)
            ->whereHas('room', fn (Builder $room) => $room->where('expires_at', '<=', now()))
            ->each(function (GameMatch $match) use ($end, &$expired): void {
                $expired += (int) $end->handle($match, GameEndReason::Expired);
            });

        $stale = 0;
        GameMatch::query()->where('status', GameMatchStatus::Playing)
            ->where('last_action_at', '<=', now()->subHours(config('games.stale_match_hours')))
            ->each(function (GameMatch $match) use ($end, &$stale): void {
                $stale += (int) $end->handle($match, GameEndReason::Infrastructure);
            });

        // The whole match goes: nickname, session hash, actions and tickets (foreign keys cascade).
        $deleted = GameMatch::query()
            ->whereNotIn('status', [GameMatchStatus::Waiting, GameMatchStatus::Playing])
            ->where('ended_at', '<=', now()->subDays(config('games.guest_retention_days')))
            ->whereHas('players', fn (Builder $players) => $players->where('is_guest', true))
            ->delete();
        GameRoom::query()->whereDoesntHave('matches')->delete();
        GameConnectionTicket::query()->where('expires_at', '<=', now()->subHour())->delete();

        $this->info("Mesas expiradas: {$expired}. Partidas paradas encerradas: {$stale}. Partidas com convidados apagadas: {$deleted}.");

        return self::SUCCESS;
    }
}
