<?php

declare(strict_types=1);

namespace App\Actions\Games;

use App\Actions\Games\Ranking\DetectSuspiciousResults;
use App\Enums\GameEndReason;
use App\Enums\GameMatchStatus;
use App\Events\GameMatchEnded;
use App\Events\GameResultConflicted;
use App\Models\GameMatch;
use App\Models\GameMatchEvent;
use App\Models\GameRoom;
use App\Models\RatingLadder;
use App\Support\Games\RankingSettings;
use App\Support\Tournaments\TournamentTable;
use Illuminate\Support\Facades\DB;

/**
 * Stores actions and results decided by the game server. One transaction for the whole batch: when this
 * returns, everything answered with "ok" is durable. Repeating a batch is harmless.
 *
 *   ok       – stored now or before
 *   closed   – the match is not being played any more
 *   conflict – the position already has another action: the server must load the match again
 */
final class CommitMatchProgress
{
    public function __construct(private readonly RecordMatchStats $stats, private readonly DetectSuspiciousResults $detect, private readonly RankingSettings $ranking) {}

    /**
     * @param  list<array{match: string, entry?: array<string, mixed>, finish?: array<string, mixed>}>  $items
     * @return list<'ok'|'closed'|'conflict'>
     */
    public function handle(array $items): array
    {
        // Read before the transaction, which must begin with the locks.
        $ending = array_column(array_filter($items, fn (array $item): bool => isset($item['finish'])), 'match');
        $rooms = ($ending === [] ? collect() : GameRoom::query()->whereHas('matches', fn ($query) => $query->whereIn('uuid', $ending))->get())->toBase();
        $ranked = $this->ranking->enabled() ? $rooms->filter(fn (GameRoom $room): bool => $room->isPublic()) : collect();
        $tournaments = TournamentTable::of($rooms);

        return DB::transaction(function () use ($items, $ranked, $tournaments): array {
            RatingLadder::lockFor($ranked);
            TournamentTable::lock($tournaments);
            // Locked in the same order everywhere, so two batches cannot wait for each other.
            $matches = GameMatch::query()->whereIn('uuid', array_column($items, 'match'))->orderBy('id')->lockForUpdate()->get()->keyBy('uuid');

            return array_map(fn (array $item): string => $this->store($matches->get($item['match']), $item['entry'] ?? null, $item['finish'] ?? null), $items);
        }, 3);
    }

    /**
     * @param  array<string, mixed>|null  $entry
     * @param  array<string, mixed>|null  $finish
     * @return 'ok'|'closed'|'conflict'
     */
    private function store(?GameMatch $match, ?array $entry, ?array $finish): string
    {
        if ($match === null) {
            return 'closed';
        }
        if ($entry !== null && $entry['seq'] <= $match->last_seq) {
            $stored = GameMatchEvent::query()->where('game_match_id', $match->id)->where('seq', $entry['seq'])->first();

            return $stored !== null && $stored->action_id === $entry['action_id'] && $stored->seat === $entry['seat'] ? 'ok' : 'conflict';
        }
        $reason = $finish === null ? null : GameEndReason::from($finish['reason']);
        if ($match->status !== GameMatchStatus::Playing) {
            $same = $reason !== null && $match->end_reason === $reason && $match->winner_team === $finish['winner'];
            if ($reason !== null && ! $same) {
                $this->detect->conflictingResult($match);
                event(new GameResultConflicted($match));
            }

            return $entry === null && $same ? 'ok' : 'closed';
        }

        $changes = [];
        if ($entry !== null) {
            if ($entry['seq'] !== $match->last_seq + 1) {
                return 'conflict';
            }
            $match->events()->create($entry);
            $changes = ['last_seq' => $entry['seq'], 'last_action_at' => now()];
        }
        if ($reason !== null) {
            $changes += [
                'status' => $reason->status(),
                'end_reason' => $reason,
                'winner_team' => $reason->hasWinner() ? $finish['winner'] : null,
                'left_seat' => $reason->hasWinner() ? $finish['left'] ?? null : null,
                'score' => $finish['score'],
                'ended_at' => now(),
            ];
            if ($reason->status() === GameMatchStatus::Cancelled) {
                GameRoom::query()->whereKey($match->game_room_id)->update(['closed_at' => now()]);
            }
        }
        $match->update($changes);
        $this->stats->handle($match);
        if ($reason !== null) {
            $this->detect->refusedActions($match, $finish['refused'] ?? []);
            event(new GameMatchEnded($match, $finish['refused'] ?? []));
        }

        return 'ok';
    }
}
