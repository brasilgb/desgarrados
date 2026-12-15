<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Enums\PairingOutcome;
use App\Enums\PairingStatus;
use App\Enums\TournamentIncidentKind;
use App\Enums\TournamentStatus;
use App\Models\Tournament;
use App\Models\TournamentPairing;
use App\Services\GameServer;
use App\Support\Games\GameCatalog;
use App\Support\Games\Multiplayer;
use Illuminate\Support\Facades\DB;

/**
 * Looks at the clock once a minute: tells people that the presence is open, opens tables that are still closed
 * and applies the deadlines. Nobody loses because of the service: after a silence, or when the game server
 * cannot tell who is there, the deadline starts again.
 */
final class KeepTournamentsMoving
{
    /** Without being called for longer than this, the service was away. */
    private const SILENCE_MINUTES = 5;

    public function __construct(private readonly Bracket $bracket, private readonly GameServer $server, private readonly Multiplayer $multiplayer, private readonly NotifyEntries $notify) {}

    public function handle(): void
    {
        Tournament::query()->where('status', TournamentStatus::Running)->whereNull('suspended_at')->orderBy('id')->pluck('id')->each(function (int $id): void {
            // Asked before anything is locked. What it says is used only for tables that are still waiting afterwards.
            $late = TournamentPairing::query()->where('tournament_id', $id)->where('status', PairingStatus::Live)->where('deadline_at', '<=', now())->exists();
            $stats = $late ? $this->server->stats() : null;
            rescue(fn () => DB::transaction(fn () => $this->tournament($id, $stats), 3));
        });
    }

    /** @param array<string, mixed>|null $stats */
    private function tournament(int $id, ?array $stats): void
    {
        $tournament = Tournament::lock($id);
        if ($tournament->status !== TournamentStatus::Running || $tournament->suspended_at !== null) {
            return;
        }
        $silence = $tournament->ticked_at !== null && $tournament->ticked_at->lt(now()->subMinutes(self::SILENCE_MINUTES));
        $tournament->update(['ticked_at' => now()]);
        if ($silence) {
            $this->bracket->extendDeadlines($tournament, onlyLate: true);
        }

        // One at a time and read again: the result of one changes the others.
        $pairings = TournamentPairing::query()->where('tournament_id', $id)->whereIn('status', [PairingStatus::Scheduled, PairingStatus::Live])->orderBy('round')->orderBy('position')->lockForUpdate()->pluck('id');
        foreach ($pairings as $pairingId) {
            $pairing = TournamentPairing::query()->whereKey($pairingId)->lockForUpdate()->firstOrFail();
            match ($pairing->status) {
                PairingStatus::Scheduled => $this->waiting($tournament, $pairing),
                PairingStatus::Live => $this->atTheTable($tournament, $pairing, $stats),
                default => null,
            };
        }
    }

    private function waiting(Tournament $tournament, TournamentPairing $pairing): void
    {
        if ($pairing->isPresent()) {
            $this->bracket->openTable($tournament, $pairing);

            return;
        }
        if ($pairing->deadline_at !== null && $pairing->deadline_at->isPast()) {
            $this->absence($tournament, $pairing, $pairing->isPresent(0), $pairing->isPresent(1), 'Presença não confirmada no prazo.');

            return;
        }
        if ($pairing->announced_at === null && ConfirmPresence::opensAt($pairing)->isPast()) {
            $pairing->update(['announced_at' => now()]);
            $until = $pairing->deadline_at?->setTimezone('America/Sao_Paulo')->format('H\hi');
            $this->notify->entries($tournament, [$pairing->home_entry_id, $pairing->away_entry_id], "O seu confronto vai começar. Confirme a presença até {$until} (horário de Brasília).");
        }
    }

    /** @param array<string, mixed>|null $stats */
    private function atTheTable(Tournament $tournament, TournamentPairing $pairing, ?array $stats): void
    {
        if ($pairing->deadline_at === null || $pairing->deadline_at->isFuture()) {
            return;
        }
        $room = (string) $pairing->room?->uuid;
        /** @var list<int> $ready */
        $ready = (array) ($stats['agreed'][$room] ?? []);
        $sides = array_map(fn (int $side): bool => $this->complete($tournament, $side, $ready), [0, 1]);
        // A server that came back a moment ago forgot who was ready. Both sides ready means that the start failed.
        $started = now()->subSeconds((int) ($stats['uptime_seconds'] ?? 0));
        if (($stats['ready'] ?? false) !== true || ! $this->multiplayer->enabled() || $started->gt($pairing->deadline_at->subMinutes($tournament->tolerance_minutes)) || $sides === [true, true]) {
            $pairing->update(['deadline_at' => now()->addMinutes($tournament->tolerance_minutes)]);
            $this->bracket->incident($pairing, TournamentIncidentKind::ServiceFailure);
            $this->bracket->refresh($pairing);

            return;
        }
        $this->absence($tournament, $pairing, $sides[0], $sides[1], 'Não ficou pronto na mesa dentro do prazo.');
    }

    /** @param list<int> $ready */
    private function complete(Tournament $tournament, int $side, array $ready): bool
    {
        $seats = array_filter(range(0, GameCatalog::seats($tournament->game, $tournament->format) - 1), fn (int $seat): bool => GameCatalog::team($seat) === $side);

        return array_diff($seats, $ready) === [];
    }

    private function absence(Tournament $tournament, TournamentPairing $pairing, bool $home, bool $away, string $note): void
    {
        match (true) {
            $home && ! $away => $this->bracket->settle($tournament, $pairing, $pairing->home_entry_id, PairingOutcome::Walkover, $note),
            $away && ! $home => $this->bracket->settle($tournament, $pairing, $pairing->away_entry_id, PairingOutcome::Walkover, $note),
            default => $this->bracket->settle($tournament, $pairing, null, PairingOutcome::DoubleWalkover, $note),
        };
    }
}
