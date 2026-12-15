<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Enums\GameMatchStatus;
use App\Enums\GameRoomVisibility;
use App\Models\GameRoom;
use App\Models\PlayerProfile;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use Illuminate\Support\Facades\DB;

/** Opens a table and seats its creator: a private one with its invite, or a public one in the hall. */
final class CreateGameRoom
{
    public function __construct(private readonly PlayerSeats $seats, private readonly GameServer $server) {}

    /**
     * @param  array<string, mixed>  $config  Already validated.
     * @param  bool  $partner  At a public table of pairs, keeps the seat in front for an invited partner.
     */
    public function handle(PlayerProfile $creator, string $game, array $config, GameRoomVisibility $visibility = GameRoomVisibility::Private, string $format = GameCatalog::INDIVIDUAL, bool $partner = false): GameRoom
    {
        $definition = GameCatalog::format($game, $format);
        $public = $visibility === GameRoomVisibility::Public;

        $invite = ! $public || ($partner && $definition['seats'] === 4);

        return DB::transaction(function () use ($creator, $game, $format, $invite, $config, $definition, $visibility, $public): GameRoom {
            $this->seats->lock($creator);
            if ($public) {
                // A repeated request (double tap, page sent again) finds the table it has just opened.
                $open = $this->seats->publicTable($creator);
                if ($open !== null && $open->created_by === $creator->id && $open->game === $game && $open->format === $format && $open->config == $config && $open->currentMatch->status === GameMatchStatus::Waiting) {
                    return $open;
                }
                $this->seats->ensureNoPublicTable($creator);
            }
            $this->seats->ensureRoomForAnother($creator);

            $room = GameRoom::query()->create([
                'game' => $game,
                'format' => $format,
                'visibility' => $visibility,
                'rules_id' => $definition['rules_id'],
                'rules_version' => $definition['rules_version'],
                'config' => $config,
                'created_by' => $creator->id,
                ...($invite ? InvitePartner::invite() : []),
                'expires_at' => now()->addMinutes(config('games.invite_minutes')),
            ]);
            $match = $room->matches()->create(['number' => 1, 'status' => GameMatchStatus::Waiting]);
            $match->players()->create(['seat' => 0, 'player_profile_id' => $creator->id, 'nickname' => $creator->nickname, 'adult_declared_at' => $creator->adult_declared_at]);
            if ($public) {
                DB::afterCommit(fn () => $this->server->refresh([], lobby: true));
            }

            return $room;
        }, 3);
    }
}
